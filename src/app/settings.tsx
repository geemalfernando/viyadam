import { useState } from 'react';
import { TextInput } from 'react-native';

import { Page } from '@/components/Page';
import { FONT, FONT_BOLD, useTheme } from '@/components/theme';
import { Button, Notice, Sheet, Title, Txt } from '@/components/ui';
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
  const savedName = useStore((s) => s.settings.name);
  const [name, setName] = useState(savedName);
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
        <Title size={24}>Your name</Title>
        <TextInput
          accessibilityLabel="Your name"
          value={name}
          onChangeText={setName}
          placeholder="What should I call you?"
          placeholderTextColor={t.soft}
          maxLength={30}
          style={{ minHeight: 56, borderWidth: 1.5, borderRadius: 14, borderColor: t.line, paddingHorizontal: 14, fontSize: 18, fontFamily: FONT, color: t.ink }}
        />
        <Button label="Save name" disabled={name.trim() === savedName} onPress={() => void run(() => actions.saveSettings({ name: name.trim() }), 'Name saved.', 'The name was not saved. Try again.')} />
      </Sheet>

      <Sheet style={{ gap: 12 }}>
        <Title size={24}>Monthly budget</Title>
        <TextInput
          accessibilityLabel="Monthly budget in rupees"
          value={text}
          onChangeText={setText}
          inputMode="decimal"
          placeholder="40,000"
          placeholderTextColor={t.soft}
          style={{ minHeight: 56, borderWidth: 1.5, borderRadius: 14, borderColor: wrong ? t.bad : t.line, paddingHorizontal: 14, fontSize: 24, fontFamily: FONT_BOLD, color: t.ink }}
        />
        {wrong && <Txt size={14} color={t.bad}>Enter an amount like 40,000, or leave it empty for no budget.</Txt>}
        <Button
          label={text.trim() ? 'Save budget' : 'Save with no budget'}
          disabled={wrong || budget === saved}
          onPress={() => void run(() => actions.saveSettings({ budget }), budget ? 'Budget saved.' : 'Budget removed.', 'The budget was not saved. Try again.')}
        />
      </Sheet>

      <Sheet style={{ gap: 12 }}>
        <Title size={24}>Your data</Title>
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
        <Title size={24}>How we use AI</Title>
        <Txt soft>Bills are read by a model that runs on your phone. The month-end prediction and the categories also come from small models on your phone, and they learn only from your own expenses.</Txt>
        <Txt soft>Voice uses your phone’s own speech service. On many phones that means Google or Apple turns the sound into text.</Txt>
      </Sheet>
    </Page>
  );
}
