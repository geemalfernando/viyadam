/** Dates are plain local "YYYY-MM-DD" text, so a 1 a.m. snack never jumps to another day. */
export type DayKey = string;
export type MonthKey = string; // "YYYY-MM"

const pad = (n: number) => String(n).padStart(2, '0');

export function dayKey(date: Date): DayKey {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function monthOf(day: DayKey): MonthKey {
  return day.slice(0, 7);
}

export function daysInMonth(month: MonthKey): number {
  const [y, m] = month.split('-').map(Number);
  return new Date(y, m, 0).getDate();
}

export function shiftMonth(month: MonthKey, by: number): MonthKey {
  const [y, m] = month.split('-').map(Number);
  const d = new Date(y, m - 1 + by, 1);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
}

export function shiftDay(day: DayKey, by: number): DayKey {
  const [y, m, d] = day.split('-').map(Number);
  return dayKey(new Date(y, m - 1, d + by));
}

/** Builds a day only if it really exists (no 31 February). */
export function makeDay(y: number, m: number, d: number): DayKey | null {
  const date = new Date(y, m - 1, d);
  if (date.getFullYear() !== y || date.getMonth() !== m - 1 || date.getDate() !== d) return null;
  return dayKey(date);
}

export function isDay(text: string): boolean {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
  return !!m && makeDay(+m[1], +m[2], +m[3]) !== null;
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

export function monthName(month: MonthKey): string {
  return MONTHS[Number(month.slice(5, 7)) - 1];
}

export function monthTitle(month: MonthKey): string {
  return `${monthName(month)} ${month.slice(0, 4)}`;
}

export function dayTitle(day: DayKey, today: DayKey): string {
  if (day === today) return 'Today';
  if (day === shiftDay(today, -1)) return 'Yesterday';
  const [y, m, d] = day.split('-').map(Number);
  const week = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][new Date(y, m - 1, d).getDay()];
  return `${week} ${d} ${MONTHS[m - 1].slice(0, 3)}`;
}
