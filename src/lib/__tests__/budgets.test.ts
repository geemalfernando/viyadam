import { categoryBudgets } from '../budgets';
import type { Expense } from '../expense';
import { searchExpenses } from '../search';

it('puts the fullest budget first, then categories without one', () => {
  const shares = [{ id: 'food' as const, total: 5000, share: 0.5 }, { id: 'transport' as const, total: 4000, share: 0.4 }, { id: 'fun' as const, total: 1000, share: 0.1 }];
  const list = categoryBudgets(shares, { food: 10000, transport: 4000, health: 2000 });
  expect(list.slice(0, 4)).toEqual([
    { id: 'transport', spent: 4000, limit: 4000, left: 0 },
    { id: 'food', spent: 5000, limit: 10000, left: 5000 },
    { id: 'health', spent: 0, limit: 2000, left: 2000 },
    { id: 'fun', spent: 1000, limit: null, left: null },
  ]);
});

it('searches by name, category, price and Sinhala', () => {
  const e = (note: string, category: Expense['category'], rs: number): Expense => ({ id: note, note, category, amount: rs * 100, day: '2026-12-01', source: 'typed', createdAt: 0 });
  const all = [e('Kottu', 'food', 1450), e('Bus', 'transport', 120), e('තේ', 'food', 80)];
  const find = (text: string, only: Expense['category'] | null = null) => searchExpenses(all, text, only).map((x) => x.note);
  expect(find('kot')).toEqual(['Kottu']);
  expect(find('eating')).toEqual(['Kottu', 'තේ']);
  expect(find('1,450')).toEqual(['Kottu']);
  expect(find('තේ')).toEqual(['තේ']);
  expect(find('', 'transport')).toEqual(['Bus']);
  expect(find('kottu bus')).toEqual([]);
});
