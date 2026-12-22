/** All money is stored as whole cents, so adding up never gives 0.30000000004. */
export type Cents = number;

export function toCents(rupees: number): Cents {
  return Math.round(rupees * 100);
}

/** 125050 -> "1,250.50", 45000 -> "450". Written by hand because Intl differs between phones. */
export function formatAmount(cents: Cents, opts: { decimals?: 'auto' | 'always' | 'never' } = {}): string {
  const mode = opts.decimals ?? 'auto';
  const abs = Math.abs(mode === 'never' ? Math.round(cents / 100) * 100 : Math.round(cents));
  const rupees = Math.floor(abs / 100)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const rest = abs % 100;
  const showDecimals = mode === 'always' || (mode === 'auto' && rest !== 0);
  const sign = cents < 0 && abs !== 0 ? '-' : '';
  return `${sign}${rupees}${showDecimals ? `.${String(rest).padStart(2, '0')}` : ''}`;
}

export function formatRs(cents: Cents, opts?: Parameters<typeof formatAmount>[1]): string {
  const text = formatAmount(cents, opts);
  // \u00A0 keeps "Rs" and the number on the same line.
  return text.startsWith('-') ? `-Rs\u00A0${text.slice(1)}` : `Rs\u00A0${text}`;
}

/** Reads what a person types in an amount box. Returns null when it is not a usable amount. */
export function parseAmountInput(text: string): Cents | null {
  const cleaned = text.replace(/rs\.?|lkr|රු\.?|[\s,]/gi, '');
  if (!/^\d+(\.\d{1,2})?$|^\.\d{1,2}$/.test(cleaned)) return null;
  const cents = toCents(Number(cleaned));
  return cents > 0 && cents <= MAX_CENTS ? cents : null;
}

/** Rs 100 million. Anything above this is a misread, not a bill. */
export const MAX_CENTS = 100_000_000_00;
