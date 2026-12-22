import { router } from 'expo-router';
import Head from 'expo-router/head';
import { useMemo, useState, type ReactNode } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, TextInput, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Buddy, type Mood } from '@/components/Buddy';
import { CategoryBadge, Coins, Columns, DayBars, RunningChart, useCategoryColor } from '@/components/charts';
import { Flash } from '@/components/Flash';
import { FONT, PAGE_WIDTH, useOnDevice, useTheme, WIDE, YELLOW } from '@/components/theme';
import { Amount, Button, Icon, IconButton, Notice, Sheet, Title, Txt } from '@/components/ui';
import { actions, useStore } from '@/data/store';
import { category } from '@/lib/categories';
import { monthTotals, runningTotal, shareOf100, weekdayAverages } from '@/lib/chartData';
import { dayKey, daysInMonth, dayTitle, monthName, monthOf, monthTitle, shiftMonth, type DayKey, type MonthKey } from '@/lib/dates';
import { evaluateMonth, type MonthEvaluation } from '@/lib/evaluateMonth';
import type { Expense } from '@/lib/expense';
import { formatAmount, formatRs, parseAmountInput } from '@/lib/money';

const whole = { decimals: 'never' } as const;
const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

export default function Month() {
  const onDevice = useOnDevice();
  return (
    <>
      <Head>
        <title>Your month | Viyadam</title>
      </Head>
      {onDevice && <MonthScreen />}
    </>
  );
}

function MonthScreen() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const wide = useWindowDimensions().width >= WIDE;
  const status = useStore((s) => s.status);
  const all = useStore((s) => s.expenses);
  const budget = useStore((s) => s.settings.budget);
  const today = dayKey(new Date());
  const [month, setMonth] = useState(monthOf(today));
  const result = useMemo(() => evaluateMonth(all, month, today, budget), [all, month, today, budget]);
  const expenses = useMemo(() => all.filter((e) => monthOf(e.day) === month), [all, month]);
  const column = { width: '100%', maxWidth: wide ? 1080 : PAGE_WIDTH, alignSelf: 'center' } as const;

  const cards = [
    <Days key={`days-${month}`} month={month} expenses={expenses} result={result} today={today} />,
    <WhereItWent key="where" result={result} />,
    <WillItLast key="last" result={result} expenses={expenses} today={today} />,
    <Months key="months" all={all} month={month} current={monthOf(today)} onMonth={setMonth} />,
    <Week key="week" all={all} today={today} show={month === monthOf(today)} />,
  ];

  return (
    <View style={{ flex: 1, backgroundColor: t.table }}>
      {/* Room at the end, so the "Saved, Undo" message never sits on top of the last button. */}
      <ScrollView contentContainerStyle={{ paddingBottom: 96 }}>
        <View style={{ backgroundColor: t.book, paddingTop: insets.top, paddingBottom: 24, borderBottomLeftRadius: 28, borderBottomRightRadius: 28 }}>
          <View style={column}>
            <View style={styles.top}>
              <IconButton icon="chevron-left" label="Month before" color={t.onBook} onPress={() => setMonth(shiftMonth(month, -1))} />
              <Txt bold color={t.onBook} role="heading" aria-level={1} style={{ textAlign: 'center', minWidth: 132 }}>{monthTitle(month)}</Txt>
              <IconButton icon="chevron-right" label="Month after" color={t.onBook} disabled={month >= monthOf(today)} onPress={() => setMonth(shiftMonth(month, 1))} />
              <View style={{ flex: 1 }} />
              <IconButton icon="cog" label="Settings" color={t.onBook} onPress={() => router.push('/settings')} />
            </View>
            {status === 'ready' && <Hello result={result} current={month === monthOf(today)} />}
          </View>
        </View>

        <View style={[column, { padding: 16, gap: 16 }]}>
          {status === 'loading' && <ActivityIndicator color={t.link} style={{ marginTop: 60 }} />}
          {status === 'failed' && (
            <>
              <Notice tone="bad">I could not open your saved expenses. Nothing was deleted. If you are in a private window, open the app in a normal one.</Notice>
              <Button label="Try again" onPress={() => void actions.load()} />
            </>
          )}
          {status === 'ready' && result.count === 0 && <Start current={month === monthOf(today)} firstTime={all.length === 0} />}
          {status === 'ready' && result.count > 0 && (
            <>
              {wide ? (
                <View style={{ flexDirection: 'row', gap: 16, alignItems: 'flex-start' }}>
                  <View style={{ flex: 1, gap: 16 }}>{[cards[0], cards[2]]}</View>
                  <View style={{ flex: 1, gap: 16 }}>{[cards[1], cards[3], cards[4]]}</View>
                </View>
              ) : (
                cards
              )}
              <Everything expenses={expenses} today={today} />
            </>
          )}
        </View>
      </ScrollView>

      {status === 'ready' && (
        <View>
          <View style={styles.flash} pointerEvents="box-none"><Flash /></View>
          <AddBar bottom={insets.bottom} />
        </View>
      )}
    </View>
  );
}

/* ---------- Top: greeting, total and mood ---------- */

function greeting(name: string): string {
  const hour = new Date().getHours();
  const part = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  return name ? `${part}, ${name}` : part;
}

const MOODS: Record<MonthEvaluation['verdict'], Mood> = { empty: 'hello', 'no-budget': 'hello', 'on-track': 'happy', watch: 'worried', over: 'oops' };

function Hello({ result: r, current }: { result: MonthEvaluation; current: boolean }) {
  const t = useTheme();
  const name = useStore((s) => s.settings.name);
  const saved = useStore((s) => s.flash?.id);
  const used = r.budget ? r.total / r.budget : 0;
  return (
    <View style={{ paddingHorizontal: 20 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <View style={{ flex: 1 }}>
          <Txt color={t.onBookSoft}>{current ? greeting(name) : 'You spent'}</Txt>
          <Title size={44} color={t.onBook} role="none" adjustsFontSizeToFit numberOfLines={1}>{formatRs(r.total)}</Title>
          <Txt size={18} color={t.onBook} style={{ marginTop: 4 }}>{r.headline}</Txt>
        </View>
        <Buddy mood={MOODS[r.verdict]} size={108} hop={saved} />
      </View>
      {r.budget !== null && (
        <>
          <View
            role="progressbar"
            aria-valuenow={Math.round(used * 100)}
            accessibilityLabel="Budget used"
            style={{ height: 14, borderRadius: 7, backgroundColor: t.bookLine, marginTop: 16, overflow: 'hidden' }}>
            <View style={{ width: `${Math.min(1, used) * 100}%`, height: '100%', borderRadius: 7, backgroundColor: t.onBook }} />
          </View>
          <View style={[styles.line, { marginTop: 6 }]}>
            <Txt size={16} color={t.onBookSoft} style={{ flex: 1 }}>{Math.round(used * 100)}% of {formatRs(r.budget, whole)}</Txt>
            {r.perDay !== null && r.perDay > 0 && <Txt size={16} bold color={t.onBook}>{formatRs(r.perDay, whole)} a day is OK</Txt>}
          </View>
        </>
      )}
      {r.budget === null && r.total > 0 && (
        <Pressable role="link" onPress={() => router.push('/settings')} style={{ minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' }}>
          <Txt bold color={YELLOW}>Set a monthly budget</Txt>
        </Pressable>
      )}
    </View>
  );
}

/* ---------- Charts. Each title says what the chart shows. ---------- */

function Card({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <Sheet style={{ gap: 14 }}>
      <View>
        <Title>{title}</Title>
        {note && <Txt soft size={16}>{note}</Txt>}
      </View>
      {children}
    </Sheet>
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
      <View style={{ backgroundColor: t.wash, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 10 }}>
        <View style={styles.line}>
          <Txt bold style={{ flex: 1 }}>{dayTitle(day, today)}</Txt>
          {list.length > 0 && <Txt bold>{formatRs(spent.get(day) ?? 0)}</Txt>}
        </View>
        {list.length === 0 && <Txt soft size={16}>{day === today ? 'Nothing added today.' : 'You spent nothing.'}</Txt>}
        {list.map((e) => <ExpenseRow key={e.id} expense={e} />)}
      </View>
    </Card>
  );
}

function WhereItWent({ result }: { result: MonthEvaluation }) {
  const t = useTheme();
  const color = useCategoryColor();
  const coins = shareOf100(result.byCategory);
  const first = result.byCategory[0];
  const firstCoins = coins.find((c) => c.id === first.id)!.coins;
  return (
    <Card title="Where your money went" note={`Out of every Rs\u00A0100, Rs\u00A0${firstCoins} went to ${category(first.id).label.toLowerCase()}.`}>
      <Coins parts={coins} />
      <View style={{ gap: 12 }}>
        {result.byCategory.map((c) => (
          <View key={c.id} accessible accessibilityLabel={`${category(c.id).label}, ${formatRs(c.total)}, ${Math.round(c.share * 100)} percent`} style={[styles.line, { gap: 12 }]}>
            <CategoryBadge id={c.id} />
            <View style={{ flex: 1, gap: 6 }}>
              <View style={styles.line}>
                <Txt style={{ flex: 1 }}>{category(c.id).label}</Txt>
                <Amount cents={c.total} />
              </View>
              <View style={{ height: 8, borderRadius: 4, backgroundColor: t.wash }}>
                <View style={{ height: 8, borderRadius: 4, width: `${Math.max(2, (c.total / first.total) * 100)}%`, backgroundColor: color(c.id) }} />
              </View>
            </View>
          </View>
        ))}
      </View>
    </Card>
  );
}

function WillItLast({ result: r, expenses, today }: { result: MonthEvaluation; expenses: Expense[]; today: DayKey }) {
  const t = useTheme();
  const points = useMemo(() => runningTotal(expenses, r.month, today, r.forecast), [expenses, r.month, today, r.forecast]);
  const f = r.forecast;
  if (points.length < 4) return null;
  const title = f ? `${monthName(r.month)} may end near ${formatRs(f.expected, whole)}` : 'How the month added up';
  const note = f
    ? `Most likely between ${formatAmount(f.low, whole)} and ${formatAmount(f.high, whole)}.${f.daysUsed < 30 ? ' I’ll guess better as you add more days.' : ''}`
    : undefined;
  return (
    <Card title={title} note={note}>
      <RunningChart points={points} budget={r.budget} />
      {f?.upcoming.map((b) => (
        <View key={b.note} style={[styles.line, { backgroundColor: t.pink, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 11 }]}>
          <Txt color={t.onPink} style={{ flex: 1 }}>Remember {b.note}, around {dayTitle(b.day, today)}</Txt>
          <Txt bold color={t.onPink}>{formatAmount(b.amount, whole)}</Txt>
        </View>
      ))}
    </Card>
  );
}

function Months({ all, month, current, onMonth }: { all: Expense[]; month: MonthKey; current: MonthKey; onMonth: (m: MonthKey) => void }) {
  // Always the newest six months, so the columns stay in place when you tap an older one.
  const months = monthTotals(all, current);
  if (months.length < 2) return null;
  return (
    <Card title="Month by month" note="Tap a month to open it.">
      <Columns
        hint="open this month"
        onPress={onMonth}
        items={months.map((m) => ({ key: m.month, name: monthTitle(m.month), short: monthName(m.month).slice(0, 3), value: m.total, strong: m.month === month }))}
      />
    </Card>
  );
}

function Week({ all, today, show }: { all: Expense[]; today: DayKey; show: boolean }) {
  const averages = useMemo(() => weekdayAverages(all, today), [all, today]);
  if (!averages || !show) return null;
  const top = averages.indexOf(Math.max(...averages));
  return (
    <Card title={`${WEEKDAYS[top]}s cost you the most`} note={`About ${formatRs(averages[top], whole)} on a normal ${WEEKDAYS[top]}, without rent and bills.`}>
      <Columns items={averages.map((value, i) => ({ key: WEEKDAYS[i], name: WEEKDAYS[i], short: WEEKDAYS[i].slice(0, 3), value, strong: i === top }))} />
    </Card>
  );
}

/* ---------- Lists ---------- */

function ExpenseRow({ expense: e }: { expense: Expense }) {
  return (
    <Pressable
      role="button"
      accessibilityLabel={`Edit ${e.note || category(e.category).label}, ${formatRs(e.amount)}`}
      onPress={() => router.push({ pathname: '/edit', params: { id: e.id } })}
      style={({ pressed }) => [styles.line, { minHeight: 52, gap: 12, opacity: pressed ? 0.6 : 1 }]}>
      <CategoryBadge id={e.category} size={36} />
      <Txt numberOfLines={1} style={{ flex: 1 }}>{e.note || category(e.category).label}</Txt>
      <Amount cents={e.amount} />
    </Pressable>
  );
}

function Everything({ expenses, today }: { expenses: Expense[]; today: DayKey }) {
  const [open, setOpen] = useState(false);
  const days = new Map<DayKey, Expense[]>();
  for (const e of [...expenses].sort((a, b) => b.day.localeCompare(a.day) || b.createdAt - a.createdAt)) {
    days.set(e.day, [...(days.get(e.day) ?? []), e]);
  }
  const count = expenses.length;
  return (
    <>
      <Button
        kind="quiet"
        icon={open ? 'chevron-up' : 'chevron-down'}
        label={open ? 'Hide the full list' : `See ${count === 1 ? 'the full list' : `all ${count} expenses`}`}
        onPress={() => setOpen(!open)}
      />
      {open &&
        [...days].map(([day, list]) => (
          <View key={day}>
            <View style={styles.line}>
              <Title size={20} style={{ flex: 1 }}>{dayTitle(day, today)}</Title>
              <Amount soft cents={list.reduce((s, e) => s + e.amount, 0)} />
            </View>
            {list.map((e) => <ExpenseRow key={e.id} expense={e} />)}
          </View>
        ))}
    </>
  );
}

/* ---------- First visit ---------- */

const EXAMPLES = ['lunch 450, bus 120', '3 buns 80 each', 'තේ 80 සහ පොත් 1200'];

function Start({ current, firstTime }: { current: boolean; firstTime: boolean }) {
  const t = useTheme();
  const name = useStore((s) => s.settings.name);
  if (!current) return <Txt soft style={{ padding: 4 }}>Go to the next month, or add something and set its day back.</Txt>;
  return (
    <View style={{ gap: 16, width: '100%', maxWidth: PAGE_WIDTH }}>
      {firstTime && !name && <Welcome />}
      <View style={{ gap: 4 }}>
        <Title>Add your first expense</Title>
        <Txt soft>Show me a bill, or just tell me. Tap one of these to see how it works.</Txt>
      </View>
      {EXAMPLES.map((text) => (
        <Pressable
          key={text}
          role="button"
          onPress={() => router.push({ pathname: '/add', params: { text } })}
          style={({ pressed }) => [styles.line, { minHeight: 58, paddingHorizontal: 18, borderRadius: 18, backgroundColor: t.paper, opacity: pressed ? 0.7 : 1 }]}>
          <Txt size={18} style={{ flex: 1 }}>{text}</Txt>
          <Icon name="chevron-right" color={t.link} />
        </Pressable>
      ))}
    </View>
  );
}

function Welcome() {
  const t = useTheme();
  const [name, setName] = useState('');
  const [text, setText] = useState('');
  const [failed, setFailed] = useState(false);
  const budget = text.trim() ? parseAmountInput(text) : null;
  const wrong = text.trim() !== '' && budget === null;
  const box = { minHeight: 54, borderWidth: 1.5, borderRadius: 14, borderColor: t.line, paddingHorizontal: 14, fontSize: 18, fontFamily: FONT, color: t.ink } as const;
  return (
    <Sheet style={{ gap: 12 }}>
      <Title>Hi! I’m your bill buddy.</Title>
      <Txt soft>I’ll keep an eye on your spending with you. What should I call you?</Txt>
      <TextInput accessibilityLabel="Your name" value={name} onChangeText={setName} placeholder="Your name" placeholderTextColor={t.soft} maxLength={30} style={box} />
      <Txt soft>How much do you want to spend in a month? You can leave this for later.</Txt>
      <TextInput accessibilityLabel="Monthly budget in rupees" value={text} onChangeText={setText} inputMode="decimal" placeholder="For example 40,000" placeholderTextColor={t.soft} style={[box, { borderColor: wrong ? t.bad : t.line }]} />
      {wrong && <Txt size={15} color={t.bad}>Enter an amount like 40,000, or leave it empty.</Txt>}
      {failed && <Txt size={15} color={t.bad}>That was not saved. Try again.</Txt>}
      <Button label="Nice to meet you" disabled={!name.trim() || wrong} onPress={() => void actions.saveSettings({ name: name.trim(), budget }).catch(() => setFailed(true))} />
    </Sheet>
  );
}

function AddBar({ bottom }: { bottom: number }) {
  const t = useTheme();
  const each = { flex: 1, paddingHorizontal: 6 };
  return (
    <View style={{ backgroundColor: t.book, paddingBottom: bottom, borderTopLeftRadius: 24, borderTopRightRadius: 24 }}>
      <View style={{ width: '100%', maxWidth: PAGE_WIDTH, alignSelf: 'center', flexDirection: 'row', gap: 8, padding: 12 }}>
        <Button style={each} kind="yellow" icon="camera" label="Photo" onPress={() => router.push('/scan')} />
        <Button style={each} kind="yellow" icon="microphone" label="Speak" onPress={() => router.push({ pathname: '/add', params: { voice: '1' } })} />
        <Button style={each} kind="outline" icon="keyboard-outline" label="Type" onPress={() => router.push('/add')} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 4, paddingVertical: 4 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  flash: { position: 'absolute', left: 0, right: 0, bottom: '100%' },
});
