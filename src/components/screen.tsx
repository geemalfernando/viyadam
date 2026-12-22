import { useIsFocused } from 'expo-router';
import type { ReactNode } from 'react';
import { ActivityIndicator, Platform, Pressable, ScrollView, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { actions, useStore } from '@/data/store';
import { dayKey, monthOf, monthTitle, shiftMonth } from '@/lib/dates';
import { useOnDevice, useTheme, WIDE } from './theme';
import { Button, IconButton, Notice, Sheet, Title, Txt } from './ui';

export function useWide(): boolean {
  return useWindowDimensions().width >= WIDE;
}

/** The month shown on every tab. */
export function useMonth() {
  const today = dayKey(new Date());
  const current = monthOf(today);
  const month = useStore((s) => s.month) ?? current;
  return { month, today, isCurrent: month === current };
}

/** The frame all four tabs share: title, month arrows, and the loading and error states. */
export function TabScreen({ title, months, side, children }: { title: string; months?: boolean; side?: ReactNode; children: () => ReactNode }) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const wide = useWide();
  const status = useStore((s) => s.status);
  const onDevice = useOnDevice();
  // On the web, the other tabs stay behind this one. Hide them for screen readers and the Tab key
  // too. `visibility` keeps their scroll position, `display: none` would lose it.
  const behind = !useIsFocused() && Platform.OS === 'web';
  if (!onDevice) return null;
  return (
    <ScrollView
      keyboardShouldPersistTaps="handled"
      style={[{ flex: 1, backgroundColor: t.table }, behind && ({ visibility: 'hidden' } as object)]}
      // Room at the end, so the "Saved, Undo" message never covers the last button.
      contentContainerStyle={{ paddingTop: insets.top + (wide ? 16 : 0), paddingBottom: 110 }}>
      <View style={{ width: '100%', maxWidth: wide ? 1040 : 560, alignSelf: 'center', paddingHorizontal: 16, gap: 14 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', minHeight: 60 }}>
          <Title size={24} aria-level={1} style={{ flex: 1 }}>{title}</Title>
          {side}
        </View>
        {months && <MonthNav />}
        {status === 'loading' && <ActivityIndicator color={t.link} style={{ marginTop: 60 }} />}
        {status === 'failed' && (
          <>
            <Notice tone="bad">I could not open your saved expenses. Nothing was deleted. If you are in a private window, open the app in a normal one.</Notice>
            <Button label="Try again" onPress={() => void actions.load()} />
          </>
        )}
        {status === 'ready' && children()}
      </View>
    </ScrollView>
  );
}

function MonthNav() {
  const t = useTheme();
  const { month, isCurrent } = useMonth();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: t.paper, borderRadius: 14 }}>
      <IconButton icon="chevron-left" label="Month before" onPress={() => actions.showMonth(shiftMonth(month, -1))} />
      <Txt bold>{monthTitle(month)}</Txt>
      <IconButton icon="chevron-right" label="Month after" disabled={isCurrent} onPress={() => actions.showMonth(shiftMonth(month, 1))} />
    </View>
  );
}

/** Two columns on a computer, one on a phone. */
export function Columns2({ left, right }: { left: ReactNode; right: ReactNode }) {
  const wide = useWide();
  return (
    <View style={{ flexDirection: wide ? 'row' : 'column', gap: 14, alignItems: wide ? 'flex-start' : 'stretch' }}>
      <View style={{ flex: wide ? 1 : undefined, gap: 14 }}>{left}</View>
      <View style={{ flex: wide ? 1 : undefined, gap: 14 }}>{right}</View>
    </View>
  );
}

export function Card({ title, note, link, children }: { title: string; note?: string; link?: { label: string; onPress: () => void }; children: ReactNode }) {
  const t = useTheme();
  return (
    <Sheet style={{ gap: 12 }}>
      <View>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <Title style={{ flex: 1 }}>{title}</Title>
          {link && (
            <Pressable role="link" onPress={link.onPress} hitSlop={8} style={{ minHeight: 32, justifyContent: 'center', paddingLeft: 12 }}>
              <Txt bold size={15} color={t.link}>{link.label}</Txt>
            </Pressable>
          )}
        </View>
        {note && <Txt soft size={15}>{note}</Txt>}
      </View>
      {children}
    </Sheet>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return (
    <Sheet>
      <Txt soft style={{ textAlign: 'center', paddingVertical: 12 }}>{children}</Txt>
    </Sheet>
  );
}
