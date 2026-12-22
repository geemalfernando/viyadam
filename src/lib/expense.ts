import type { CategoryId } from './categories';
import type { DayKey } from './dates';
import type { Cents } from './money';

export type Source = 'typed' | 'voice' | 'photo';

/** Something we read from text, voice or a bill. The user checks it before it is saved. */
export type Draft = {
  note: string;
  amount: Cents;
  category: CategoryId;
  day: DayKey;
  source: Source;
};

export type Expense = Draft & { id: string; createdAt: number };
