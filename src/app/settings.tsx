import { useState } from 'react';
import { TextInput } from 'react-native';

import { Page } from '@/components/Page';
import { FONT_BOLD, useTheme } from '@/components/theme';
import { Button, Notice, Sheet, Sign, Txt } from '@/components/ui';
import { actions, useStore } from '@/data/store';
import { toCsv } from '@/lib/csv';
import { dayKey } from '@/lib/dates';
import { goBack } from '@/lib/goBack';
import { formatAmount, parseAmountInput } from '@/lib/money';
import { saveFile } from '@/lib/saveFile';

export default function Settings() {
  const status = useStore((s) => s.status);
  // Wait for the saved budget, so the box never starts empty by mistake.
  return status === 'ready' ? <Form /> : <Page title="Settings" onClose={goBack}>{null}</Page>;
}

function Form() {
  const t = useTheme();
  const saved = useStore((s) => s.settings.budget);
  const expenses = useStore((s) => s.expenses);
  const [text, setText] = useState(saved ? formatAmount(saved) : '');
  const [asking, setAsking] = useState(false);
  const [message, setMessage] = useState<{ text: string; bad?: boolean } | null>(null);
  const budget = text.trim() ? parseAmountInput(text) : null;
  const wrong = text.trim() !== '' && budget === null;

  async function run(work: () => Promise<void>, done: string | null, failed: string) {
    setMessage(null);
    try {
      await work();
      if (done) setMessage({ text: done });
    } catch {
      setMessage({ text: failed, bad: true });
    }
  }

  return (
    <Page title="Settings" onClose={goBack}>
      {message && <Notice tone={message.bad ? 'bad' : 'info'}>{message.text}</Notice>}
      <Sheet style={{ gap: 12 }}>
        <Sign bold size={24} role="heading" aria-level={2}>Monthly budget</Sign>
        <TextInput
          accessibilityLabel="Monthly budget in rupees"
          value={text}
          onChangeText={setText}
          inputMode="decimal"
          placeholder="40,000"
          placeholderTextColor={t.soft}
          style={{ minHeight: 56, borderWidth: 1.5, borderRadius: 4, borderColor: wrong ? t.bad : t.line, paddingHorizontal: 14, fontSize: 24, fontFamily: FONT_BOLD, color: t.ink }}
        />
        {wrong && <Txt size={14} color={t.bad}>Enter an amount like 40,000, or leave it empty for no budget.</Txt>}
        <Button
          label={text.trim() ? 'Save budget' : 'Save with no budget'}
          disabled={wrong || budget === saved}
          onPress={() => void run(() => actions.saveSettings({ budget }), budget ? 'Budget saved.' : 'Budget removed.', 'The budget was not saved. Try again.')}
        />
      </Sheet>

      <Sheet style={{ gap: 12 }}>
        <Sign bold size={24} role="heading" aria-level={2}>Your data</Sign>
        <Txt soft>Your expenses are kept only on this device. We have no account and no server, so save a copy sometimes. It opens in Excel or Google Sheets.</Txt>
        <Button
          kind="quiet"
          icon="download"
          label="Save a copy (CSV)"
          disabled={expenses.length === 0}
          onPress={() => void run(() => saveFile(`viyadam-${dayKey(new Date())}.csv`, toCsv(expenses)), null, 'The copy was not made. Try again.')}
        />
        {asking ? (
          <>
            <Txt bold>Delete all {expenses.length} expenses? You cannot get them back.</Txt>
            <Button kind="danger" label="Yes, delete everything" onPress={() => void run(async () => { await actions.clear(); setAsking(false); }, 'All expenses are deleted.', 'Nothing was deleted. Try again.')} />
            <Button kind="quiet" label="Keep them" onPress={() => setAsking(false)} />
          </>
        ) : (
          <Button kind="danger" icon="delete-outline" label="Delete all expenses" disabled={expenses.length === 0} onPress={() => setAsking(true)} />
        )}
      </Sheet>

      <Sheet style={{ gap: 8 }}>
        <Sign bold size={24} role="heading" aria-level={2}>How we use AI</Sign>
        <Txt soft>Bills are read by a model that runs on your phone. The month-end prediction and the categories also come from small models on your phone, and they learn only from your own expenses.</Txt>
        <Txt soft>Voice uses your phone’s own speech service. On many phones that means Google or Apple turns the sound into text.</Txt>
      </Sheet>
    </Page>
  );
}
