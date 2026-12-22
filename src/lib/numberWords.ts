/** Turns spoken numbers into values: "two hundred and fifty", "2 thousand 500", "1.5k", "පන්සීයයි". */

const UNITS: Record<string, number> = {
  zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9,
  ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16,
  seventeen: 17, eighteen: 18, nineteen: 19,
};
const TENS: Record<string, number> = {
  twenty: 20, thirty: 30, forty: 40, fourty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90,
};
const SCALES: Record<string, number> = { hundred: 100, thousand: 1000, lakh: 100_000, lakhs: 100_000, million: 1_000_000 };

/** Sinhala amounts add up from big to small: දෙදාහ පන්සීය = 2000 + 500. */
const SINHALA: Record<string, number> = {
  දහය: 10, විස්ස: 20, විසි: 20, තිහ: 30, හතළිහ: 40, පනහ: 50, හැට: 60, හැත්තෑව: 70, අසූව: 80, අනූව: 90,
  සීය: 100, එකසීය: 100, දෙසීය: 200, තුන්සීය: 300, හාරසීය: 400, පන්සීය: 500, හයසීය: 600, හත්සීය: 700, අටසීය: 800, නවසීය: 900,
  දාහ: 1000, දහස: 1000, එක්දාහ: 1000, දෙදාහ: 2000, තුන්දාහ: 3000, හාරදාහ: 4000, පන්දාහ: 5000, හයදාහ: 6000, හත්දාහ: 7000,
  අටදාහ: 8000, නවදාහ: 9000, දහදාහ: 10_000, විසිදාහ: 20_000, ලක්ෂය: 100_000,
};

function sinhalaValue(token: string): number | null {
  // People say පන්සීයයි / පන්සීයක් / පන්සීයට, all meaning 500.
  const stems = [token, token.replace(/(යි|ක්|ට|කට)$/u, '')];
  for (const s of stems) if (Object.hasOwn(SINHALA, s)) return SINHALA[s];
  return null;
}

const DIGITS = /^\d+(?:,\d{2,3})*(?:\.\d+)?$/;
const DIGITS_SUFFIX = /^(\d+(?:\.\d+)?)(k|lakhs?)$/;

const digitValue = (t: string) => Number(t.replace(/,/g, ''));
const small = (t: string): number | null => (Object.hasOwn(UNITS, t) ? UNITS[t] : null);
const tens = (t: string): number | null => (Object.hasOwn(TENS, t) ? TENS[t] : null);
const scale = (t: string): number | null => (Object.hasOwn(SCALES, t) ? SCALES[t] : null);

export type NumberSpan = { value: number; end: number };

/** Tries to read one number starting at tokens[start]. `end` is the first token after it. */
export function readNumber(tokens: string[], start: number): NumberSpan | null {
  const first = tokens[start];
  if (first === undefined) return null;

  const suffixed = DIGITS_SUFFIX.exec(first);
  if (suffixed) {
    return { value: Number(suffixed[1]) * (suffixed[2] === 'k' ? 1000 : 100_000), end: start + 1 };
  }

  const si = sinhalaValue(first);
  if (si !== null) {
    let total = si;
    let last = si;
    let i = start + 1;
    for (; i < tokens.length; i++) {
      const next = sinhalaValue(tokens[i]);
      if (next === null || next >= last) break;
      total += next;
      last = next;
    }
    return { value: total, end: i };
  }

  let i = start;
  let total = 0; // finished thousands / lakhs
  let current = 0; // the part we are still building
  let lastScale = Infinity;
  let kind: 'none' | 'unit' | 'tens' | 'digits' | 'hundred' | 'scale' = 'none';

  if (first === 'a' && scale(tokens[start + 1] ?? '') !== null) {
    current = 1;
    kind = 'unit';
    i++;
  }

  for (; i < tokens.length; i++) {
    const t = tokens[i];

    if (t === 'and') {
      // "two hundred and fifty" carries on, "four hundred and bus" does not.
      const next = tokens[i + 1] ?? '';
      const isWord = small(next) !== null || tens(next) !== null;
      if ((kind === 'hundred' || kind === 'scale') && isWord) continue;
      break;
    }

    const s = scale(t);
    if (s !== null) {
      if (kind === 'none') break;
      if (s === 100) {
        if (kind === 'hundred' || kind === 'scale') break;
        current *= 100;
        kind = 'hundred';
      } else {
        if (s >= lastScale || kind === 'scale') break;
        total += current * s;
        current = 0;
        lastScale = s;
        kind = 'scale';
      }
      continue;
    }

    if (DIGITS.test(t)) {
      const v = digitValue(t);
      if (kind === 'none') current = v;
      else if (kind === 'scale' && v < lastScale) current = v; // "2 thousand 500"
      else break;
      kind = 'digits';
      continue;
    }

    const ten = tens(t);
    if (ten !== null) {
      if (kind === 'none' || kind === 'scale') current = ten;
      else if (kind === 'hundred') current += ten;
      else if (kind === 'unit' && current >= 1 && current <= 19) current = current * 100 + ten; // "two fifty"
      else break;
      kind = 'tens';
      continue;
    }

    const u = small(t);
    if (u !== null) {
      if (kind === 'none' || kind === 'scale') {
        current = u;
        kind = 'unit';
      } else if (kind === 'tens' && u < 10) {
        current += u;
        kind = 'digits';
      } else if (kind === 'hundred') {
        current += u;
        kind = 'digits';
      } else break;
      continue;
    }
    break;
  }

  return kind === 'none' ? null : { value: total + current, end: i };
}
