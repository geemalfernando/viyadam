import { guessCategory } from './categories';
import { shiftDay, type DayKey } from './dates';
import type { Draft } from './expense';
import { MAX_CENTS, toCents } from './money';
import { readNumber } from './numberWords';

const CURRENCY = new Set(['rs', 'rupee', 'rupees', 'lkr', 'රුපියල්', 'රුපියල', 'රු', 'bucks']);
const CENTS = new Set(['cents', 'cent', 'ශත']);
const JOINERS = new Set([',', ';', 'and', 'then', 'plus', 'also', 'saha', 'සහ', 'හා']);
/** "for 2 people" and "5 kg" are counts, not prices. */
const COUNTED = new Set(['people', 'persons', 'friends', 'kg', 'g', 'l', 'ml', 'km', 'hours', 'days', 'day', 'weeks', 'months', 'දෙනෙක්', 'දෙනාට']);
const EACH = new Set(['each', 'බැගින්']);
/** Words that say nothing about what was bought. */
const FILLER = new Set([
  'i', 'we', 'spent', 'spend', 'paid', 'pay', 'bought', 'buy', 'got', 'had', 'for', 'on', 'of', 'at', 'the', 'a', 'an', 'to',
  'it', 'was', 'is', 'cost', 'costs', 'my', 'some', 'about', 'around', 'total', 'gave', 'took', 'today', 'x', 'එක', 'එකට', 'ගියා', 'දුන්නා', 'වියදම්', 'කළා', 'මම', 'අද', 'ට', 'යි',
]);

const isFiller = (t: Token) => t.kind === 'word' && FILLER.has(t.text);

type Token = { kind: 'word'; text: string } | { kind: 'amount'; value: number; marked: boolean } | { kind: 'join'; text: string };

function tokenise(text: string): string[] {
  return (
    text
      .normalize('NFC')
      .toLowerCase()
      .replace(/(?<![\d.,])(\d{1,3}) 000(?![\d.,]*\d)/g, '$1000') // 12 000
      .replace(/['’]s\b/g, 's')
      .replace(/(\d)\s*\/[=-]/g, '$1 rs ') // 450/= and 450/-
      .replace(/\b(rs|lkr)\.?\s*(?=\d)/g, ' $1 ')
      .replace(/රු\.?\s*(?=\d)/gu, ' රු ')
      .replace(/(\d)(rs|lkr|rupees|රු|රුපියල්)(?![\p{L}\p{M}])/gu, '$1 $2 ')
      .match(/\d+(?:,\d{2,3})*(?:\.\d+)?[\p{L}\p{M}]*|[\p{L}\p{M}\u200d][\p{L}\p{M}\p{N}&'’\u200d]*|[,;]/gu) ?? []
  );
}

/** Finds the day that was mentioned, and removes those words. */
function takeDay(tokens: string[], today: DayKey): { tokens: string[]; day: DayKey } {
  const text = tokens.join(' ');
  if (/\bday before yesterday\b/.test(text)) {
    const i = tokens.findIndex((t, n) => t === 'day' && tokens[n + 1] === 'before' && tokens[n + 2] === 'yesterday');
    return { tokens: tokens.filter((_, n) => n < i || n > i + 2), day: shiftDay(today, -2) };
  }
  const ago = tokens.findIndex((t, n) => /^\d{1,2}$/.test(t) && /^days?$/.test(tokens[n + 1] ?? '') && tokens[n + 2] === 'ago');
  if (ago >= 0) return { tokens: tokens.filter((_, n) => n < ago || n > ago + 2), day: shiftDay(today, -Number(tokens[ago])) };
  if (tokens.includes('පෙරේදා')) return { tokens: tokens.filter((t) => t !== 'පෙරේදා'), day: shiftDay(today, -2) };
  if (tokens.some((t) => t === 'yesterday' || t === 'ඊයේ')) {
    return { tokens: tokens.filter((t) => t !== 'yesterday' && t !== 'ඊයේ'), day: shiftDay(today, -1) };
  }
  return { tokens, day: today };
}

function findAmounts(raw: string[]): Token[] {
  const out: Token[] = [];
  let currencyBefore = false;
  for (let i = 0; i < raw.length; ) {
    const t = raw[i];
    if (CURRENCY.has(t)) {
      currencyBefore = true;
      i++;
      continue;
    }
    const num = readNumber(raw, i);
    // "8 pm" is a time, not money.
    if (num && !['am', 'pm', 'oclock'].includes(raw[num.end])) {
      let value = num.value;
      let end = num.end;
      let marked = currencyBefore;
      if (CURRENCY.has(raw[end])) {
        marked = true;
        end++;
        const extra = readNumber(raw, end + (raw[end] === 'and' ? 1 : 0));
        if (extra && extra.value < 100 && CENTS.has(raw[extra.end])) {
          value += extra.value / 100;
          end = extra.end + 1;
        }
      }
      out.push({ kind: 'amount', value, marked });
      i = end;
    } else {
      out.push(JOINERS.has(t) ? { kind: 'join', text: t } : { kind: 'word', text: t });
      i++;
    }
    currencyBefore = false;
  }
  return out;
}

/** "3 buns 80 each" -> 240, and "2 teas 100" keeps the 2 as part of the name. */
function applyQuantities(tokens: Token[]): Token[] {
  const out = [...tokens];
  for (let i = 0; i < out.length; i++) {
    const qty = out[i];
    const unit = out[i + 1];
    if (qty.kind === 'amount' && !qty.marked && unit?.kind === 'word' && COUNTED.has(unit.text)) {
      out[i] = { kind: 'word', text: String(qty.value) };
      continue;
    }
    if (qty.kind !== 'amount' || qty.marked || !Number.isInteger(qty.value) || qty.value < 1 || qty.value > 50) continue;
    if (out[i + 1]?.kind !== 'word' || FILLER.has((out[i + 1] as { text: string }).text)) continue;
    // "bus 50 tea 80" has two prices. After a name, only a small number can be a quantity ("iphone 15 case 1500").
    let b = i - 1;
    while (b >= 0 && isFiller(out[b])) b--;
    if (qty.value >= 20 && out[b]?.kind === 'word') continue;
    // The price must come before the next "and" or comma, otherwise this number is a price itself.
    let j = i + 1;
    while (out[j]?.kind === 'word') j++;
    const price = out[j];
    if (price?.kind !== 'amount' || (price.value <= qty.value && !price.marked)) continue;
    const after = out[j + 1];
    if (after?.kind === 'word' && EACH.has(after.text)) {
      out[j] = { ...price, value: price.value * qty.value };
      out.splice(j + 1, 1);
    }
    out[i] = { kind: 'word', text: String(qty.value) };
  }
  return out;
}

type Piece = { value: number; before: Token[]; after: Token[] };

/**
 * Reads one or more expenses from a sentence:
 *   "lunch 450, bus 120 and tea 80"
 *   "I spent 1500 on groceries and 300 for a tuk"
 */
export function parseExpenses(text: string, today: DayKey, source: Draft['source'] = 'typed'): Draft[] {
  const { tokens: raw, day } = takeDay(tokenise(text), today);
  const tokens = applyQuantities(findAmounts(raw));

  const spots = tokens.flatMap((t, i) => (t.kind === 'amount' ? [i] : []));
  if (spots.length === 0) return [];

  const wordsIn = (part: Token[]) => part.some((t) => t.kind === 'word' && !FILLER.has(t.text));
  // Does the speaker say the price first ("450 for lunch") or the thing first ("lunch 450")?
  const priceFirst = !wordsIn(tokens.slice(0, spots[0]));

  // "100 for bus, tea 80": when every part has its own price, read each part alone.
  const parts = splitAtJoiners(tokens);
  if (parts.length > 1 && parts.every((p) => p.filter((t) => t.kind === 'amount').length === 1)) {
    return parts.flatMap((p) => {
      const at = p.findIndex((t) => t.kind === 'amount');
      return toDraft({ value: (p[at] as { value: number }).value, before: p.slice(0, at), after: p.slice(at + 1) });
    });
  }

  const pieces: Piece[] = spots.map((at, n) => ({
    value: (tokens[at] as { value: number }).value,
    before: priceFirst ? [] : tokens.slice(n === 0 ? 0 : spots[n - 1] + 1, at),
    after: priceFirst ? tokens.slice(at + 1, spots[n + 1] ?? tokens.length) : [],
  }));
  if (!priceFirst) pieces[pieces.length - 1].after = tokens.slice(spots[spots.length - 1] + 1);

  return pieces.flatMap(toDraft);

  function toDraft({ value, before, after }: Piece): Draft[] {
    const amount = toCents(value);
    if (amount <= 0 || amount > MAX_CENTS) return [];
    const note = describe(before) || describe(after);
    return [{ note, amount, category: guessCategory(note), day, source }];
  }
}

function splitAtJoiners(tokens: Token[]): Token[][] {
  const parts: Token[][] = [[]];
  for (const t of tokens) {
    if (t.kind === 'join') parts.push([]);
    else parts[parts.length - 1].push(t);
  }
  return parts.filter((p) => p.length > 0);
}

function describe(part: Token[]): string {
  const words = part.filter((t) => t.kind !== 'amount') as { kind: string; text: string }[];
  const isNoise = (t: { kind: string; text: string }) => t.kind === 'join' || FILLER.has(t.text);
  while (words.length && isNoise(words[0])) words.shift();
  while (words.length && isNoise(words[words.length - 1])) words.pop();
  const text = words.map((w) => w.text).join(' ').replace(/ ([,;])/g, '$1');
  return text.charAt(0).toUpperCase() + text.slice(1);
}
