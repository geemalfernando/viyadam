import type { CategoryId } from '../categories';
import { toCsv } from '../csv';
import { evaluateMonth } from '../evaluateMonth';
import type { Expense } from '../expense';
import { formatRs, parseAmountInput } from '../money';

let n = 0;
const spend = (day: string, rupees: number, category: CategoryId = 'food', note = 'x'): Expense => ({
  id: String(n++), day, amount: rupees * 100, category, note, source: 'typed', createdAt: n,
});
const TODAY = '2026-12-10';

describe('evaluateMonth', () => {
  it('adds up the month and splits it by category', () => {
    const r = evaluateMonth([spend('2026-12-01', 300), spend('2026-12-02', 100, 'transport'), spend('2026-11-30', 999)], '2026-12', TODAY, null);
    expect(r.total).toBe(40000);
    expect(r.byCategory).toEqual([{ id: 'food', total: 30000, share: 0.75 }, { id: 'transport', total: 10000, share: 0.25 }]);
  });

  it('does not stretch rent over the whole month', () => {
    const r = evaluateMonth([spend('2026-12-01', 25000, 'bills'), spend('2026-12-05', 10000)], '2026-12', TODAY, null);
    expect(r.forecast!.expected).toBeGreaterThan(35000 * 100);
    expect(r.forecast!.expected).toBeLessThan(70000 * 100); // stretching the rent would give 108,500
  });

  it('gives no forecast in the first days or for past months', () => {
    expect(evaluateMonth([spend('2026-12-01', 100)], '2026-12', '2026-12-02', null).forecast).toBeNull();
    expect(evaluateMonth([spend('2026-11-01', 100)], '2026-11', TODAY, null).forecast).toBeNull();
  });

  it('compares with last month only up to the same day', () => {
    const r = evaluateMonth([spend('2026-11-05', 1000), spend('2026-11-25', 5000), spend('2026-12-05', 1500)], '2026-12', TODAY, null);
    expect(r.previousSoFar).toBe(100000);
    expect(r.tips[0]).toBe('Rs\u00A0500 more than November by this day.');
  });

  it('works out what can be spent per day, today included', () => {
    const r = evaluateMonth([spend('2026-12-01', 8000)], '2026-12', TODAY, 3_000_000);
    expect(r.left).toBe(2_200_000);
    expect(r.perDay).toBe(100_000); // 22 days left
  });

  it('keeps money aside for rent that is not paid yet', () => {
    const rent = (day: string) => spend(day, 11000, 'bills', 'Rent');
    const r = evaluateMonth([rent('2026-10-25'), rent('2026-11-25'), spend('2026-12-02', 8000)], '2026-12', TODAY, 4_100_000);
    expect(r.perDay).toBe(100_000); // (41,000 - 8,000 - 11,000) / 22 days
  });

  it.each([
    [30000, 'on-track'],
    [12000, 'watch'],
    [7000, 'over'],
  ])('budget %d is %s', (budget, verdict) => {
    expect(evaluateMonth([spend('2026-12-01', 8000)], '2026-12', TODAY, budget * 100).verdict).toBe(verdict);
  });

  it('handles an empty month', () => {
    expect(evaluateMonth([], '2026-12', TODAY, 100)).toMatchObject({ verdict: 'empty', total: 0, byCategory: [], tips: [] });
  });
});

describe('money', () => {
  it('formats', () => {
    expect(formatRs(125050)).toBe('Rs\u00A01,250.50');
    expect(formatRs(100000000)).toBe('Rs\u00A01,000,000');
    expect(formatRs(-45000)).toBe('-Rs\u00A0450');
  });
  it.each<[string, number | null]>([['1,250.50', 125050], ['Rs. 450', 45000], ['0', null], ['-5', null], ['1.234', null], ['abc', null], ['', null]])(
    'reads %s', (text, cents) => expect(parseAmountInput(text)).toBe(cents));
});

it('makes a CSV that is safe to open in Excel', () => {
  const csv = toCsv([spend('2026-12-01', 450, 'food', '=HYPERLINK("x")'), spend('2026-12-02', 80, 'food', 'tea, bun')]);
  expect(csv).toContain(`2026-12-01,"'=HYPERLINK(""x"")",Eating out,450.00,typed`);
  expect(csv).toContain('"tea, bun"');
});
