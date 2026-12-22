import { guessCategory, type CategoryId } from './categories';
import { makeDay, shiftDay, type DayKey } from './dates';
import type { Draft } from './expense';
import { MAX_CENTS, toCents, type Cents } from './money';

export type ReceiptItem = { name: string; amount: Cents };

export type Receipt = {
  shop: string;
  day: DayKey | null;
  total: Cents | null;
  items: ReceiptItem[];
  category: CategoryId;
  /**
   * sure  - the total is printed and a second number on the bill agrees with it
   * check - we found a total, but nothing else on the bill confirms it
   */
  confidence: 'sure' | 'check';
};

// "1,250.00", "1250.00", "1 250.00". Text readers also give "1.250.00" and "1,250 .00".
const MONEY = /(?<![\d.,/:-])(?:\d{1,3}(?:[,. ]\d{3})+|\d+)\s?[.,]\s?\d{2}(?![\d/:-])(?![.,]\d)/g;
const WHOLE = /(?<![\d.,/:-])\d{1,3}(?:,\d{3})+(?![\d.,/:-])|(?<![\d.,/:-])\d{2,7}(?![\d.,/:%-])/g;

/** Fixes letters that text readers put inside numbers: "1,25O.0O" -> "1,250.00". */
function fixDigits(row: string): string {
  return row.replace(/(?<![A-Za-z])[\dOoIl|SB][\dOoIl|SB.,]*(?![A-Za-z])/g, (part) =>
    /\d/.test(part) && /[.,]/.test(part)
      ? part.replace(/[Oo]/g, '0').replace(/[Il|]/g, '1').replace(/S/g, '5').replace(/B/g, '8')
      : part,
  );
}

function moneyIn(row: string, allowWhole = false): Cents[] {
  const read = (m: string) => {
    const digits = m.replace(/\D/g, '');
    return Number(digits);
  };
  const exact = [...row.matchAll(MONEY)].map((m) => read(m[0]));
  const found = exact.length || !allowWhole ? exact : [...row.matchAll(WHOLE)].map((m) => toCents(read(m[0])));
  return found.filter((c) => c > 0 && c <= MAX_CENTS);
}

const last = <T>(list: T[]): T | undefined => list[list.length - 1];

/** Best label first. "Total" alone is weaker than "Net total". */
const TOTAL_LABELS: [RegExp, number][] = [
  [/\b(grand|net|nett|bill|invoice|final)\s*(total|amount|amt|value)\b/i, 4],
  [/\b(amount|total)\s*(due|payable|to pay)\b|\bnet\s*payable\b|\bbalance\s*due\b/i, 4],
  [/^\W*t[o0]ta[l1i|](?![a-z])/i, 3],
  [/\bt[o0]ta[l1|]\b/i, 2],
];
const NOT_TOTAL = /sub\s*-?\s*t[o0]ta[l1]|discount|saving|saved|(?<!incl[a-z.]*\s*)\b(?:tax|vat)\b|\b(no\.?\s*of\s*)?items?\b|qty|quantity|points|gross|pieces/i;
const PAID = /\b(cash|tendered|card|visa|master|amex|paid|payment|lanka\s*qr|qr\s*pay)\b/i;
const CHANGE = /\b(change|balance)\b/i;
const SUBTOTAL = /sub\s*-?\s*t[o0]ta[l1]|gross/i;
const SERVICE = /service\s*(charge|chg)|\bs\.?\s?c\.?\s*10/i;
const DISCOUNT = /discount|saving/i;
// Whole words only: "cash" must not hide CASHEW, "date" must not hide DATES, "card" must not hide CARDAMOM.
const NOT_ITEM =
  /t[o0]ta[l1]|\b(cash|change|balance|tender(ed)?|card|visa|master(card)?|amex|discount|savings?|saved|tax|vat|tel|phone|fax|invoice|receipt|bill\s*no|date|time|cashier|counter|qty|service\s*charge|amount|points|loyalty|thank)\b|www\.|@/i;
const NOT_SHOP =
  /^(tax\s*)?(invoice|receipt|bill)\b|\btel\b|phone|hotline|fax|www\.|@|welcome|date|time|cashier|^no\.?\s*\d|\b(road|rd|street|st|lane|mawatha|mw)\b|vat\s*(no|reg)|reg\s*no|customer\s*copy/i;

function findTotal(rows: string[]): { total: Cents; at: number } | null {
  let best: { total: Cents; at: number; score: number } | null = null;
  rows.forEach((row, at) => {
    if (NOT_TOTAL.test(row) || PAID.test(row)) return;
    const score = TOTAL_LABELS.find(([re]) => re.test(row))?.[1];
    if (!score) return;
    // Sometimes the number sits alone on the next line.
    const next = rows[at + 1] ?? '';
    const amount = last(moneyIn(row, true)) ?? (/[a-z]{2}/i.test(next) ? undefined : last(moneyIn(next, true)));
    // On equal labels the lower one wins, because the real total is near the end.
    if (amount !== undefined && (!best || score >= best.score)) best = { total: amount, at, score };
  });
  return best;
}

const amountOn = (rows: string[], re: RegExp, not?: RegExp): Cents | undefined => {
  const row = rows.find((r) => re.test(r) && !not?.test(r) && moneyIn(r).length > 0);
  return row ? last(moneyIn(row)) : undefined;
};

function findItems(rows: string[], end: number): ReceiptItem[] {
  const items: ReceiptItem[] = [];
  let pendingName = '';
  for (const row of rows.slice(0, end)) {
    if (NOT_ITEM.test(row)) {
      pendingName = '';
      continue;
    }
    const prices = moneyIn(row);
    const name = cleanName(row);
    if (prices.length === 0) {
      pendingName = name;
      continue;
    }
    // Supermarket bills here print the name on one line and "2 x 150.00  300.00" on the next.
    const label = name || pendingName;
    pendingName = '';
    if (label) items.push({ name: label, amount: last(prices)! });
  }
  return items;
}

function cleanName(row: string): string {
  const name = row
    .replace(MONEY, ' ')
    .replace(/\b(rs|lkr)\b\.?/gi, ' ')
    .replace(/^\W*\d{1,3}[.)\s]+(?=\D)/, '')
    .replace(/\b\d{5,}\b/g, ' ')
    .replace(/(^|\s)(\d+\s*)?[x*@](\s*\d+)?(?=\s|$)/gi, ' ')
    .replace(/\s\d{1,3}(?=\s*$)/, '')
    .replace(/[^\p{L}\p{M}\p{N}&.%/ -]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .replace(/^[\s.\-/]+|[\s.\-/]+$/g, '');
  return (name.match(/\p{L}/gu)?.length ?? 0) >= 2 ? name : '';
}

const MONTH_NAMES = 'jan feb mar apr may jun jul aug sep oct nov dec'.split(' ');

function findDay(rows: string[], today: DayKey): DayKey | null {
  const text = rows.join('\n');
  const found: (DayKey | null)[] = [];
  const year = (y: string) => (y.length === 2 ? 2000 + Number(y) : Number(y));
  for (const m of text.matchAll(/(?<!\d)(20\d{2})[-/.](\d{1,2})[-/.](\d{1,2})(?!\d)/g)) found.push(makeDay(+m[1], +m[2], +m[3]));
  for (const m of text.matchAll(/(?<!\d)(\d{1,2})[-/.](\d{1,2})[-/.](20\d{2}|\d{2})(?!\d)/g)) {
    // Day first is normal here. If that is not possible, it is a month-first bill.
    found.push(makeDay(year(m[3]), +m[2], +m[1]) ?? makeDay(year(m[3]), +m[1], +m[2]));
  }
  for (const m of text.matchAll(/(?<!\d)(\d{1,2})[-/. ]*([a-z]{3})[a-z]*[-/., ]*(20\d{2}|\d{2})(?!\d)/gi)) {
    const month = MONTH_NAMES.indexOf(m[2].toLowerCase());
    if (month >= 0) found.push(makeDay(year(m[3]), month + 1, +m[1]));
  }
  // A misread year is common. Only trust days from the last year up to today.
  const oldest = shiftDay(today, -366);
  return found.find((d) => d !== null && d <= today && d >= oldest) ?? null;
}

function findShop(rows: string[]): string {
  for (const row of rows.slice(0, 6)) {
    if (NOT_SHOP.test(row) || moneyIn(row).length) continue;
    const name = cleanName(row);
    if ((name.match(/\p{L}/gu)?.length ?? 0) >= 3) return name === name.toUpperCase() ? titleCase(name) : name;
  }
  return '';
}

const titleCase = (s: string) => s.toLowerCase().replace(/(^|[\s&/-])\p{L}/gu, (c) => c.toUpperCase());

export function parseReceipt(rawRows: string[], today: DayKey): Receipt {
  const rows = rawRows.map((r) => fixDigits(r.trim())).filter(Boolean);
  const labelled = findTotal(rows);

  const paid = amountOn(rows, /\b(cash|tendered)\b/i, /cashier/i);
  const change = amountOn(rows, CHANGE, /due/i);
  const fromCash = paid !== undefined && change !== undefined && paid > change ? paid - change : undefined;

  const firstEnd = rows.findIndex((r) => SUBTOTAL.test(r) || TOTAL_LABELS.some(([re]) => re.test(r) && !NOT_TOTAL.test(r)));
  const shop = findShop(rows);
  const items = findItems(rows, firstEnd === -1 ? (labelled?.at ?? 0) : firstEnd);
  const itemSum = items.reduce((sum, i) => sum + i.amount, 0);
  const discount = amountOn(rows, DISCOUNT) ?? 0;

  const service = amountOn(rows, SERVICE) ?? 0;

  const total = labelled?.total ?? fromCash ?? null;
  const agrees = total !== null && !!labelled && (fromCash === total || (items.length > 0 && (itemSum === total || itemSum - discount + service === total)));

  const byShop = guessCategory(shop);
  return {
    shop,
    day: findDay(rows, today),
    total,
    items,
    category: byShop !== 'other' ? byShop : guessCategory(items.map((i) => i.name).join(' ')),
    confidence: agrees ? 'sure' : 'check',
  };
}

export function receiptToDraft(receipt: Receipt, today: DayKey): Draft | null {
  if (receipt.total === null) return null;
  return {
    note: receipt.shop || 'Bill',
    amount: receipt.total,
    category: receipt.category,
    day: receipt.day ?? today,
    source: 'photo',
  };
}
