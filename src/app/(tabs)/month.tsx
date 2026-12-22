import { router } from 'expo-router';
import Head from 'expo-router/head';
import { useMemo, useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';

import { BuddyBadge, type Mood } from '@/components/Buddy';
import { ExpenseRow, newestFirst } from '@/components/ExpenseList';
import { Card, Columns2, TabScreen } from '@/components/screen';
import { FONT, useTheme, YELLOW } from '@/components/theme';
import { Button, Icon, IconButton, Sheet, Title, Txt } from '@/components/ui';
import { actions, useStore } from '@/data/store';
import { dayKey, daysInMonth, dayTitle, monthName, monthOf, shiftDay } from '@/lib/dates';
import { evaluateMonth, type MonthEvaluation } from '@/lib/evaluateMonth';
import { formatRs, parseAmountInput } from '@/lib/money';

const whole = { decimals: 'never' } as const;

export default function Home() {
  const name = useStore((s) => s.settings.name);
  return (
    <>
      <Head>
        <title>Home | Viyadam</title>
      </Head>
      <TabScreen title={greeting(name)} side={<IconButton icon="cog-outline" label="Settings" onPress={() => router.push('/settings')} />}>
        {() => <HomeBody />}
      </TabScreen>
    </>
  );
}

function greeting(name: string): string {
  const hour = new Date().getHours();
  const part = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  return name ? `${part}, ${name}` : part;
}

/** Home is always about now. The other tabs can look at older months. */
function HomeBody() {
  const all = useStore((s) => s.expenses);
  const budget = useStore((s) => s.settings.budget);
  const today = dayKey(new Date());
  const month = monthOf(today);
  const result = useMemo(() => evaluateMonth(all, month, today, budget), [all, month, today, budget]);
  const recent = useMemo(() => [...all].sort(newestFirst).slice(0, 5), [all]);
  const spent = (from: string) => all.filter((e) => e.day >= from && e.day <= today).reduce((s, e) => s + e.amount, 0);
  const weekStart = shiftDay(today, -((new Date().getDay() + 6) % 7));

  if (all.length === 0) return <Start />;
  return (
    <Columns2
      left={
        <>
          <Summary result={result} />
          <View style={{ flexDirection: 'row', gap: 14 }}>
            <Tile label="Today" value={spent(today)} />
            <Tile label="This week" value={spent(weekStart)} />
          </View>
          <BuddyCard result={result} />
        </>
      }
      right={
        <>
          <Card title="Recent expenses" link={{ label: 'See all', onPress: () => router.navigate('/expenses') }}>
            <View style={{ marginVertical: -4 }}>
              {recent.map((e, i) => <ExpenseRow key={e.id} expense={e} today={today} line={i > 0} />)}
            </View>
          </Card>
          <Upcoming result={result} today={today} />
        </>
      }
    />
  );
}

function Summary({ result: r }: { result: MonthEvaluation }) {
  const t = useTheme();
  const used = r.budget ? r.total / r.budget : 0;
  const daysLeft = daysInMonth(r.month) - new Date().getDate() + 1;
  return (
    <View style={{ backgroundColor: t.book, borderRadius: 20, padding: 20 }}>
      <Txt size={15} color={t.onBookSoft}>Spent in {monthName(r.month)}</Txt>
      <Title size={38} role="none" color={t.onBook} adjustsFontSizeToFit numberOfLines={1}>{formatRs(r.total)}</Title>
      {r.budget !== null ? (
        <>
          <View
            role="progressbar"
            aria-valuenow={Math.round(used * 100)}
            accessibilityLabel="Budget used"
            style={{ height: 8, borderRadius: 4, backgroundColor: t.bookLine, marginTop: 14, overflow: 'hidden' }}>
            <View style={{ width: `${Math.min(1, used) * 100}%`, height: '100%', borderRadius: 4, backgroundColor: used > 1 ? YELLOW : t.onBook }} />
          </View>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12, marginTop: 8 }}>
            <Txt size={15} color={t.onBookSoft}>{Math.round(used * 100)}% of {formatRs(r.budget, whole)}</Txt>
            <Txt size={15} bold color={t.onBook}>
              {r.left! >= 0 ? `${formatRs(r.left!, whole)} left for ${daysLeft} ${daysLeft === 1 ? 'day' : 'days'}` : `${formatRs(-r.left!, whole)} over`}
            </Txt>
          </View>
        </>
      ) : (
        <Button kind="outline" label="Set a monthly budget" onPress={() => router.navigate('/budget')} style={{ marginTop: 14, minHeight: 48 }} />
      )}
    </View>
  );
}

function Tile({ label, value }: { label: string; value: number }) {
  return (
    <View style={{ flex: 1 }}>
      <Sheet style={{ paddingVertical: 14 }}>
        <Txt soft size={15}>{label}</Txt>
        <Txt bold size={20} adjustsFontSizeToFit numberOfLines={1}>{formatRs(value)}</Txt>
      </Sheet>
    </View>
  );
}

const MOODS: Record<MonthEvaluation['verdict'], Mood> = { empty: 'hello', 'no-budget': 'hello', 'on-track': 'happy', watch: 'worried', over: 'oops' };

function BuddyCard({ result: r }: { result: MonthEvaluation }) {
  const t = useTheme();
  const saved = useStore((s) => s.flash?.id);
  return (
    <Pressable
      role="link"
      onPress={() => router.navigate('/stats')}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: t.wash, borderRadius: 20, padding: 14, opacity: pressed ? 0.7 : 1 })}>
      <BuddyBadge mood={MOODS[r.verdict]} hop={saved} />
      <View style={{ flex: 1, gap: 2 }}>
        {/* The blue card already says how much is left. */}
        <Txt bold>{r.verdict === 'on-track' ? 'You’re doing well.' : r.headline}</Txt>
        {r.forecast && <Txt soft size={15}>{monthName(r.month)} may end near {formatRs(r.forecast.expected, whole)}.</Txt>}
        {r.perDay !== null && r.perDay > 0 && <Txt soft size={15}>{formatRs(r.perDay, whole)} a day is OK.</Txt>}
      </View>
      <Icon name="chevron-right" color={t.soft} />
    </Pressable>
  );
}

function Upcoming({ result, today }: { result: MonthEvaluation; today: string }) {
  const t = useTheme();
  const bills = result.forecast?.upcoming ?? [];
  if (bills.length === 0) return null;
  return (
    <Card title="Still to pay" note="You paid these in the last two months.">
      {bills.map((b) => (
        <View key={b.note} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: t.pink, borderRadius: 12, padding: 14 }}>
          <View style={{ flex: 1 }}>
            <Txt bold color={t.onPink}>{b.note}</Txt>
            <Txt size={14} color={t.onPink}>Around {dayTitle(b.day, today)}</Txt>
          </View>
          <Txt bold color={t.onPink}>{formatRs(b.amount, whole)}</Txt>
        </View>
      ))}
    </Card>
  );
}

/* ---------- First visit ---------- */

const EXAMPLES = ['lunch 450, bus 120', '3 buns 80 each', 'තේ 80 සහ පොත් 1200'];

function Start() {
  const t = useTheme();
  const name = useStore((s) => s.settings.name);
  return (
    <Columns2
      left={name ? <Hello /> : <Welcome />}
      right={
        <Card title="Add your first expense" note="Tap the + button, then show me a bill or just tell me. Or tap one of these to see how it works.">
          <View style={{ gap: 8 }}>
            {EXAMPLES.map((text) => (
              <Pressable
                key={text}
                role="button"
                onPress={() => router.push({ pathname: '/add', params: { text } })}
                style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', minHeight: 52, paddingHorizontal: 14, borderRadius: 12, backgroundColor: t.wash, opacity: pressed ? 0.7 : 1 })}>
                <Txt style={{ flex: 1 }}>{text}</Txt>
                <Icon name="chevron-right" color={t.link} />
              </Pressable>
            ))}
          </View>
        </Card>
      }
    />
  );
}

function Hello() {
  const t = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: t.wash, borderRadius: 20, padding: 14 }}>
      <BuddyBadge mood="hello" />
      <Txt bold style={{ flex: 1 }}>I’m ready when you are. What did you buy today?</Txt>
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
  const box = { minHeight: 52, borderWidth: 1.5, borderRadius: 12, borderColor: t.line, paddingHorizontal: 14, fontSize: 17, fontFamily: FONT, color: t.ink } as const;
  return (
    <Sheet style={{ gap: 12 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
        <BuddyBadge mood="hello" />
        <View style={{ flex: 1 }}>
          <Title>Hi! I’m your bill buddy.</Title>
          <Txt soft>What should I call you?</Txt>
        </View>
      </View>
      <TextInput accessibilityLabel="Your name" value={name} onChangeText={setName} placeholder="Your name" placeholderTextColor={t.soft} maxLength={30} style={box} />
      <Txt soft>How much do you want to spend in a month? You can leave this for later.</Txt>
      <TextInput accessibilityLabel="Monthly budget in rupees" value={text} onChangeText={setText} inputMode="decimal" placeholder="For example 40,000" placeholderTextColor={t.soft} style={[box, wrong && { borderColor: t.bad }]} />
      {wrong && <Txt size={15} color={t.bad}>Enter an amount like 40,000, or leave it empty.</Txt>}
      {failed && <Txt size={15} color={t.bad}>That was not saved. Try again.</Txt>}
      <Button label="Nice to meet you" disabled={!name.trim() || wrong} onPress={() => void actions.saveSettings({ name: name.trim(), budget }).catch(() => setFailed(true))} />
    </Sheet>
  );
}
