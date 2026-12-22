import { category } from './categories';
import type { Expense } from './expense';

function cell(value: string): string {
  // A note starting with = + - @ would run as a formula in Excel, so it gets a ' in front.
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

export function toCsv(expenses: Expense[]): string {
  const rows = [...expenses]
    .sort((a, b) => a.day.localeCompare(b.day) || a.createdAt - b.createdAt)
    .map((e) => [e.day, cell(e.note), category(e.category).label, (e.amount / 100).toFixed(2), e.source].join(','));
  // The first character tells Excel this is UTF-8, so Sinhala notes open correctly.
  return `\uFEFF${['Date,Note,Category,Amount (Rs),Added by', ...rows].join('\r\n')}\r\n`;
}
