import { router } from 'expo-router';
import Head from 'expo-router/head';
import { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';

import { CategoryBadge, Columns, DayBars, Donut, RunningChart } from '@/components/charts';
import { ExpenseRow } from '@/components/ExpenseList';
import { Card, Columns2, Empty, TabScreen, useMonth } from '@/components/screen';
import { useTheme } from '@/components/theme';
import { Amount, Icon, Txt } from '@/components/ui';
import { actions, useStore } from '@/data/store';
import { category } from '@/lib/categories';
import { monthTotals, runningTotal, shareOf100, weekdayAverages } from '@/lib/chartData';
import { daysInMonth, dayTitle, monthName, monthOf, monthTitle, type DayKey, type MonthKey } from '@/lib/dates';
import { evaluateMonth, type MonthEvaluation } from '@/lib/evaluateMonth';
import type { Expense } from '@/lib/expense';
import { formatAmount, formatRs } from '@/lib/money';

const whole = { decimals: 'never' } as const;
const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

export default function Stats() {
  return (
    <>
      <Head>
        <title>Stats | Viyadam</title>
      </Head>
      <TabScreen title="Stats" months>{() => <Body />}</TabScreen>
    </>
  );
}

function Body() {
  const { month, today, isCurrent } = useMonth();
  const all = useStore((s) => s.expenses);
  const budget = useStore((s) => s.settings.budget);
  const result = useMemo(() => evaluateMonth(all, month, today, budget), [all, month, today, budget]);
  const expenses = useMemo(() => all.filter((e) => monthOf(e.day) === month), [all, month]);
  const months = <Months all={all} month={month} current={monthOf(today)} />;
  if (result.count === 0) {
    return (
      <>
        <Empty>No expenses in {monthTitle(month)}, so there is nothing to draw yet.</Empty>
        {months}
      </>
    );
  }
  return (
    <Columns2
      left={
        <>
          <Categories result={result} />
          {months}
        </>
      }
      right={
        <>
          <Prediction result={result} expenses={expenses} today={today} />
          <Days key={month} month={month} expenses={expenses} result={result} today={today} />
          {isCurrent && <Week all={all} today={today} />}
        </>
      }
    />
  );
}

function Categories({ result }: { result: MonthEvaluation }) {
  const t = useTheme();
  const percent = new Map(shareOf100(result.byCategory).map((p) => [p.id, p.percent]));
  return (
    <Card title="Where your money went">
      <View style={{ alignItems: 'center', paddingVertical: 6 }}>
        <Donut shares={result.byCategory} total={result.total} />
      </View>
      <View>
        {result.byCategory.map((c, i) => {
          const { label } = category(c.id);
          return (
            <Pressable
              key={c.id}
              role="link"
              accessibilityLabel={`${label}, ${formatRs(c.total)}, ${percent.get(c.id)} percent. See these expenses`}
              onPress={() => router.navigate({ pathname: '/expenses', params: { category: c.id } })}
              style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 58, borderTopWidth: i ? 1 : 0, borderColor: t.line, opacity: pressed ? 0.6 : 1 })}>
              <CategoryBadge id={c.id} size={38} />
              <View style={{ flex: 1 }}>
                <Txt bold>{label}</Txt>
                <Txt soft size={14}>{percent.get(c.id) || 'Less than 1'}%</Txt>
              </View>
              <Amount cents={c.total} />
              <Icon name="chevron-right" size={20} color={t.soft} />
            </Pressable>
          );
        })}
      </View>
      {result.tips.length > 0 && (
        <View style={{ backgroundColor: t.wash, borderRadius: 12, padding: 14, gap: 4 }}>
          {result.tips.map((tip) => <Txt key={tip} size={15}>{tip}</Txt>)}
        </View>
      )}
    </Card>
  );
}

function Prediction({ result: r, expenses, today }: { result: MonthEvaluation; expenses: Expense[]; today: DayKey }) {
  const points = useMemo(() => runningTotal(expenses, r.month, today, r.forecast), [expenses, r.month, today, r.forecast]);
  const f = r.forecast;
  if (points.length < 4) return null;
  return (
    <Card
      title={f ? `${monthName(r.month)} may end near ${formatRs(f.expected, whole)}` : 'How the month added up'}
      note={
        f
          ? `Most likely between ${formatAmount(f.low, whole)} and ${formatAmount(f.high, whole)}.${f.daysUsed < 30 ? ' I’ll guess better as you add more days.' : ''}`
          : undefined
      }>
      <RunningChart points={points} budget={r.budget} />
    </Card>
  );
}

function Days({ month, expenses, result, today }: { month: MonthKey; expenses: Expense[]; result: MonthEvaluation; today: DayKey }) {
  const t = useTheme();
  const [picked, setPicked] = useState<DayKey | null>(null);
  const spent = useMemo(() => {
    const map = new Map<DayKey, number>();
    for (const e of expenses) map.set(e.day, (map.get(e.day) ?? 0) + e.amount);
    return map;
  }, [expenses]);
  const coming = useMemo(() => {
    const f = result.forecast;
    return new Map(f?.daily.map((d) => [d.day, d.amount + f.upcoming.filter((b) => b.day === d.day).reduce((s, b) => s + b.amount, 0)]));
  }, [result.forecast]);
  const days = Array.from({ length: daysInMonth(month) }, (_, i) => `${month}-${String(i + 1).padStart(2, '0')}`);
  // Start on today. In an old month, start on the last day that has something.
  const day = picked ?? (month === monthOf(today) ? today : [...spent.keys()].sort().pop()!);
  const list = expenses.filter((e) => e.day === day).sort((a, b) => b.createdAt - a.createdAt);
  return (
    <Card title="Day by day" note={coming.size ? 'Tap a day to look inside. Pink days are my guess.' : 'Tap a day to look inside.'}>
      <DayBars days={days} spent={spent} coming={coming} chosen={day} onChoose={setPicked} />
      <View style={{ borderTopWidth: 1, borderColor: t.line, paddingTop: 10 }}>
        <View style={{ flexDirection: 'row' }}>
          <Txt bold style={{ flex: 1 }}>{dayTitle(day, today)}</Txt>
          <Txt bold>{formatRs(spent.get(day) ?? 0)}</Txt>
        </View>
        {list.map((e) => <ExpenseRow key={e.id} expense={e} />)}
      </View>
    </Card>
  );
}

function Months({ all, month, current }: { all: Expense[]; month: MonthKey; current: MonthKey }) {
  // Always the newest six months, so the columns stay in place when you tap an older one.
  const months = monthTotals(all, current);
  if (months.length < 2) return null;
  return (
    <Card title="Month by month" note="Tap a month to open it.">
      <Columns
        hint="open this month"
        onPress={actions.showMonth}
        items={months.map((m) => ({ key: m.month, name: monthTitle(m.month), short: monthName(m.month).slice(0, 3), value: m.total, strong: m.month === month }))}
      />
    </Card>
  );
}

function Week({ all, today }: { all: Expense[]; today: DayKey }) {
  const averages = useMemo(() => weekdayAverages(all, today), [all, today]);
  if (!averages) return null;
  const top = averages.indexOf(Math.max(...averages));
  return (
    <Card title={`${WEEKDAYS[top]}s cost you the most`} note={`About ${formatRs(averages[top], whole)} on a normal ${WEEKDAYS[top]}, without rent and bills.`}>
      <Columns items={averages.map((value, i) => ({ key: WEEKDAYS[i], name: WEEKDAYS[i], short: WEEKDAYS[i].slice(0, 3), value, strong: i === top }))} />
    </Card>
  );
}
