import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { CATEGORIES } from '@/lib/categories';
import { dayKey, dayTitle, shiftDay } from '@/lib/dates';
import type { Draft } from '@/lib/expense';
import { formatAmount, parseAmountInput } from '@/lib/money';
import { MONO_BOLD, useTheme } from './theme';
import { Icon, IconButton, Txt } from './ui';

/** `amount` is 0 while the amount box holds something we cannot use. */
export function DraftEditor<T extends Draft>({ draft, onChange }: { draft: T; onChange: (next: T) => void }) {
  const t = useTheme();
  const today = dayKey(new Date());
  const [amountText, setAmountText] = useState(draft.amount ? formatAmount(draft.amount) : '');
  const bad = draft.amount === 0;

  return (
    <View style={{ gap: 14 }}>
      <View style={styles.row}>
        <TextInput
          accessibilityLabel="What was it for"
          value={draft.note}
          onChangeText={(note) => onChange({ ...draft, note })}
          placeholder="What was it for?"
          placeholderTextColor={t.soft}
          maxLength={120}
          style={[styles.input, { flex: 1, minWidth: 0, color: t.ink, borderColor: t.line }]}
        />
        <TextInput
          accessibilityLabel="Amount in rupees"
          value={amountText}
          onChangeText={(text) => {
            setAmountText(text);
            onChange({ ...draft, amount: parseAmountInput(text) ?? 0 });
          }}
          inputMode="decimal"
          placeholder="Rs"
          placeholderTextColor={t.soft}
          style={[styles.input, { width: 124, textAlign: 'right', fontFamily: MONO_BOLD, color: t.ink, borderColor: bad ? t.bad : t.line }]}
        />
      </View>
      {bad && <Txt size={14} color={t.bad}>Enter an amount above zero, like 450 or 1,250.50.</Txt>}

      <View role="radiogroup" accessibilityLabel="Category" style={styles.chips}>
        {CATEGORIES.map((c) => {
          const on = c.id === draft.category;
          return (
            <Pressable
              key={c.id}
              role="radio"
              aria-checked={on}
              accessibilityLabel={c.label}
              onPress={() => onChange({ ...draft, category: c.id })}
              style={[styles.chip, { borderColor: on ? t.carbon : t.line, backgroundColor: on ? t.carbon : 'transparent' }]}>
              <Icon name={c.icon} size={17} color={on ? t.onCarbon : t.soft} />
              <Txt size={14} color={on ? t.onCarbon : t.ink}>{c.label}</Txt>
            </Pressable>
          );
        })}
      </View>

      <View style={[styles.row, { alignItems: 'center' }]}>
        <Txt soft size={15} style={{ flex: 1 }}>Day</Txt>
        <IconButton icon="chevron-left" label="One day earlier" onPress={() => onChange({ ...draft, day: shiftDay(draft.day, -1) })} />
        <Txt bold size={15} style={{ minWidth: 92, textAlign: 'center' }}>{dayTitle(draft.day, today)}</Txt>
        <IconButton icon="chevron-right" label="One day later" disabled={draft.day >= today} onPress={() => onChange({ ...draft, day: shiftDay(draft.day, 1) })} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 10 },
  input: { minHeight: 50, borderWidth: 1.5, borderRadius: 8, paddingHorizontal: 12, fontSize: 16 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 40, paddingHorizontal: 12, borderRadius: 20, borderWidth: 1.5 },
});
