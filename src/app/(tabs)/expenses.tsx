import { router, useLocalSearchParams } from 'expo-router';
import Head from 'expo-router/head';
import { useMemo, useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';

import { CategoryBadge, shortRs } from '@/components/charts';
import { DayGroups } from '@/components/ExpenseList';
import { Empty, TabScreen, useMonth, useWide } from '@/components/screen';
import { FONT, useTheme } from '@/components/theme';
import { Icon, IconButton, Sheet, Txt } from '@/components/ui';
import { useStore } from '@/data/store';
import { category, type CategoryId } from '@/lib/categories';
import { daysInMonth, dayTitle, monthOf, type DayKey } from '@/lib/dates';
import type { Expense } from '@/lib/expense';
import { formatRs } from '@/lib/money';
import { searchExpenses } from '@/lib/search';

export default function Expenses() {
  return (
    <>
      <Head>
        <title>Expenses | Viyadam</title>
      </Head>
      <TabScreen title="Expenses" months>{() => <Body />}</TabScreen>
    </>
  );
}

function Body() {
  const t = useTheme();
  const wide = useWide();
  const { month, today, isCurrent } = useMonth();
  const params = useLocalSearchParams<{ category?: string }>();
  const only = params.category ? (category(params.category).id as CategoryId) : null;
  const [view, setView] = useState<'list' | 'calendar'>('list');
  const [text, setText] = useState('');
  const [picked, setPicked] = useState<DayKey | null>(null);
  const all = useStore((s) => s.expenses);
  const inMonth = useMemo(() => all.filter((e) => monthOf(e.day) === month), [all, month]);
  const found = useMemo(() => searchExpenses(inMonth, text, only), [inMonth, text, only]);
  const total = found.reduce((s, e) => s + e.amount, 0);
  const day = picked && monthOf(picked) === month ? picked : isCurrent ? today : null;
  const searching = text.trim() !== '' || only !== null;

  return (
    <View style={{ gap: 14, width: '100%', maxWidth: wide ? 720 : undefined, alignSelf: 'center' }}>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', backgroundColor: t.paper, borderRadius: 14, paddingLeft: 14, minHeight: 50 }}>
          <Icon name="magnify" color={t.soft} />
          <TextInput
            accessibilityLabel="Search expenses"
            value={text}
            onChangeText={setText}
            placeholder="Search"
            placeholderTextColor={t.soft}
            style={{ flex: 1, minWidth: 0, minHeight: 50, paddingHorizontal: 10, fontSize: 16, fontFamily: FONT, color: t.ink, outlineColor: t.link, borderRadius: 14 }}
          />
          {text !== '' && <IconButton icon="close" label="Clear search" onPress={() => setText('')} />}
        </View>
        <View role="radiogroup" accessibilityLabel="View" style={{ flexDirection: 'row', backgroundColor: t.paper, borderRadius: 14, padding: 3 }}>
          {(['list', 'calendar'] as const).map((v) => (
            <Pressable
              key={v}
              role="radio"
              aria-checked={view === v}
              accessibilityLabel={v === 'list' ? 'List' : 'Calendar'}
              onPress={() => setView(v)}
              style={{ width: 46, alignItems: 'center', justifyContent: 'center', borderRadius: 11, backgroundColor: view === v ? t.wash : 'transparent' }}>
              <Icon name={v === 'list' ? 'format-list-bulleted' : 'calendar-month-outline'} color={view === v ? t.link : t.soft} />
            </Pressable>
          ))}
        </View>
      </View>

      {only && (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: t.wash, borderRadius: 14, paddingLeft: 10 }}>
          <CategoryBadge id={only} size={30} />
          <Txt bold style={{ flex: 1 }}>Only {category(only).label.toLowerCase()}</Txt>
          <IconButton icon="close" label="Show all categories" onPress={() => router.setParams({ category: undefined })} />
        </View>
      )}

      {found.length > 0 && (
        <View style={{ flexDirection: 'row', paddingHorizontal: 4 }}>
          <Txt soft style={{ flex: 1 }}>{found.length} {found.length === 1 ? 'expense' : 'expenses'}</Txt>
          <Txt bold>{formatRs(total)}</Txt>
        </View>
      )}

      {found.length === 0 && (view === 'list' || searching) ? (
        <Empty>{searching ? 'Nothing found in this month.' : 'No expenses in this month. Tap + to add one.'}</Empty>
      ) : view === 'list' ? (
        <DayGroups expenses={found} today={today} />
      ) : (
        <>
          <Calendar month={month} expenses={found} today={today} chosen={day} onChoose={setPicked} />
          {day &&
            (found.some((e) => e.day === day) ? (
              <DayGroups expenses={found.filter((e) => e.day === day)} today={today} />
            ) : (
              <Txt soft style={{ textAlign: 'center' }}>{dayTitle(day, today)}: nothing here.</Txt>
            ))}
        </>
      )}
    </View>
  );
}

const WEEK = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

function Calendar({ month, expenses, today, chosen, onChoose }: { month: string; expenses: Expense[]; today: DayKey; chosen: DayKey | null; onChoose: (day: DayKey) => void }) {
  const t = useTheme();
  const totals = new Map<DayKey, number>();
  for (const e of expenses) totals.set(e.day, (totals.get(e.day) ?? 0) + e.amount);
  const before = (new Date(`${month}-01T12:00:00`).getDay() + 6) % 7;
  const cells: (DayKey | null)[] = [
    ...Array<null>(before).fill(null),
    ...Array.from({ length: daysInMonth(month) }, (_, i) => `${month}-${String(i + 1).padStart(2, '0')}`),
  ];
  while (cells.length % 7) cells.push(null);
  const weeks = Array.from({ length: cells.length / 7 }, (_, i) => cells.slice(i * 7, i * 7 + 7));
  return (
    <Sheet style={{ padding: 10 }}>
      <View aria-hidden style={{ flexDirection: 'row' }}>
        {WEEK.map((d) => <Txt key={d} soft size={13} style={{ flex: 1, textAlign: 'center', paddingVertical: 4 }}>{d}</Txt>)}
      </View>
      {weeks.map((week, w) => (
        <View key={w} style={{ flexDirection: 'row' }}>
          {week.map((day, i) => {
            if (!day) return <View key={i} style={{ flex: 1 }} />;
            const total = totals.get(day) ?? 0;
            const on = day === chosen;
            return (
              <Pressable
                key={i}
                role="button"
                aria-selected={on}
                accessibilityLabel={`${dayTitle(day, today)}, ${total ? formatRs(total) : 'nothing'}`}
                disabled={day > today}
                onPress={() => onChoose(day)}
                style={{ flex: 1, minHeight: 54, alignItems: 'center', justifyContent: 'center', borderRadius: 12, backgroundColor: on ? t.book : 'transparent' }}>
                <Txt bold={on || day === today} color={on ? t.onBook : day === today ? t.link : day > today ? t.soft : t.ink}>{Number(day.slice(8))}</Txt>
                <Txt size={12} color={on ? t.onBookSoft : t.soft} numberOfLines={1}>{total ? shortRs(total) : ' '}</Txt>
              </Pressable>
            );
          })}
        </View>
      ))}
    </Sheet>
  );
}
