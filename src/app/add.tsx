import { router, useLocalSearchParams } from 'expo-router';
import { ExpoSpeechRecognitionModule, useSpeechRecognitionEvent } from 'expo-speech-recognition';
import { useEffect, useRef, useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';

import { Page } from '@/components/Page';
import { useTheme } from '@/components/theme';
import { Button, Icon, Notice, Paper, Rule, Txt } from '@/components/ui';
import { actions, categoryModel, useStore } from '@/data/store';
import type { VoiceLanguage } from '@/data/types';
import { category } from '@/lib/categories';
import { dayKey } from '@/lib/dates';
import { goBack } from '@/lib/goBack';
import { formatAmount, formatRs } from '@/lib/money';
import { textToDrafts } from '@/ml/toDrafts';

const LANGUAGES: { id: VoiceLanguage; label: string }[] = [
  { id: 'en-IN', label: 'English' },
  { id: 'si-LK', label: 'සිංහල' },
];

const PROBLEMS: Record<string, string> = {
  'not-allowed': 'The microphone is blocked. Allow it in your phone settings, or type instead.',
  'service-not-allowed': 'Voice typing is turned off on this phone. You can type instead.',
  'no-speech': 'We did not hear anything. Tap the mic and try again.',
  network: 'Voice needs internet on this phone. You can type instead.',
  'language-not-supported': 'This phone cannot listen in that language. Try the other one, or type.',
};

/** Speaking and typing share one box, so a word heard wrong can be fixed by hand. */
export default function Add() {
  const t = useTheme();
  const { voice } = useLocalSearchParams<{ voice?: string }>();
  const language = useStore((s) => s.settings.voiceLanguage);
  const [text, setText] = useState('');
  const [listening, setListening] = useState(false);
  const [spoken, setSpoken] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const before = useRef('');

  const drafts = textToDrafts(text, dayKey(new Date()), spoken ? 'voice' : 'typed', categoryModel());
  const total = drafts.reduce((s, d) => s + d.amount, 0);

  useSpeechRecognitionEvent('start', () => setListening(true));
  useSpeechRecognitionEvent('end', () => setListening(false));
  useSpeechRecognitionEvent('result', (event) => {
    const heard = event.results[0]?.transcript ?? '';
    if (!heard) return;
    setSpoken(true);
    setText([before.current, heard].filter(Boolean).join(', '));
  });
  useSpeechRecognitionEvent('error', (event) => {
    setListening(false);
    if (event.error !== 'aborted') setProblem(PROBLEMS[event.error] ?? 'Voice stopped working. Try again, or type instead.');
  });

  async function listen(lang: VoiceLanguage) {
    setProblem(null);
    try {
      if (!ExpoSpeechRecognitionModule.isRecognitionAvailable()) {
        setProblem('Voice is not available here. Type it, or use the mic on your keyboard.');
        return;
      }
      const permission = await ExpoSpeechRecognitionModule.requestPermissionsAsync();
      if (!permission.granted) {
        setProblem(PROBLEMS['not-allowed']);
        return;
      }
      before.current = text.trim().replace(/[,;.]+$/, '');
      ExpoSpeechRecognitionModule.start({ lang, interimResults: true, continuous: false, maxAlternatives: 1 });
    } catch {
      setListening(false);
      setProblem('Voice did not start. Try again, or type instead.');
    }
  }

  const autoStarted = useRef(false);
  useEffect(() => {
    if (voice === '1' && !autoStarted.current) {
      autoStarted.current = true;
      void listen(language);
    }
    return () => {
      try {
        ExpoSpeechRecognitionModule.abort();
      } catch {
        // Nothing was listening.
      }
    };
    // Only when the screen opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function next() {
    actions.setDrafts(drafts);
    router.replace('/review');
  }

  return (
    <Page
      title="Say it or type it"
      onClose={goBack}
      footer={<Button label={drafts.length ? `Check and save ${formatRs(total)}` : 'Check and save'} disabled={drafts.length === 0 || listening} onPress={next} />}>
      <TextInput
        accessibilityLabel="What you spent"
        value={text}
        onChangeText={(v) => {
          setText(v);
          if (!v) setSpoken(false);
        }}
        editable={!listening}
        autoFocus={voice !== '1'}
        multiline
        maxLength={1000}
        placeholder="lunch 450, bus 120 and tea 80"
        placeholderTextColor={t.soft}
        style={{ minHeight: 110, fontSize: 20, lineHeight: 28, padding: 16, borderRadius: 8, borderWidth: 1.5, borderColor: listening ? t.carbon : t.line, backgroundColor: t.paper, color: t.ink, textAlignVertical: 'top' }}
      />

      <View style={{ flexDirection: 'row', gap: 10, flexWrap: 'wrap' }}>
        <Button
          style={{ flexGrow: 1 }}
          kind={listening ? 'danger' : 'quiet'}
          icon={listening ? 'stop' : 'microphone'}
          label={listening ? 'Listening, tap to stop' : 'Speak'}
          onPress={() => (listening ? ExpoSpeechRecognitionModule.stop() : void listen(language))}
        />
        <View role="radiogroup" accessibilityLabel="Voice language" style={{ flexDirection: 'row', borderWidth: 1.5, borderColor: t.line, borderRadius: 10, overflow: 'hidden' }}>
          {LANGUAGES.map((l) => (
            <Pressable
              key={l.id}
              role="radio"
              aria-checked={l.id === language}
              disabled={listening}
              onPress={() => void actions.saveSettings({ voiceLanguage: l.id }).catch(() => setProblem('Could not save the language.'))}
              style={{ minHeight: 49, paddingHorizontal: 14, justifyContent: 'center', backgroundColor: l.id === language ? t.ink : t.paper }}>
              <Txt size={15} color={l.id === language ? t.paper : t.ink}>{l.label}</Txt>
            </Pressable>
          ))}
        </View>
      </View>

      {problem && <Notice tone="bad">{problem}</Notice>}
      {text.trim() !== '' && drafts.length === 0 && !listening && <Notice>Add a price too, like “tea 80”.</Notice>}

      {drafts.length > 0 && (
        <Paper torn>
          {drafts.map((d, i) => (
            <View key={i} style={{ flexDirection: 'row', gap: 10, alignItems: 'center', minHeight: 34 }}>
              <Icon name={category(d.category).icon} size={19} color={t.soft} />
              <Txt style={{ flex: 1 }}>{d.note || 'No name yet'}</Txt>
              <Txt mono>{formatAmount(d.amount)}</Txt>
            </View>
          ))}
          <Rule />
          <View style={{ flexDirection: 'row' }}>
            <Txt bold style={{ flex: 1 }}>Total</Txt>
            <Txt mono bold>{formatAmount(total)}</Txt>
          </View>
        </Paper>
      )}
      {text === '' && <Txt soft>You can add many things at once. “3 buns 80 each” and “yesterday” work too.</Txt>}
    </Page>
  );
}
