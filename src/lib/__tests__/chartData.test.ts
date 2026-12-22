import type { CategoryId } from '../categories';
import { monthTotals, niceTop, runningTotal, shareOf100, weekdayAverages } from '../chartData';
import { shiftDay } from '../dates';
import type { Expense } from '../expense';
import { forecastMonth } from '@/ml/spendingModel';

let n = 0;
const spend = (day: string, rupees: number, category: CategoryId = 'food'): Expense => ({
  id: String(n++), day, amount: rupees * 100, category, note: category === 'bills' ? 'Rent' : 'x', source: 'typed', createdAt: n,
});

describe('chart data', () => {
  it('always adds up to exactly 100', () => {
    const third = { total: 1, share: 1 / 3 };
    const percent = shareOf100([{ id: 'food', ...third }, { id: 'transport', ...third }, { id: 'fun', ...third }]);
    expect(percent.reduce((s, c) => s + c.percent, 0)).toBe(100);
    expect(shareOf100([{ id: 'food', total: 1, share: 1 }])).toEqual([{ id: 'food', percent: 100 }]);
  });

  it('starts the months at the first one with spending', () => {
    expect(monthTotals([spend('2026-11-02', 100), spend('2027-01-03', 300)], '2027-01')).toEqual([
      { month: '2026-11', total: 10000 }, { month: '2026-12', total: 0 }, { month: '2027-01', total: 30000 },
    ]);
    expect(monthTotals([], '2027-01')).toEqual([]);
  });

  it('averages each weekday and leaves rent out', () => {
    const list: Expense[] = [spend('2026-12-05', 20000, 'bills')];
    for (let day = '2026-11-30'; day <= '2026-12-20'; day = shiftDay(day, 1)) {
      list.push(spend(day, ['2026-12-05', '2026-12-12', '2026-12-19'].includes(day) ? 900 : 300));
    }
    expect(weekdayAverages(list, '2026-12-20')).toEqual([30000, 30000, 30000, 30000, 30000, 90000, 30000]);
  });

  it('waits for two weeks before it talks about habits', () => {
    expect(weekdayAverages([spend('2026-12-15', 100)], '2026-12-20')).toBeNull();
  });

  it('ends the running total at the forecast, and puts rent on its usual day', () => {
    const list = [spend('2026-10-25', 14000, 'bills'), spend('2026-11-25', 14000, 'bills')];
    for (let day = '2026-11-01'; day <= '2026-12-20'; day = shiftDay(day, 1)) list.push(spend(day, 500));
    const f = forecastMonth(list, '2026-12-20')!;
    const points = runningTotal(list.filter((e) => e.day >= '2026-12-01'), '2026-12', '2026-12-20', f);
    expect(points).toHaveLength(31);
    expect(points[19]).toMatchObject({ total: 1_000_000, predicted: false });
    expect(points[30]).toMatchObject({ total: f.expected, low: f.low, high: f.high, predicted: true });
    expect(points[24].total - points[23].total).toBeGreaterThan(1_400_000);
  });

  it('picks a round top line', () => {
    expect([1, 4387100, 4500000, 9900000].map(niceTop)).toEqual([1, 5000000, 5000000, 10000000]);
  });
});
