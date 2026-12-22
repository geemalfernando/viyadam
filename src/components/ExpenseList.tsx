import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import { category } from '@/lib/categories';
import { dayTitle, type DayKey } from '@/lib/dates';
import type { Expense } from '@/lib/expense';
import { formatRs } from '@/lib/money';
import { CategoryBadge } from './charts';
import { useTheme } from './theme';
import { Amount, Sheet, Txt } from './ui';

export const newestFirst = (a: Expense, b: Expense) => b.day.localeCompare(a.day) || b.createdAt - a.createdAt;

/** "Today" becomes "today", but "Fri 18 Dec" stays. */
const inSentence = (day: string) => day.replace(/^(Today|Yesterday)$/, (d) => d.toLowerCase());

export function ExpenseRow({ expense: e, today, line }: { expense: Expense; /** Pass it to show the day too. */ today?: DayKey; line?: boolean }) {
  const t = useTheme();
  const { label } = category(e.category);
  return (
    <Pressable
      role="button"
      accessibilityLabel={`Edit ${e.note || label}, ${formatRs(e.amount)}`}
      onPress={() => router.push({ pathname: '/edit', params: { id: e.id } })}
      style={({ pressed }) => ({
        flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 62, opacity: pressed ? 0.6 : 1,
        borderTopWidth: line ? 1 : 0, borderColor: t.line,
      })}>
      <CategoryBadge id={e.category} size={40} />
      <View style={{ flex: 1 }}>
        <Txt bold numberOfLines={1}>{e.note || label}</Txt>
        <Txt soft size={14} numberOfLines={1}>{today ? `${label}, ${inSentence(dayTitle(e.day, today))}` : label}</Txt>
      </View>
      <Amount cents={e.amount} />
    </Pressable>
  );
}

/** One card for each day, with the day's total on the right. */
export function DayGroups({ expenses, today }: { expenses: Expense[]; today: DayKey }) {
  const days = new Map<DayKey, Expense[]>();
  for (const e of [...expenses].sort(newestFirst)) days.set(e.day, [...(days.get(e.day) ?? []), e]);
  return [...days].map(([day, list]) => (
    <View key={day} style={{ gap: 6 }}>
      <View style={{ flexDirection: 'row', paddingHorizontal: 4 }}>
        <Txt bold soft size={15} role="heading" aria-level={2} style={{ flex: 1 }}>{dayTitle(day, today)}</Txt>
        <Amount soft size={15} cents={list.reduce((s, e) => s + e.amount, 0)} />
      </View>
      <Sheet style={{ paddingVertical: 4, paddingHorizontal: 14 }}>
        {list.map((e, i) => <ExpenseRow key={e.id} expense={e} line={i > 0} />)}
      </Sheet>
    </View>
  ));
}
