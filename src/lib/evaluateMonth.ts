import { CATEGORIES, category, type CategoryId } from './categories';
import { daysInMonth, monthName, monthOf, shiftMonth, type DayKey, type MonthKey } from './dates';
import type { Expense } from './expense';
import { formatRs, type Cents } from './money';
import { forecastMonth, type SpendingForecast } from '@/ml/spendingModel';

export type CategoryShare = { id: CategoryId; total: Cents; share: number };

export type Verdict = 'empty' | 'no-budget' | 'on-track' | 'watch' | 'over';

export type MonthEvaluation = {
  month: MonthKey;
  total: Cents;
  count: number;
  byCategory: CategoryShare[];
  /** Last month up to the same day, so the 5th is never compared with a full month. */
  previousSoFar: Cents;
  /** How the model thinks this month will end. Null for past months and when there is too little history. */
  forecast: SpendingForecast | null;
  budget: Cents | null;
  left: Cents | null;
  /** What can be spent per day, today included, and still finish inside the budget, after bills that are still to come. */
  perDay: Cents | null;
  verdict: Verdict;
  headline: string;
  tips: string[];
};

const sum = (list: Expense[]) => list.reduce((total, e) => total + e.amount, 0);

export function evaluateMonth(expenses: Expense[], month: MonthKey, today: DayKey, budget: Cents | null): MonthEvaluation {
  const inMonth = expenses.filter((e) => monthOf(e.day) === month);
  const total = sum(inMonth);
  const isCurrent = month === monthOf(today);
  const length = daysInMonth(month);
  const dayNumber = isCurrent ? Number(today.slice(8)) : length;

  const lastMonth = shiftMonth(month, -1);
  const beforeSoFar = expenses.filter((e) => monthOf(e.day) === lastMonth && (!isCurrent || Number(e.day.slice(8)) <= dayNumber));
  const previousSoFar = sum(beforeSoFar);

  const totals = new Map<CategoryId, Cents>();
  for (const e of inMonth) totals.set(e.category, (totals.get(e.category) ?? 0) + e.amount);
  const byCategory = CATEGORIES.filter((c) => totals.has(c.id))
    .map((c) => ({ id: c.id, total: totals.get(c.id)!, share: totals.get(c.id)! / total }))
    .sort((a, b) => b.total - a.total);

  const forecast = isCurrent && total > 0 ? forecastMonth(expenses, today) : null;

  const left = budget === null ? null : budget - total;
  // Rent that is not paid yet is not free to spend.
  const stillToPay = forecast?.upcoming.reduce((s, b) => s + b.amount, 0) ?? 0;
  const perDay = isCurrent && left !== null ? Math.max(0, Math.floor((left - stillToPay) / (length - dayNumber + 1))) : null;

  let verdict: Verdict;
  if (budget !== null && total > budget) verdict = 'over';
  else if (total === 0) verdict = 'empty';
  else if (budget === null) verdict = 'no-budget';
  else if (forecast !== null && forecast.expected > budget) verdict = 'watch';
  else verdict = 'on-track';

  return {
    month, total, count: inMonth.length, byCategory, previousSoFar, forecast, budget, left, perDay, verdict,
    headline: headlineFor(verdict, { month, isCurrent, left, forecast: forecast?.expected ?? null, budget }),
    tips: tipsFor(inMonth, beforeSoFar, byCategory, { total, previousSoFar, isCurrent, lastMonth }),
  };
}

const rs = (cents: Cents) => formatRs(cents, { decimals: 'never' });

function headlineFor(
  verdict: Verdict,
  x: { month: MonthKey; isCurrent: boolean; left: Cents | null; forecast: Cents | null; budget: Cents | null },
): string {
  switch (verdict) {
    case 'empty':
      return x.isCurrent ? 'Nothing here yet. What did you buy today?' : `Nothing was added in ${monthName(x.month)}.`;
    case 'over':
      return x.isCurrent ? `You are ${rs(-x.left!)} over your budget. Let’s go easy for the rest of the month.` : `You went ${rs(-x.left!)} over. It happens.`;
    case 'watch':
      return `Careful, you may go over your budget by ${rs(x.forecast! - x.budget!)}.`;
    case 'on-track':
      return x.isCurrent ? `You’re doing well. ${rs(x.left!)} left in your budget.` : `Well done. You finished with ${rs(x.left!)} left.`;
    case 'no-budget':
      return x.isCurrent ? 'That’s your month so far.' : 'That was your whole month.';
  }
}

function tipsFor(
  now: Expense[], before: Expense[], byCategory: CategoryShare[],
  x: { total: Cents; previousSoFar: Cents; isCurrent: boolean; lastMonth: MonthKey },
): string[] {
  const tips: string[] = [];
  if (now.length === 0) return tips;
  const prev = monthName(x.lastMonth);
  const when = x.isCurrent ? `${prev} by this day` : prev;

  if (before.length > 0) {
    const diff = x.total - x.previousSoFar;
    if (Math.abs(diff) >= x.previousSoFar * 0.05) tips.push(`${rs(Math.abs(diff))} ${diff > 0 ? 'more' : 'less'} than ${when}.`);
    else tips.push(`About the same as ${when}.`);

    const jump = byCategory
      .map((c) => ({ id: c.id, up: c.total - sum(before.filter((e) => e.category === c.id)) }))
      .sort((a, b) => b.up - a.up)[0];
    if (jump && diff > 0 && jump.up >= x.total * 0.1) tips.push(`${category(jump.id).label} went up the most, by ${rs(jump.up)}.`);
  }

  // Many small payments are easy to miss, so show what they add up to.
  const small = now.filter((e) => e.amount <= 500_00);
  const smallTotal = sum(small);
  if (small.length >= 8 && smallTotal >= x.total * 0.1) tips.push(`${small.length} small payments under Rs 500 add up to ${rs(smallTotal)}.`);

  const biggest = now.reduce((a, b) => (b.amount > a.amount ? b : a));
  if (now.length >= 3) tips.push(`Biggest one: ${biggest.note || category(biggest.category).label}, ${rs(biggest.amount)}.`);
  return tips;
}
