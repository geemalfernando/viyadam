import { category } from '@/lib/categories';
import { daysInMonth, monthOf, shiftDay, shiftMonth, type DayKey } from '@/lib/dates';
import type { Expense } from '@/lib/expense';
import type { Cents } from '@/lib/money';

/**
 * Predicts how the month will end, using only the user's own history.
 *
 * 1. Everyday spending: a weekday model (weekends are often different). Recent days count
 *    more, and weekdays with little data lean on the overall average.
 * 2. Monthly bills: bills paid in each recent month but not yet this month are added.
 * 3. The spread of past days gives a likely range, not only one number.
 */
export type SpendingForecast = {
  expected: Cents;
  low: Cents;
  high: Cents;
  /** Bills we still expect this month, e.g. rent. */
  upcoming: { note: string; amount: Cents; day: DayKey }[];
  /** Everyday spending we expect on each day that is still to come. Bills are not in here. */
  daily: { day: DayKey; amount: Cents }[];
  /** Days of history behind this forecast. */
  daysUsed: number;
};

const HALF_LIFE_DAYS = 45;
const WINDOW_DAYS = 120;
const PRIOR_WEEKS = 3; // how strongly a weekday leans on the overall average
const Z80 = 1.2816; // about 8 out of 10 months should land inside the range
const MIN_DAYS = 4;
const SURPRISE_DAYS = 60;

export function forecastMonth(expenses: Expense[], today: DayKey): SpendingForecast | null {
  const month = monthOf(today);
  const past = expenses.filter((e) => e.day <= today);
  if (past.length === 0) return null;

  const firstDay = past.reduce((min, e) => (e.day < min ? e.day : min), today);
  const oldest = shiftDay(today, -(WINDOW_DAYS - 1));
  const start = firstDay > oldest ? firstDay : oldest;

  const spentOn = new Map<DayKey, number>();
  for (const e of past) if (!category(e.category).fixed) spentOn.set(e.day, (spentOn.get(e.day) ?? 0) + e.amount);

  const days: { weekday: number; amount: number; weight: number }[] = [];
  for (let day = today, age = 0; day >= start; day = shiftDay(day, -1), age++) {
    days.push({ weekday: weekdayOf(day), amount: spentOn.get(day) ?? 0, weight: 0.5 ** (age / HALF_LIFE_DAYS) });
  }
  if (days.length < MIN_DAYS) return null;

  // One huge day (a new phone) must not teach the model that every such weekday is huge.
  // So extreme days are cut for the weekday pattern, and the cut part becomes a small
  // "surprise" amount per day, spread over at least two months of history.
  const cap = outlierCap(days.map((d) => d.amount));
  const real = days.map((d) => d.amount);
  for (const d of days) d.amount = Math.min(d.amount, cap);
  const surprise = real.reduce((s, a) => s + Math.max(0, a - cap), 0) / Math.max(days.length, SURPRISE_DAYS);

  const mean = weightedMean(days);
  const byWeekday = Array.from({ length: 7 }, (_, w) => {
    const same = days.filter((d) => d.weekday === w);
    const weight = same.reduce((s, d) => s + d.weight, 0);
    return (same.reduce((s, d) => s + d.amount * d.weight, 0) + mean * PRIOR_WEEKS) / (weight + PRIOR_WEEKS);
  });
  const variance = weightedMean(days.map((d, i) => ({ amount: (real[i] - byWeekday[d.weekday]) ** 2, weight: d.weight })));

  const spent = past.filter((e) => monthOf(e.day) === month).reduce((s, e) => s + e.amount, 0);
  const remaining = daysInMonth(month) - Number(today.slice(8));
  const daily = Array.from({ length: remaining }, (_, i) => {
    const day = shiftDay(today, i + 1);
    return { day, amount: Math.round(byWeekday[weekdayOf(day)] + surprise) };
  });
  const everyday = daily.reduce((s, d) => s + d.amount, 0);

  const upcoming = expectedBills(past, today);
  const bills = upcoming.reduce((s, b) => s + b.amount, 0);
  // Two kinds of doubt: days jump around, and the average itself is only an estimate.
  const effectiveDays = days.reduce((s, d) => s + d.weight, 0) ** 2 / days.reduce((s, d) => s + d.weight ** 2, 0);
  const spread = Z80 * Math.sqrt(variance * remaining + (variance / effectiveDays) * remaining ** 2);

  const expected = spent + everyday + bills;
  return {
    expected: Math.round(expected),
    low: Math.round(Math.max(spent + bills, expected - spread)),
    high: Math.round(expected + spread),
    upcoming,
    daily,
    daysUsed: days.length,
  };
}

/** A bill counts as monthly when it was paid in both of the last two months. */
function expectedBills(past: Expense[], today: DayKey) {
  const month = monthOf(today);
  const [one, two] = [shiftMonth(month, -1), shiftMonth(month, -2)];
  const groups = new Map<string, Expense[]>();
  for (const e of past) {
    if (!category(e.category).fixed) continue;
    const key = e.note.trim().toLowerCase();
    if (key) groups.set(key, [...(groups.get(key) ?? []), e]);
  }
  return [...groups.values()].flatMap((list) => {
    const totalIn = (m: string) => list.filter((e) => monthOf(e.day) === m).reduce((s, e) => s + e.amount, 0);
    if (totalIn(month) > 0 || !totalIn(one) || !totalIn(two)) return [];
    const last = list.reduce((a, b) => (b.day > a.day ? b : a));
    // Expect it on the same date as last time. If that date has passed, expect it tomorrow.
    const end = `${month}-${String(daysInMonth(month)).padStart(2, '0')}`;
    const usual = [`${month}-${last.day.slice(8)}`, end].sort()[0];
    const day = usual > today ? usual : [shiftDay(today, 1), end].sort()[0];
    return [{ note: last.note, amount: Math.round((totalIn(one) + totalIn(two)) / 2), day }];
  });
}

function weekdayOf(day: DayKey): number {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(y, m - 1, d).getDay();
}

function weightedMean(list: { amount: number; weight: number }[]): number {
  return list.reduce((s, d) => s + d.amount * d.weight, 0) / list.reduce((s, d) => s + d.weight, 0);
}

function outlierCap(amounts: number[]): number {
  const spent = amounts.filter((a) => a > 0).sort((a, b) => a - b);
  if (spent.length < 5) return Infinity;
  const at = (q: number) => spent[Math.floor((spent.length - 1) * q)];
  return at(0.75) + 3 * (at(0.75) - at(0.25)) || Infinity;
}
