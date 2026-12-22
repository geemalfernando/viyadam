import { category, type CategoryId } from './categories';
import { daysInMonth, monthOf, shiftDay, shiftMonth, type DayKey, type MonthKey } from './dates';
import type { CategoryShare } from './evaluateMonth';
import type { Expense } from './expense';
import type { Cents } from './money';
import type { SpendingForecast } from '@/ml/spendingModel';

const sum = (list: Expense[]) => list.reduce((s, e) => s + e.amount, 0);

/** Colours are safest for colour-blind eyes when they sit side by side in this order. */
const COIN_ORDER: CategoryId[] = ['transport', 'food', 'education', 'fun', 'shopping', 'groceries', 'bills', 'health', 'other'];

/**
 * "Out of every Rs 100": gives each category a number of coins, always 100 in total.
 * Plain rounding can end at 99 or 101, so the left-over coins go to the biggest fractions.
 */
export function shareOf100(shares: CategoryShare[]): { id: CategoryId; coins: number }[] {
  const parts = shares.map((s) => ({ id: s.id, coins: Math.floor(s.share * 100), rest: (s.share * 100) % 1 }));
  let left = 100 - parts.reduce((n, p) => n + p.coins, 0);
  for (const p of [...parts].sort((a, b) => b.rest - a.rest)) {
    if (left-- <= 0) break;
    p.coins++;
  }
  return parts.sort((a, b) => COIN_ORDER.indexOf(a.id) - COIN_ORDER.indexOf(b.id)).map(({ id, coins }) => ({ id, coins }));
}

/** The last few months, oldest first. Starts at the first month that has anything in it. */
export function monthTotals(expenses: Expense[], until: MonthKey, count = 6): { month: MonthKey; total: Cents }[] {
  const months = Array.from({ length: count }, (_, i) => shiftMonth(until, i - count + 1));
  const list = months.map((month) => ({ month, total: sum(expenses.filter((e) => monthOf(e.day) === month)) }));
  const first = list.findIndex((m) => m.total > 0);
  return first === -1 ? [] : list.slice(first);
}

const WEEKS = 8;

/**
 * Average spending for each weekday, Monday first, over the last 8 weeks.
 * Rent and bills are left out, because their weekday means nothing.
 */
export function weekdayAverages(expenses: Expense[], today: DayKey): Cents[] | null {
  const from = shiftDay(today, -(WEEKS * 7 - 1));
  const recent = expenses.filter((e) => e.day >= from && e.day <= today && !category(e.category).fixed);
  if (recent.length === 0) return null;
  const first = recent.reduce((min, e) => (e.day < min ? e.day : min), today);
  const totals = Array(7).fill(0) as number[];
  const days = Array(7).fill(0) as number[];
  const at = (day: DayKey) => (new Date(`${day}T12:00:00`).getDay() + 6) % 7;
  for (let day = first; day <= today; day = shiftDay(day, 1)) days[at(day)]++;
  // With less than two weeks, one odd day would look like a habit.
  if (Math.min(...days) < 2) return null;
  for (const e of recent) totals[at(e.day)] += e.amount;
  return totals.map((t, i) => Math.round(t / days[i]));
}

export type RunningPoint = { day: DayKey; total: Cents; low?: Cents; high?: Cents; predicted: boolean };

/** Money spent so far on each day, then what we expect until the month ends. */
export function runningTotal(expenses: Expense[], month: MonthKey, today: DayKey, forecast: SpendingForecast | null): RunningPoint[] {
  const points: RunningPoint[] = [];
  let total = 0;
  const length = daysInMonth(month);
  for (let n = 1; n <= length; n++) {
    const day = `${month}-${String(n).padStart(2, '0')}`;
    if (day > today) break;
    total += sum(expenses.filter((e) => e.day === day));
    points.push({ day, total, predicted: false });
  }
  if (!forecast) return points;
  const start = points.length;
  let expected = total;
  forecast.daily.forEach((d, i) => {
    expected += d.amount + forecast.upcoming.filter((b) => b.day === d.day).reduce((s, b) => s + b.amount, 0);
    // The further away a day is, the less sure we are.
    const doubt = Math.sqrt((i + 1) / forecast.daily.length);
    points.push({
      day: d.day,
      total: expected,
      low: Math.max(points[start - 1]?.total ?? 0, expected - (forecast.expected - forecast.low) * doubt),
      high: expected + (forecast.high - forecast.expected) * doubt,
      predicted: true,
    });
  });
  return points;
}

/** A round number just above the highest value, so the top line of the chart is easy to read. */
export function niceTop(value: Cents): Cents {
  if (value <= 0) return 100_00;
  const step = 10 ** Math.floor(Math.log10(value));
  return [1, 1.5, 2, 3, 4, 5, 6, 8, 10].map((m) => m * step).find((top) => top >= value) ?? 10 * step;
}
