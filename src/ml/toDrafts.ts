import type { DayKey } from '@/lib/dates';
import type { Draft } from '@/lib/expense';
import { formatRs } from '@/lib/money';
import { parseReceipt, receiptToDraft } from '@/lib/receiptParser';
import { parseExpenses } from '@/lib/speechParser';
import { predictCategory, type CategoryModel } from './categoryModel';

const sort = (model: CategoryModel, draft: Draft): Draft => {
  const guess = predictCategory(model, draft.note);
  return guess.category === 'other' ? draft : { ...draft, category: guess.category };
};

export function textToDrafts(text: string, today: DayKey, source: 'typed' | 'voice', model: CategoryModel): Draft[] {
  return parseExpenses(text, today, source).map((d) => sort(model, d));
}

export type BillReading = { draft: Draft; items: Draft[] | null; hint: string | null };

export function billToDrafts(rows: string[], today: DayKey, model: CategoryModel): BillReading | null {
  const bill = parseReceipt(rows, today);
  const base = receiptToDraft(bill, today);
  if (!base) return null;
  const draft = sort(model, base);

  const sum = bill.items.reduce((s, i) => s + i.amount, 0);
  const items =
    bill.items.length > 1 && sum === draft.amount
      ? bill.items.map((i): Draft => ({ ...draft, note: i.name, amount: i.amount }))
      : null;

  const hints = [
    bill.confidence === 'check' && `We read ${formatRs(draft.amount)} as the total. Please check it with the bill.`,
    bill.day === null && 'We could not read the date, so we used today.',
  ].filter(Boolean);
  return { draft, items, hint: hints.join(' ') || null };
}
