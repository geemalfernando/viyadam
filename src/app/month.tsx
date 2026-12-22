import { router } from 'expo-router';
import Head from 'expo-router/head';
import { useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { PAGE_WIDTH, useOnDevice, useTheme } from '@/components/theme';
import { Button, Icon, IconButton, Notice, Paper, Rule, Txt } from '@/components/ui';
import { actions, useStore } from '@/data/store';
import { category } from '@/lib/categories';
import { dayKey, dayTitle, monthOf, monthTitle, shiftMonth } from '@/lib/dates';
import { evaluateMonth, type MonthEvaluation } from '@/lib/evaluateMonth';
import type { Expense } from '@/lib/expense';
import { formatAmount, formatRs } from '@/lib/money';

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
  const status = useStore((s) => s.status);
  const expenses = useStore((s) => s.expenses);
  const budget = useStore((s) => s.settings.budget);
  const today = dayKey(new Date());
  const [chosen, setChosen] = useState<string | null>(null);
  const month = chosen ?? monthOf(today);
  const result = useMemo(() => evaluateMonth(expenses, month, today, budget), [expenses, month, today, budget]);

  return (
    <View style={{ flex: 1, backgroundColor: t.desk, paddingTop: insets.top }}>
      <View style={[styles.column, styles.top]}>
        <IconButton icon="chevron-left" label="Month before" onPress={() => setChosen(shiftMonth(month, -1))} />
        <Txt bold size={18} role="heading" style={{ textAlign: 'center', minWidth: 150 }}>{monthTitle(month)}</Txt>
        <IconButton icon="chevron-right" label="Month after" disabled={month >= monthOf(today)} onPress={() => setChosen(shiftMonth(month, 1))} />
        <View style={{ flex: 1 }} />
        <IconButton icon="cog" label="Settings" onPress={() => router.push('/settings')} />
      </View>

      <ScrollView contentContainerStyle={[styles.column, { padding: 16, paddingTop: 4, gap: 24, paddingBottom: 32 }]}>
        {status === 'loading' && <ActivityIndicator color={t.carbon} style={{ marginTop: 60 }} />}
        {status === 'failed' && (
          <>
            <Notice tone="bad">We could not open your saved expenses. Nothing was deleted. If you are in a private window, open the app in a normal one.</Notice>
            <Button label="Try again" onPress={() => void actions.load()} />
          </>
        )}
        {status === 'ready' && (
          <>
            <Bill result={result} />
            {result.tips.length > 0 && (
              <View style={{ gap: 6 }}>
                <Txt bold>What we noticed</Txt>
                {result.tips.map((tip) => <Txt key={tip} soft>{tip}</Txt>)}
              </View>
            )}
            <DayList expenses={expenses.filter((e) => monthOf(e.day) === month)} today={today} />
          </>
        )}
      </ScrollView>

      {status === 'ready' && <AddBar bottom={insets.bottom} />}
    </View>
  );
}

function Bill({ result: r }: { result: MonthEvaluation }) {
  const t = useTheme();
  const tone = { over: t.bad, watch: t.warn, 'on-track': t.good, empty: t.ink, 'no-budget': t.ink }[r.verdict];
  const used = r.budget ? Math.min(1, r.total / r.budget) : 0;

  return (
    <Paper torn style={{ paddingBottom: 24 }}>
      <Txt soft>Spent</Txt>
      <Txt mono bold size={38} adjustsFontSizeToFit numberOfLines={1}>{formatRs(r.total)}</Txt>
      {r.budget !== null && (
        <View
          role="progressbar"
          aria-valuenow={Math.round(used * 100)}
          accessibilityLabel="Budget used"
          style={[styles.track, { backgroundColor: t.wash }]}>
          <View style={{ width: `${used * 100}%`, height: '100%', backgroundColor: tone }} />
        </View>
      )}
      <Txt bold color={tone} style={{ marginTop: r.budget === null ? 6 : 0 }}>{r.headline}</Txt>
      {r.budget === null && r.total > 0 && (
        <Pressable role="link" onPress={() => router.push('/settings')} style={{ minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' }}>
          <Txt bold color={t.carbon}>Set a monthly budget</Txt>
        </Pressable>
      )}
      {r.perDay !== null && r.perDay > 0 && <Txt soft>You can spend {formatRs(r.perDay, { decimals: 'never' })} a day.</Txt>}

      {r.count === 0 && <Txt soft style={{ marginTop: 10 }}>Take a photo of a bill, or say something like “lunch 450, bus 120”.</Txt>}

      {r.byCategory.length > 0 && (
        <>
          <Rule />
          <View style={{ gap: 14 }}>
            {r.byCategory.map((c) => (
              <View key={c.id} accessible accessibilityLabel={`${category(c.id).label}, ${formatRs(c.total)}, ${Math.round(c.share * 100)} percent`}>
                <View style={styles.line}>
                  <Icon name={category(c.id).icon} size={19} color={t.soft} />
                  <Txt style={{ flex: 1 }}>{category(c.id).label}</Txt>
                  <Txt mono>{formatAmount(c.total)}</Txt>
                </View>
                <View style={{ marginLeft: 29, marginTop: 5, height: 4, width: `${Math.max(1, c.share * 90)}%`, backgroundColor: t.carbon, borderRadius: 2 }} />
              </View>
            ))}
          </View>
        </>
      )}

      {r.forecast && (
        <>
          <Rule />
          <View style={styles.line}>
            <Txt bold style={{ flex: 1 }}>Predicted month end</Txt>
            <Txt mono bold>{formatAmount(r.forecast.expected, { decimals: 'never' })}</Txt>
          </View>
          <Txt soft size={15}>
            Most likely between {formatAmount(r.forecast.low, { decimals: 'never' })} and {formatAmount(r.forecast.high, { decimals: 'never' })}.
            {r.forecast.daysUsed < 30 ? ' It gets better as you add more days.' : ''}
          </Txt>
          {r.forecast.upcoming.map((b) => (
            <View key={b.note} style={[styles.line, { marginTop: 8 }]}>
              <Txt soft size={15} style={{ flex: 1 }}>{b.note}, not paid yet</Txt>
              <Txt mono soft size={15}>{formatAmount(b.amount, { decimals: 'never' })}</Txt>
            </View>
          ))}
        </>
      )}
    </Paper>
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
      <View style={styles.line}>
        <Txt bold style={{ flex: 1 }}>{dayTitle(day, today)}</Txt>
        <Txt mono soft size={15}>{formatAmount(list.reduce((s, e) => s + e.amount, 0))}</Txt>
      </View>
      {list.map((e) => (
        <Pressable
          key={e.id}
          role="button"
          accessibilityLabel={`Edit ${e.note || category(e.category).label}, ${formatRs(e.amount)}`}
          onPress={() => router.push({ pathname: '/edit', params: { id: e.id } })}
          style={({ pressed }) => [styles.line, styles.expense, { borderColor: t.line, opacity: pressed ? 0.6 : 1 }]}>
          <Icon name={category(e.category).icon} size={19} color={t.soft} />
          <Txt numberOfLines={1} style={{ flex: 1 }}>{e.note || category(e.category).label}</Txt>
          <Txt mono>{formatAmount(e.amount)}</Txt>
        </Pressable>
      ))}
    </View>
  ));
}

function AddBar({ bottom }: { bottom: number }) {
  const t = useTheme();
  return (
    <View style={{ backgroundColor: t.paper, borderTopWidth: 1.5, borderColor: t.line, paddingBottom: bottom }}>
      <View style={[styles.column, { flexDirection: 'row', gap: 8, padding: 12 }]}>
        <Button style={{ flex: 1, paddingHorizontal: 8 }} icon="camera" label="Photo" onPress={() => router.push('/scan')} />
        <Button style={{ flex: 1, paddingHorizontal: 8 }} icon="microphone" label="Speak" onPress={() => router.push({ pathname: '/add', params: { voice: '1' } })} />
        <Button style={{ flex: 1, paddingHorizontal: 8 }} icon="keyboard-outline" label="Type" kind="quiet" onPress={() => router.push('/add')} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  column: { width: '100%', maxWidth: PAGE_WIDTH, alignSelf: 'center' },
  top: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 4 },
  track: { height: 10, borderRadius: 5, overflow: 'hidden', marginVertical: 10 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  expense: { minHeight: 50, borderBottomWidth: StyleSheet.hairlineWidth },
});
