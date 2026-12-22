import { Pressable, StyleSheet, View } from 'react-native';

import { dayKey, daysInMonth, type DayKey, type MonthKey } from '@/lib/dates';
import type { Expense } from '@/lib/expense';
import type { SpendingForecast } from '@/ml/spendingModel';
import { PINK, useTheme, YELLOW } from './theme';
import { Txt } from './ui';

const HEIGHT = 84;

/**
 * The whole month at a glance, one bar for each day. White is spent, pink is predicted.
 * Screen readers skip it, because the day list below says the same thing in words.
 */
export function DayStrip({ month, expenses, forecast, chosen, onChoose }: {
  month: MonthKey; expenses: Expense[]; forecast: SpendingForecast | null; chosen: DayKey | null; onChoose: (day: DayKey | null) => void;
}) {
  const t = useTheme();
  const today = dayKey(new Date());
  const spent = new Map<DayKey, number>();
  for (const e of expenses) spent.set(e.day, (spent.get(e.day) ?? 0) + e.amount);
  const coming = new Map(forecast?.daily.map((d) => [d.day, d.amount]));

  // Rent day would make every other bar tiny. Very tall days are cut, and a gap in the bar shows it.
  const sizes = [...spent.values()].sort((a, b) => a - b);
  const typical = sizes[Math.floor((sizes.length - 1) * 0.8)] ?? 0;
  const top = Math.max(Math.min(sizes[sizes.length - 1] ?? 0, typical * 2), ...coming.values(), 1);

  const days = Array.from({ length: daysInMonth(month) }, (_, i) => `${month}-${String(i + 1).padStart(2, '0')}`);
  return (
    <View aria-hidden importantForAccessibility="no-hide-descendants">
      <View style={styles.strip}>
        {days.map((day) => {
          const amount = spent.get(day) ?? 0;
          const guess = coming.get(day) ?? 0;
          const cut = amount > top;
          const height = Math.max(3, (Math.min(amount || guess, top) / top) * HEIGHT);
          const color = day === chosen ? YELLOW : amount ? t.onBook : guess ? PINK : t.bookLine;
          return (
            <Pressable key={day} testID={`day-${day}`} tabIndex={-1} disabled={!amount} onPress={() => onChoose(day === chosen ? null : day)} style={styles.day}>
              {cut && <View style={{ height: 6, marginBottom: 3, backgroundColor: color }} />}
              <View style={{ height: cut ? height - 9 : height, backgroundColor: color, opacity: !amount && guess ? 0.85 : 1 }} />
            </Pressable>
          );
        })}
      </View>
      <View style={styles.numbers}>
        {days.map((day, i) => {
          const n = i + 1;
          const show = day === today || day === chosen || ((n === 1 || n % 5 === 0) && !near(n, today, month) && !near(n, chosen, month));
          return (
            <View key={day} style={styles.number}>
              {show && (
                <Txt size={13} bold={day === today} color={day === chosen ? YELLOW : day === today ? t.onBook : t.onBookSoft} style={{ width: 28, textAlign: 'center' }}>{n}</Txt>
              )}
            </View>
          );
        })}
      </View>
    </View>
  );
}

/** Two numbers next to each other would overlap. */
function near(n: number, day: DayKey | null, month: MonthKey): boolean {
  if (!day?.startsWith(month)) return false;
  return Math.abs(Number(day.slice(8)) - n) === 1;
}

const styles = StyleSheet.create({
  strip: { flexDirection: 'row', gap: 2, height: HEIGHT },
  day: { flex: 1, height: HEIGHT, justifyContent: 'flex-end' },
  numbers: { flexDirection: 'row', gap: 2, height: 20, marginTop: 4 },
  number: { flex: 1, alignItems: 'center', overflow: 'visible' },
});
