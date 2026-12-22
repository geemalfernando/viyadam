import { category, type CategoryId } from './categories';
import type { Expense } from './expense';

/** Finds expenses by name, category or price: "kottu", "transport", "450". */
export function searchExpenses(expenses: Expense[], text: string, only: CategoryId | null): Expense[] {
  const words = text.normalize('NFC').toLowerCase().replace(/,(?=\d{3})/g, '').split(/\s+/).filter(Boolean);
  return expenses.filter((e) => {
    if (only && e.category !== only) return false;
    const hay = `${e.note} ${category(e.category).label} ${e.amount / 100}`.normalize('NFC').toLowerCase();
    return words.every((w) => hay.includes(w));
  });
}
