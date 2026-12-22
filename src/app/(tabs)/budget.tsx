import Head from 'expo-router/head';
import { useMemo, useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';

import { CategoryBadge, useCategoryColor } from '@/components/charts';
import { Card, Columns2, TabScreen, useMonth } from '@/components/screen';
import { FONT_BOLD, useTheme } from '@/components/theme';
import { Button, Icon, Notice, Title, Txt } from '@/components/ui';
import { actions, useStore } from '@/data/store';
import { categoryBudgets, type CategoryBudget } from '@/lib/budgets';
import { category } from '@/lib/categories';
import { evaluateMonth } from '@/lib/evaluateMonth';
import { formatAmount, formatRs, parseAmountInput, type Cents } from '@/lib/money';

const whole = { decimals: 'never' } as const;

export default function Budget() {
  return (
    <>
      <Head>
        <title>Budget | Viyadam</title>
      </Head>
      <TabScreen title="Budget" months>{() => <Body />}</TabScreen>
    </>
  );
}

function Body() {
  const { month, today } = useMonth();
  const all = useStore((s) => s.expenses);
  const { budget, categoryBudgets: limits } = useStore((s) => s.settings);
  const result = useMemo(() => evaluateMonth(all, month, today, budget), [all, month, today, budget]);
  const list = categoryBudgets(result.byCategory, limits);
  const planned = Object.values(limits).reduce((s, v) => s + (v ?? 0), 0);
  return (
    <Columns2
      left={
        <>
          <Whole spent={result.total} budget={budget} />
          {budget !== null && planned > budget && (
            <Notice>Your category budgets add up to {formatRs(planned, whole)}. That is more than the {formatRs(budget, whole)} for the whole month.</Notice>
          )}
        </>
      }
      right={
        <Card title="By category" note="Tap one to set how much it may cost in a month.">
          <View>{list.map((b, i) => <Line key={b.id} item={b} first={i === 0} />)}</View>
        </Card>
      }
    />
  );
}

/** "Rs 4,000 left" or "Rs 300 over". The words say it, so the colour is only extra. */
function Left({ left }: { left: Cents }) {
  const t = useTheme();
  return <Txt bold size={15} color={left < 0 ? t.bad : t.good}>{left < 0 ? `${formatRs(-left)} over` : `${formatRs(left)} left`}</Txt>;
}

function Bar({ share, color, label }: { share: number; color: string; label: string }) {
  const t = useTheme();
  return (
    <View role="progressbar" aria-valuenow={Math.round(share * 100)} accessibilityLabel={label} style={{ height: 8, borderRadius: 4, backgroundColor: t.wash, overflow: 'hidden' }}>
      <View style={{ width: `${Math.min(1, share) * 100}%`, height: '100%', borderRadius: 4, backgroundColor: share > 1 ? t.bad : color }} />
    </View>
  );
}

function Whole({ spent, budget }: { spent: Cents; budget: Cents | null }) {
  const t = useTheme();
  const [editing, setEditing] = useState(false);
  return (
    <Card title="Whole month" link={budget !== null && !editing ? { label: 'Change', onPress: () => setEditing(true) } : undefined}>
      {editing || budget === null ? (
        <LimitBox label="Monthly budget in rupees" value={budget} onDone={() => setEditing(false)} onSave={(v) => actions.saveSettings({ budget: v })} canCancel={budget !== null} />
      ) : (
        <>
          <Title size={30} role="none">{formatRs(spent)}</Title>
          <Bar share={spent / budget} color={t.link} label="Budget used" />
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Txt soft size={15}>of {formatRs(budget)}</Txt>
            <Left left={budget - spent} />
          </View>
        </>
      )}
    </Card>
  );
}

function Line({ item: b, first }: { item: CategoryBudget; first: boolean }) {
  const t = useTheme();
  const color = useCategoryColor()(b.id);
  const [open, setOpen] = useState(false);
  const { label } = category(b.id);
  return (
    <View style={{ borderTopWidth: first ? 0 : 1, borderColor: t.line }}>
      <Pressable
        role="button"
        aria-expanded={open}
        accessibilityLabel={`${label} budget. ${formatRs(b.spent)} spent${b.limit === null ? ', no budget' : ` of ${formatRs(b.limit)}`}`}
        onPress={() => setOpen(!open)}
        style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 11, opacity: pressed ? 0.6 : 1 })}>
        <CategoryBadge id={b.id} size={40} />
        <View style={{ flex: 1, gap: 5 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
            <Txt bold>{label}</Txt>
            {b.left !== null ? <Left left={b.left} /> : <Txt size={15} color={t.link}>Set a budget</Txt>}
          </View>
          {b.limit !== null && <Bar share={b.spent / b.limit} color={color} label={`${label} budget used`} />}
          <Txt soft size={14}>{b.limit === null ? `${formatRs(b.spent)} spent` : `${formatRs(b.spent)} of ${formatRs(b.limit)}`}</Txt>
        </View>
        <Icon name={open ? 'chevron-up' : 'chevron-down'} size={20} color={t.soft} />
      </Pressable>
      {open && (
        <View style={{ paddingBottom: 14 }}>
          <LimitBox
            label={`${label} budget in rupees`}
            value={b.limit}
            canCancel
            onDone={() => setOpen(false)}
            onSave={(v) => actions.setCategoryBudget(b.id, v)}
          />
        </View>
      )}
    </View>
  );
}

function LimitBox({ label, value, onSave, onDone, canCancel }: { label: string; value: Cents | null; onSave: (v: Cents | null) => Promise<void>; onDone: () => void; canCancel: boolean }) {
  const t = useTheme();
  const [text, setText] = useState(value ? formatAmount(value) : '');
  const [failed, setFailed] = useState(false);
  const amount = text.trim() ? parseAmountInput(text) : null;
  const wrong = text.trim() !== '' && amount === null;
  async function save(v: Cents | null) {
    try {
      await onSave(v);
      onDone();
    } catch {
      setFailed(true);
    }
  }
  return (
    <View style={{ gap: 10 }}>
      <TextInput
        accessibilityLabel={label}
        value={text}
        onChangeText={setText}
        autoFocus={canCancel}
        inputMode="decimal"
        placeholder="For example 10,000"
        placeholderTextColor={t.soft}
        style={{ minHeight: 52, borderWidth: 1.5, borderRadius: 12, borderColor: wrong ? t.bad : t.line, outlineColor: t.link, paddingHorizontal: 14, fontSize: 18, fontFamily: FONT_BOLD, color: t.ink }}
      />
      {wrong && <Txt size={15} color={t.bad}>Enter an amount like 10,000.</Txt>}
      {failed && <Txt size={15} color={t.bad}>That was not saved. Try again.</Txt>}
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Button style={{ flex: 1, minHeight: 48 }} label="Save budget" disabled={amount === null || amount === value} onPress={() => void save(amount)} />
        {value !== null && <Button style={{ minHeight: 48 }} kind="danger" label="Remove" onPress={() => void save(null)} />}
      </View>
    </View>
  );
}
