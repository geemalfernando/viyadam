import { useSyncExternalStore } from 'react';

import type { CategoryId } from '@/lib/categories';
import type { Draft, Expense } from '@/lib/expense';
import { dayKey, monthOf, type MonthKey } from '@/lib/dates';
import { formatRs, type Cents } from '@/lib/money';
import { trainCategoryModel, type CategoryModel } from '@/ml/categoryModel';
import { storage } from './storage';
import { DEFAULT_SETTINGS, type Settings } from './types';

export type Flash = { id: number; text: string; undo: () => Promise<void> };

type State = {
  status: 'loading' | 'ready' | 'failed';
  expenses: Expense[];
  settings: Settings;
  /** What we just read from voice, text or a photo, waiting for the user to check it. */
  drafts: Draft[];
  /** Extra line for the review screen, such as "please check the total". */
  draftHint: string | null;
  /** The same bill as separate items, when the items add up to the total. */
  draftItems: Draft[] | null;
  /** The bill photo, so the user can compare. It is not saved. */
  draftPhoto: string | null;
  /** A short message on the month screen after saving or deleting. */
  flash: Flash | null;
  /** The month all tabs show. Null means the current one. */
  month: MonthKey | null;
};

const START: State = { status: 'loading', expenses: [], settings: DEFAULT_SETTINGS, drafts: [], draftHint: null, draftItems: null, draftPhoto: null, flash: null, month: null };

let state = START;
const listeners = new Set<() => void>();

function set(change: Partial<State>) {
  state = { ...state, ...change };
  listeners.forEach((l) => l());
}

export function useStore<T>(pick: (s: State) => T): T {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => pick(state),
    () => pick(START),
  );
}

/** The category model, trained again only when the saved expenses change. */
let trained: { from: Expense[]; model: CategoryModel } | null = null;
export function categoryModel(): CategoryModel {
  if (trained?.from !== state.expenses) trained = { from: state.expenses, model: trainCategoryModel(state.expenses) };
  return trained.model;
}

const newId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

// The screen changes only after the save worked, so it never shows money that was not stored.
export const actions = {
  async load() {
    set({ status: 'loading' });
    try {
      set({ ...(await storage.load()), status: 'ready' });
    } catch (error) {
      console.error('Could not open saved data', error);
      set({ status: 'failed' });
    }
  },
  setDrafts(drafts: Draft[], draftHint: string | null = null, draftItems: Draft[] | null = null, draftPhoto: string | null = null) {
    set({ drafts, draftHint, draftItems, draftPhoto });
  },
  async addDrafts(drafts: Draft[]) {
    const now = Date.now();
    const added = drafts.map((d, i): Expense => ({ ...d, id: newId(), createdAt: now + i }));
    await storage.put(added);
    const total = formatRs(added.reduce((s, e) => s + e.amount, 0));
    set({
      expenses: [...state.expenses, ...added],
      drafts: [],
      draftHint: null,
      draftItems: null,
      draftPhoto: null,
      flash: {
        id: now,
        text: added.length === 1 ? `Saved ${added[0].note || 'expense'}, ${total}` : `Saved ${added.length} expenses, ${total}`,
        undo: async () => {
          for (const e of added) await storage.remove(e.id);
          const gone = new Set(added.map((e) => e.id));
          set({ expenses: state.expenses.filter((e) => !gone.has(e.id)), flash: null });
        },
      },
    });
  },
  async update(expense: Expense) {
    await storage.put([expense]);
    set({ expenses: state.expenses.map((e) => (e.id === expense.id ? expense : e)) });
  },
  async remove(id: string) {
    const removed = state.expenses.find((e) => e.id === id);
    if (!removed) return;
    await storage.remove(id);
    set({
      expenses: state.expenses.filter((e) => e.id !== id),
      flash: {
        id: Date.now(),
        text: `Deleted ${removed.note || 'expense'}`,
        undo: async () => {
          await storage.put([removed]);
          set({ expenses: [...state.expenses, removed], flash: null });
        },
      },
    });
  },
  showMonth(month: MonthKey) {
    set({ month: month === monthOf(dayKey(new Date())) ? null : month });
  },
  hideFlash(id: number) {
    if (state.flash?.id === id) set({ flash: null });
  },
  async saveSettings(change: Partial<Settings>) {
    const settings = { ...state.settings, ...change };
    await storage.saveSettings(settings);
    set({ settings });
  },
  setCategoryBudget(id: CategoryId, limit: Cents | null) {
    const { [id]: _old, ...others } = state.settings.categoryBudgets;
    return actions.saveSettings({ categoryBudgets: limit === null ? others : { ...others, [id]: limit } });
  },
  async clear() {
    await storage.clear();
    set({ expenses: [] });
  },
};

/** A photo Android gave back after it closed the app while the camera was open. */
let pendingPhoto: string | null = null;
export const keepPendingPhoto = (uri: string) => void (pendingPhoto = uri);
export function takePendingPhoto(): string | null {
  const uri = pendingPhoto;
  pendingPhoto = null;
  return uri;
}
