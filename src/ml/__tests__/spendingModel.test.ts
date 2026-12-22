import type { CategoryId } from '@/lib/categories';
import { daysInMonth, monthOf, shiftDay } from '@/lib/dates';
import type { Expense } from '@/lib/expense';
import { forecastMonth } from '../spendingModel';

/** Small seeded random generator, so every run sees the same made-up people. */
function random(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };
}

let n = 0;
const spend = (day: string, rupees: number, category: CategoryId = 'food', note = 'x'): Expense => ({
  id: String(n++), day, amount: Math.round(rupees * 100), category, note, source: 'typed', createdAt: n,
});

/** Four months of a made-up student: rent on a fixed day, busier weekends, some surprise days. */
function person(seed: number): Expense[] {
  const r = random(seed);
  const base = 400 + r() * 1200;
  const weekend = 1 + r() * 1.5;
  const rent = 8000 + r() * 20000;
  const rentDay = 1 + Math.floor(r() * 25);
  const list: Expense[] = [];
  for (let day = '2026-09-01'; day <= '2026-12-31'; day = shiftDay(day, 1)) {
    const [y, m, d] = day.split('-').map(Number);
    const isWeekend = [0, 6].includes(new Date(y, m - 1, d).getDay());
    if (r() < 0.9) list.push(spend(day, base * (isWeekend ? weekend : 1) * (0.4 + 1.2 * r())));
    if (r() < 0.03) list.push(spend(day, base * 8, 'shopping'));
    if (d === rentDay) list.push(spend(day, rent, 'bills', 'Rent'));
  }
  return list;
}

const total = (list: Expense[], month: string) => list.filter((e) => monthOf(e.day) === month).reduce((s, e) => s + e.amount, 0);

describe('spending model', () => {
  it('beats simple "same speed" maths on 200 made-up people', () => {
    let model = 0;
    let simple = 0;
    let inside = 0;
    let runs = 0;
    for (let seed = 1; seed <= 200; seed++) {
      const all = person(seed);
      const actual = total(all, '2026-12');
      for (const today of ['2026-12-05', '2026-12-10', '2026-12-20']) {
        const known = all.filter((e) => e.day <= today);
        const f = forecastMonth(known, today)!;
        const straight = (total(known, '2026-12') / Number(today.slice(8))) * daysInMonth('2026-12');
        model += Math.abs(f.expected - actual) / actual;
        simple += Math.abs(straight - actual) / actual;
        if (actual >= f.low && actual <= f.high) inside++;
        runs++;
      }
    }
    const pct = (x: number) => `${((x / runs) * 100).toFixed(1)}%`;
    console.info(`average error: model ${pct(model)}, same speed ${pct(simple)}; real total inside the range ${pct(inside)}`);
    expect(model).toBeLessThan(simple * 0.6);
    expect(inside / runs).toBeGreaterThan(0.65);
    expect(inside / runs).toBeLessThan(0.95);
  });

  it('expects a monthly bill that has not been paid yet', () => {
    const list = [spend('2026-10-05', 20000, 'bills', 'Rent'), spend('2026-11-05', 22000, 'bills', 'rent'), spend('2026-12-01', 500)];
    expect(forecastMonth(list, '2026-12-04')!.upcoming).toEqual([{ note: 'rent', amount: 2_100_000, day: '2026-12-05' }]);
    expect(forecastMonth([...list, spend('2026-12-04', 22000, 'bills', 'Rent')], '2026-12-04')!.upcoming).toEqual([]);
  });

  it('keeps quiet until there is enough history', () => {
    expect(forecastMonth([], '2026-12-10')).toBeNull();
    expect(forecastMonth([spend('2026-12-01', 500)], '2026-12-02')).toBeNull();
  });

  it('ends exactly at the real total on the last day', () => {
    const list = [spend('2026-12-01', 500), spend('2026-12-31', 700)];
    expect(forecastMonth(list, '2026-12-31')).toMatchObject({ expected: 120000, low: 120000, high: 120000 });
  });

  it('gives one number for each day to come, and they add up to the forecast', () => {
    const f = forecastMonth(person(7).filter((e) => e.day <= '2026-12-20'), '2026-12-20')!;
    const spent = total(person(7).filter((e) => e.day <= '2026-12-20'), '2026-12');
    expect(f.daily).toHaveLength(11);
    expect(f.daily[0].day).toBe('2026-12-21');
    const sum = f.daily.reduce((s, d) => s + d.amount, 0) + f.upcoming.reduce((s, b) => s + b.amount, 0);
    expect(spent + sum).toBe(f.expected);
  });

  it('ignores days in the future', () => {
    const list = [spend('2026-12-01', 500), spend('2026-12-30', 90000)];
    expect(forecastMonth(list, '2026-12-10')!.expected).toBeLessThan(2_000_000);
  });
});
