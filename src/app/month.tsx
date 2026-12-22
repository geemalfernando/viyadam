import { router } from 'expo-router';
import Head from 'expo-router/head';
import { useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { DayStrip } from '@/components/DayStrip';
import { Flash } from '@/components/Flash';
import { PAGE_WIDTH, useOnDevice, useTheme, WIDE, YELLOW } from '@/components/theme';
import { Amount, Button, Icon, IconButton, Notice, Rule, Sheet, Sign, Txt } from '@/components/ui';
import { actions, useStore } from '@/data/store';
import { category } from '@/lib/categories';
import { dayKey, dayTitle, monthName, monthOf, monthTitle, shiftMonth, type DayKey } from '@/lib/dates';
import { evaluateMonth, type MonthEvaluation } from '@/lib/evaluateMonth';
import type { Expense } from '@/lib/expense';
import { formatAmount, formatRs } from '@/lib/money';

const whole = { decimals: 'never' } as const;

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
  const [day, setDay] = useState<DayKey | null>(null);
  const result = useMemo(() => evaluateMonth(all, month, today, budget), [all, month, today, budget]);
  const expenses = useMemo(() => all.filter((e) => monthOf(e.day) === month), [all, month]);
  // A chosen day can disappear when its last expense is deleted.
  const chosen = day && expenses.some((e) => e.day === day) ? day : null;

  const column = { width: '100%', maxWidth: wide ? 1040 : PAGE_WIDTH, alignSelf: 'center' } as const;
  const go = (by: number) => {
    setMonth(shiftMonth(month, by));
    setDay(null);
  };

  return (
    <View style={{ flex: 1, backgroundColor: t.table }}>
      <ScrollView contentContainerStyle={{ paddingBottom: 32 }}>
        <View style={{ backgroundColor: t.book, paddingTop: insets.top, paddingBottom: result.count ? 52 : 28 }}>
          <View style={column}>
            <View style={styles.top}>
              <IconButton icon="chevron-left" label="Month before" color={t.onBook} onPress={() => go(-1)} />
              <Txt bold color={t.onBook} role="heading" style={{ textAlign: 'center', minWidth: 132 }}>{monthTitle(month)}</Txt>
              <IconButton icon="chevron-right" label="Month after" color={t.onBook} disabled={month >= monthOf(today)} onPress={() => go(1)} />
              <View style={{ flex: 1 }} />
              <IconButton icon="cog" label="Settings" color={t.onBook} onPress={() => router.push('/settings')} />
            </View>
            {status === 'ready' && (
              <View style={{ paddingHorizontal: 20, gap: 18 }}>
                <Total result={result} />
                {result.count > 0 && <DayStrip month={month} expenses={expenses} forecast={result.forecast} chosen={chosen} onChoose={setDay} />}
              </View>
            )}
          </View>
        </View>

        <View style={[column, { paddingHorizontal: 16 }]}>
          {status === 'loading' && <ActivityIndicator color={t.link} style={{ marginTop: 60 }} />}
          {status === 'failed' && (
            <View style={{ gap: 16, paddingTop: 20 }}>
              <Notice tone="bad">We could not open your saved expenses. Nothing was deleted. If you are in a private window, open the app in a normal one.</Notice>
              <Button label="Try again" onPress={() => void actions.load()} />
            </View>
          )}
          {status === 'ready' && result.count === 0 && <Start current={month === monthOf(today)} />}
          {status === 'ready' && chosen && (
            <View style={{ marginTop: -34 }}>
              <Sheet torn style={{ gap: 14 }}>
                <DayList expenses={expenses.filter((e) => e.day === chosen)} today={today} />
                <Button kind="quiet" icon="close" label="Show all days" onPress={() => setDay(null)} />
              </Sheet>
            </View>
          )}
          {status === 'ready' && !chosen && result.count > 0 && (
            <View style={wide ? { flexDirection: 'row', gap: 32, alignItems: 'flex-start' } : { gap: 28 }}>
              <View style={{ marginTop: -34, ...(wide && { flex: 1 }) }}>
                <Copies result={result} />
              </View>
              <View style={[{ gap: 24 }, wide && { flex: 1, paddingTop: 24 }]}>
                {result.tips.length > 0 && (
                  <View style={{ gap: 6 }}>
                    <Sign bold size={22} role="heading" aria-level={2}>What we noticed</Sign>
                    {result.tips.map((tip) => <Txt key={tip} soft>{tip}</Txt>)}
                  </View>
                )}
                <DayList expenses={expenses} today={today} />
              </View>
            </View>
          )}
        </View>
      </ScrollView>

      {status === 'ready' && (
        <View>
          <View style={styles.flash}><Flash /></View>
          <AddBar bottom={insets.bottom} />
        </View>
      )}
    </View>
  );
}

function Total({ result: r }: { result: MonthEvaluation }) {
  const t = useTheme();
  const used = r.budget ? r.total / r.budget : 0;
  const alarm = r.verdict === 'over' || r.verdict === 'watch';
  return (
    <View>
      <Sign bold size={64} color={t.onBook} adjustsFontSizeToFit numberOfLines={1} style={{ marginBottom: 2 }}>{formatRs(r.total)}</Sign>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {alarm && <View style={{ marginTop: 1 }}><Icon name="alert-circle-outline" color={YELLOW} /></View>}
        <Txt bold size={18} color={t.onBook} style={{ flex: 1 }}>{r.headline}</Txt>
      </View>
      {r.perDay !== null && r.perDay > 0 && <Txt color={t.onBookSoft}>You can spend {formatRs(r.perDay, whole)} a day.</Txt>}
      {r.budget !== null && (
        <View
          role="progressbar"
          aria-valuenow={Math.round(used * 100)}
          accessibilityLabel="Budget used"
          style={{ height: 8, backgroundColor: t.bookLine, marginTop: 12 }}>
          <View style={{ width: `${Math.min(1, used) * 100}%`, height: '100%', backgroundColor: t.onBook }} />
        </View>
      )}
      {r.budget === null && r.total > 0 && (
        <Pressable role="link" onPress={() => router.push('/settings')} style={{ minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' }}>
          <Txt bold color={YELLOW}>Set a monthly budget</Txt>
        </Pressable>
      )}
    </View>
  );
}

/** The white copy is what you spent. The pink copy under it is what we expect. */
function Copies({ result: r }: { result: MonthEvaluation }) {
  const t = useTheme();
  const f = r.forecast;
  return (
    <View>
      <View style={{ zIndex: 1 }}>
        <Sheet torn style={{ paddingBottom: 14, gap: 16 }}>
          {r.byCategory.map((c) => (
            <View key={c.id} accessible accessibilityLabel={`${category(c.id).label}, ${formatRs(c.total)}, ${Math.round(c.share * 100)} percent`}>
              <View style={styles.line}>
                <Icon name={category(c.id).icon} color={t.link} />
                <Txt style={{ flex: 1 }}>{category(c.id).label}</Txt>
                <Amount cents={c.total} />
              </View>
              <View style={{ marginLeft: 32, marginTop: 5, height: 5, backgroundColor: t.wash }}>
                <View style={{ height: 5, width: `${Math.max(1, c.share * 100)}%`, backgroundColor: t.link }} />
              </View>
            </View>
          ))}
        </Sheet>
      </View>
      {f && (
        <View style={{ marginTop: -8, marginHorizontal: 8 }}>
          <Sheet torn color={t.pink} style={{ paddingTop: 26, paddingBottom: 14 }}>
            <Txt bold color={t.onPink}>{monthName(r.month)} will likely end near</Txt>
            <Sign bold size={40} color={t.onPink}>{formatRs(f.expected, whole)}</Sign>
            <Txt size={16} color={t.onPink}>
              Most likely between {formatAmount(f.low, whole)} and {formatAmount(f.high, whole)}.{f.daysUsed < 30 ? ' It gets better as you add more days.' : ''}
            </Txt>
            {f.upcoming.length > 0 && <Rule color={t.onPink} />}
            {f.upcoming.map((b) => (
              <View key={b.note} style={styles.line}>
                <Txt color={t.onPink} style={{ flex: 1 }}>{b.note}, not paid yet</Txt>
                <Amount color={t.onPink} cents={Math.round(b.amount / 100) * 100} />
              </View>
            ))}
          </Sheet>
        </View>
      )}
    </View>
  );
}

const EXAMPLES = ['lunch 450, bus 120', '3 buns 80 each', 'තේ 80 සහ පොත් 1200'];

function Start({ current }: { current: boolean }) {
  const t = useTheme();
  if (!current) return <Txt soft style={{ paddingTop: 24 }}>Go to the next month, or add something and set its day back.</Txt>;
  return (
    <View style={{ paddingTop: 24, gap: 14, maxWidth: PAGE_WIDTH }}>
      <Sign bold size={30} role="heading" aria-level={2}>Add your first expense</Sign>
      <Txt soft>Take a photo of a bill, or tell it what you bought. Tap one of these to see how it works.</Txt>
      {EXAMPLES.map((text) => (
        <Pressable
          key={text}
          role="button"
          onPress={() => router.push({ pathname: '/add', params: { text } })}
          style={({ pressed }) => [styles.line, { minHeight: 58, paddingHorizontal: 16, backgroundColor: t.paper, opacity: pressed ? 0.7 : 1 }]}>
          <Txt size={18} style={{ flex: 1 }}>{text}</Txt>
          <Icon name="chevron-right" color={t.link} />
        </Pressable>
      ))}
    </View>
  );
}

function DayList({ expenses, today }: { expenses: Expense[]; today: string }) {
  const t = useTheme();
  const days = new Map<string, Expense[]>();
  for (const e of [...expenses].sort((a, b) => b.day.localeCompare(a.day) || b.createdAt - a.createdAt)) {
    days.set(e.day, [...(days.get(e.day) ?? []), e]);
  }
  return [...days].map(([day, list]) => (
    <View key={day}>
      <View style={[styles.line, { alignItems: 'baseline', marginBottom: 2 }]}>
        <Sign bold size={22} role="heading" aria-level={2} style={{ flex: 1 }}>{dayTitle(day, today)}</Sign>
        <Amount color={t.soft} cents={list.reduce((s, e) => s + e.amount, 0)} />
      </View>
      {list.map((e) => (
        <Pressable
          key={e.id}
          role="button"
          accessibilityLabel={`Edit ${e.note || category(e.category).label}, ${formatRs(e.amount)}`}
          onPress={() => router.push({ pathname: '/edit', params: { id: e.id } })}
          style={({ pressed }) => [styles.line, styles.expense, { borderColor: t.line, opacity: pressed ? 0.6 : 1 }]}>
          <Icon name={category(e.category).icon} size={20} color={t.link} />
          <Txt numberOfLines={1} style={{ flex: 1 }}>{e.note || category(e.category).label}</Txt>
          <Amount cents={e.amount} />
        </Pressable>
      ))}
    </View>
  ));
}

function AddBar({ bottom }: { bottom: number }) {
  const t = useTheme();
  const each = { flex: 1, paddingHorizontal: 6 };
  return (
    <View style={{ backgroundColor: t.book, paddingBottom: bottom }}>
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
  expense: { minHeight: 52, borderBottomWidth: 1 },
  flash: { position: 'absolute', left: 0, right: 0, bottom: '100%' },
});
