import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { TextInput, View } from 'react-native';

import { CategoryBadge } from '@/components/charts';
import { Page } from '@/components/Page';
import { FONT, useTheme } from '@/components/theme';
import { Amount, Button, Notice, Rule, Sheet, Txt } from '@/components/ui';
import { actions, categoryModel } from '@/data/store';
import { dayKey } from '@/lib/dates';
import { goBack } from '@/lib/goBack';
import { formatRs } from '@/lib/money';
import { textToDrafts } from '@/ml/toDrafts';

export default function Add() {
  const { voice, text } = useLocalSearchParams<{ voice?: string; text?: string }>();
  // Old home screen shortcuts still open this address for voice.
  return voice === '1' ? <Redirect href="/speak" /> : <Typing given={text ?? ''} />;
}

function Typing({ given }: { given: string }) {
  const t = useTheme();
  const [text, setText] = useState(given);
  const drafts = textToDrafts(text, dayKey(new Date()), 'typed', categoryModel());
  const total = drafts.reduce((s, d) => s + d.amount, 0);

  function next() {
    actions.setDrafts(drafts);
    router.replace('/review');
  }

  return (
    <Page
      title="What did you buy?"
      onClose={goBack}
      footer={<Button label={drafts.length ? `Check and save ${formatRs(total)}` : 'Check and save'} disabled={drafts.length === 0} onPress={next} />}>
      <TextInput
        accessibilityLabel="What you spent"
        value={text}
        onChangeText={setText}
        autoFocus={!given}
        multiline
        maxLength={1000}
        placeholder="lunch 450, bus 120 and tea 80"
        placeholderTextColor={t.soft}
        style={{ minHeight: 110, fontFamily: FONT, fontSize: 22, lineHeight: 31, padding: 16, borderRadius: 18, borderWidth: 1.5, borderColor: t.line, outlineColor: t.link, backgroundColor: t.paper, color: t.ink, textAlignVertical: 'top' }}
      />
      {text.trim() !== '' && drafts.length === 0 && <Notice>How much was it? Add the price, like “tea 80”.</Notice>}
      {drafts.length > 0 && (
        <Sheet torn>
          {drafts.map((d, i) => (
            <View key={i} style={{ flexDirection: 'row', gap: 10, alignItems: 'center', minHeight: 46 }}>
              <CategoryBadge id={d.category} size={34} />
              <Txt style={{ flex: 1 }}>{d.note || 'No name yet'}</Txt>
              <Amount cents={d.amount} />
            </View>
          ))}
          <Rule />
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <Txt bold style={{ flex: 1 }}>Total</Txt>
            <Txt bold size={24}>{formatRs(total)}</Txt>
          </View>
        </Sheet>
      )}
      {text === '' && <Txt soft>Write it like you would say it to a friend. You can add many things at once, and “3 buns 80 each” or “yesterday” work too.</Txt>}
    </Page>
  );
}
