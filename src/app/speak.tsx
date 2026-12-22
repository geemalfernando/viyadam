import { router } from 'expo-router';
import { ExpoSpeechRecognitionModule, useSpeechRecognitionEvent } from 'expo-speech-recognition';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Platform, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Buddy } from '@/components/Buddy';
import { CategoryBadge } from '@/components/charts';
import { ON_YELLOW, PAGE_WIDTH, useOnDevice, useTheme, YELLOW } from '@/components/theme';
import { Amount, Button, Icon, IconButton, Title, Txt } from '@/components/ui';
import { useReduceMotion } from '@/components/useReduceMotion';
import { actions, categoryModel, useStore } from '@/data/store';
import type { VoiceLanguage } from '@/data/types';
import { dayKey } from '@/lib/dates';
import { goBack } from '@/lib/goBack';
import { formatRs } from '@/lib/money';
import { textToDrafts } from '@/ml/toDrafts';

const LANGUAGES: { id: VoiceLanguage; label: string; example: string }[] = [
  { id: 'en-IN', label: 'English', example: 'lunch 450 and bus 120' },
  { id: 'si-LK', label: 'සිංහල', example: 'තේ 80 සහ පොත් 1200' },
];

const PROBLEMS: Record<string, string> = {
  'not-allowed': 'The microphone is turned off for this app. Allow it in your phone or browser settings, or type instead.',
  'service-not-allowed': 'Voice typing is turned off on this phone. You can type instead.',
  'no-speech': 'I did not hear anything. Tap the mic and try again.',
  network: 'Voice needs internet on this phone. You can type instead.',
  'language-not-supported': 'This phone cannot listen in that language. Try the other one, or type.',
};

export default function Speak() {
  return useOnDevice() ? <Listener /> : null;
}

function Listener() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const language = useStore((s) => s.settings.voiceLanguage);
  const [text, setText] = useState('');
  const [listening, setListening] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const before = useRef('');

  const drafts = textToDrafts(text, dayKey(new Date()), 'voice', categoryModel());
  const total = drafts.reduce((s, d) => s + d.amount, 0);

  useSpeechRecognitionEvent('start', () => setListening(true));
  useSpeechRecognitionEvent('end', () => setListening(false));
  useSpeechRecognitionEvent('result', (event) => {
    const heard = event.results[0]?.transcript ?? '';
    // Speaking again adds to what is already there.
    if (heard) setText([before.current, heard].filter(Boolean).join(', '));
  });
  useSpeechRecognitionEvent('error', (event) => {
    setListening(false);
    if (event.error !== 'aborted') setProblem(PROBLEMS[event.error] ?? 'Voice stopped working. Try again, or type instead.');
  });

  async function listen(lang: VoiceLanguage) {
    setProblem(null);
    try {
      if (!ExpoSpeechRecognitionModule.isRecognitionAvailable()) {
        setProblem('Voice does not work in this browser. Type it, or use the mic on your keyboard.');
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

  const started = useRef(false);
  useEffect(() => {
    if (!started.current) {
      started.current = true;
      // A short wait, so the screen is there before the phone asks about the microphone.
      setTimeout(() => void listen(language), 250);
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

  function save() {
    actions.setDrafts(drafts);
    router.replace('/review');
  }

  const example = LANGUAGES.find((l) => l.id === language)!.example;
  const done = !listening && drafts.length > 0;
  const status = listening ? 'I’m listening…' : problem ? 'Oh no' : done ? 'Got it!' : text ? 'How much was it?' : 'Tap the mic and tell me';

  return (
    <View style={{ flex: 1, backgroundColor: t.book, paddingTop: insets.top }}>
      <StatusBar style="light" />
      <View style={{ flex: 1, width: '100%', maxWidth: PAGE_WIDTH, alignSelf: 'center' }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 8, paddingRight: 16 }}>
          <IconButton icon="close" label="Close" color={t.onBook} onPress={goBack} />
          <View role="radiogroup" accessibilityLabel="Voice language" style={{ flexDirection: 'row', backgroundColor: t.bookLine, borderRadius: 24, padding: 3 }}>
            {LANGUAGES.map((l) => {
              const on = l.id === language;
              return (
                <Pressable
                  key={l.id}
                  role="radio"
                  aria-checked={on}
                  disabled={listening}
                  onPress={() => void actions.saveSettings({ voiceLanguage: l.id }).catch(() => setProblem('The language was not saved. Try again.'))}
                  style={{ minHeight: 44, paddingHorizontal: 16, justifyContent: 'center', borderRadius: 22, backgroundColor: on ? t.onBook : 'transparent' }}>
                  <Txt size={16} bold={on} color={on ? '#141B4D' : t.onBook}>{l.label}</Txt>
                </Pressable>
              );
            })}
          </View>
        </View>

        <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', padding: 20, gap: 16 }}>
          <View style={{ alignItems: 'center', gap: 8 }}>
            <Buddy mood={problem ? 'worried' : done ? 'happy' : 'hello'} size={drafts.length > 2 ? 96 : 136} />
            <Txt accessibilityLiveRegion="polite" color={t.onBookSoft}>{status}</Txt>
            {problem ? (
              <Txt size={18} color={t.onBook} style={{ textAlign: 'center', maxWidth: 360 }}>{problem}</Txt>
            ) : text ? (
                <Title size={text.length > 60 ? 24 : 32} color={t.onBook} role="none" style={{ textAlign: 'center' }}>{`“${text}”`}</Title>
              ) : (
                <Txt size={19} color={t.onBook} style={{ textAlign: 'center' }}>Try saying “{example}”</Txt>
              )}
          </View>

          {drafts.length > 0 && (
            <View style={{ backgroundColor: t.paper, borderRadius: 24, paddingHorizontal: 18, paddingVertical: 8 }}>
              {drafts.map((d, i) => (
                <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56 }}>
                  <CategoryBadge id={d.category} size={38} />
                  <Txt numberOfLines={1} style={{ flex: 1 }}>{d.note || 'No name yet'}</Txt>
                  <Amount cents={d.amount} />
                </View>
              ))}
            </View>
          )}
        </ScrollView>

        <View style={{ alignItems: 'center', gap: 14, paddingHorizontal: 20, paddingBottom: 24 + insets.bottom }}>
          <Mic listening={listening} small={done} onPress={() => (listening ? ExpoSpeechRecognitionModule.stop() : void listen(language))} />
          <Txt color={t.onBookSoft}>{listening ? 'Tap when you are done' : done ? 'Tap to add more' : 'Tap to talk'}</Txt>
          {done && <Button kind="yellow" icon="check" label={`Check and save ${formatRs(total)}`} onPress={save} style={{ alignSelf: 'stretch' }} />}
          {!listening && (
            <Button
              kind="outline"
              icon="keyboard-outline"
              label={text ? 'Fix it by typing' : 'Type it instead'}
              onPress={() => router.replace({ pathname: '/add', params: text ? { text } : {} })}
              style={{ alignSelf: 'stretch' }}
            />
          )}
        </View>
      </View>
    </View>
  );
}

/** The big mic. Rings move out from it while we listen. */
function Mic({ listening, small, onPress }: { listening: boolean; small: boolean; onPress: () => void }) {
  const reduce = useReduceMotion();
  const size = small ? 72 : 104;
  return (
    <View style={{ width: size, height: size }}>
      {listening && !reduce && [0, 700].map((delay) => <Ring key={delay} delay={delay} size={size} />)}
      <Pressable
        role="button"
        accessibilityLabel={listening ? 'Stop listening' : small ? 'Add more by voice' : 'Start talking'}
        onPress={onPress}
        style={({ pressed }) => ({
          width: size, height: size, borderRadius: size / 2, alignItems: 'center', justifyContent: 'center',
          backgroundColor: listening ? '#FFFFFF' : YELLOW, transform: [{ scale: pressed ? 0.94 : 1 }],
        })}>
        <Icon name={listening ? 'stop' : 'microphone'} size={size * 0.48} color={listening ? '#2233A6' : ON_YELLOW} />
      </Pressable>
    </View>
  );
}

function Ring({ delay, size }: { delay: number; size: number }) {
  const [at] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const loop = Animated.loop(Animated.timing(at, { toValue: 1, duration: 1400, easing: Easing.out(Easing.quad), useNativeDriver: Platform.OS !== 'web' }));
    const timer = setTimeout(() => loop.start(), delay);
    return () => {
      clearTimeout(timer);
      loop.stop();
    };
  }, [at, delay]);
  return (
    <Animated.View
      aria-hidden
      pointerEvents="none"
      style={{
        position: 'absolute', width: size, height: size, borderRadius: size / 2, backgroundColor: YELLOW,
        opacity: at.interpolate({ inputRange: [0, 0.05, 1], outputRange: [0, 0.45, 0] }),
        transform: [{ scale: at.interpolate({ inputRange: [0, 1], outputRange: [1, 1.9] }) }],
      }}
    />
  );
}
