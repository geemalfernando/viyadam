import type { CategoryId } from '@/lib/categories';
import type { Expense } from '@/lib/expense';
import type { Cents } from '@/lib/money';

export type VoiceLanguage = 'en-IN' | 'si-LK';

export type Settings = {
  /** What to call the user. Empty until they tell us. */
  name: string;
  budget: Cents | null;
  /** Limits for single categories, for example Rs 10,000 for eating out. */
  categoryBudgets: Partial<Record<CategoryId, Cents>>; voiceLanguage: VoiceLanguage;
};

export const DEFAULT_SETTINGS: Settings = { name: '', budget: null, categoryBudgets: {}, voiceLanguage: 'en-IN' };

/** The phone app uses SQLite and the web app uses IndexedDB. Both follow this shape. */
export type Storage = {
  load(): Promise<{ expenses: Expense[]; settings: Settings }>;
  /** Adds new expenses or replaces ones with the same id. All or nothing. */
  put(expenses: Expense[]): Promise<void>;
  remove(id: string): Promise<void>;
  saveSettings(settings: Settings): Promise<void>;
  clear(): Promise<void>;
};
