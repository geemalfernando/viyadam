import { router, usePathname, type Href } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useStore } from '@/data/store';
import { AddButton, AddSheet } from './AddSheet';
import { Flash } from './Flash';
import { useWide } from './screen';
import { LOGO, useTheme } from './theme';
import { Button, Icon, Txt, type IconName } from './ui';

type Tab = { href: Href & string; label: string; icon: IconName; active: IconName };

const TABS: Tab[] = [
  { href: '/month', label: 'Home', icon: 'home-outline', active: 'home' },
  { href: '/expenses', label: 'Expenses', icon: 'format-list-bulleted', active: 'format-list-bulleted' },
  { href: '/stats', label: 'Stats', icon: 'chart-donut', active: 'chart-donut' },
  { href: '/budget', label: 'Budget', icon: 'wallet-outline', active: 'wallet' },
];

/** At the bottom on phones. On a computer it moves to the left side. */
export function TabBar() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const wide = useWide();
  const path = usePathname();
  const ready = useStore((s) => s.status === 'ready');
  const [adding, setAdding] = useState(false);
  const sheet = <AddSheet open={adding} onClose={() => setAdding(false)} />;

  const item = (tab: Tab) => {
    const on = path === tab.href;
    const color = on ? t.link : t.soft;
    return (
      <Pressable
        key={tab.href}
        role="tab"
        aria-selected={on}
        accessibilityLabel={tab.label}
        onPress={() => router.navigate(tab.href)}
        style={({ pressed }) =>
          wide
            ? { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48, paddingHorizontal: 14, borderRadius: 12, backgroundColor: on ? t.wash : 'transparent', opacity: pressed ? 0.6 : 1 }
            : { flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 60, gap: 1, opacity: pressed ? 0.6 : 1 }
        }>
        <Icon name={on ? tab.active : tab.icon} size={25} color={color} />
        <Txt size={wide ? 16 : 13} bold={on} color={color}>{tab.label}</Txt>
      </Pressable>
    );
  };

  if (wide) {
    return (
      <View style={{ width: 232, backgroundColor: t.paper, borderRightWidth: 1, borderColor: t.line, padding: 16, gap: 6 }}>
        <Txt size={30} color={t.link} style={{ fontFamily: LOGO, paddingHorizontal: 14, marginBottom: 12 }}>Viyadam</Txt>
        <View role="tablist" style={{ gap: 4 }}>{TABS.map(item)}</View>
        <Button icon="plus" label="Add an expense" disabled={!ready} onPress={() => setAdding(true)} style={{ marginTop: 14 }} />
        <View style={{ position: 'absolute', left: 232, bottom: 16, width: 420 }} pointerEvents="box-none"><Flash /></View>
        {sheet}
      </View>
    );
  }
  return (
    <View style={{ backgroundColor: t.paper, borderTopWidth: 1, borderColor: t.line, paddingBottom: insets.bottom }}>
      <View style={{ position: 'absolute', left: 0, right: 0, bottom: '100%', paddingBottom: 22 }} pointerEvents="box-none"><Flash /></View>
      <View role="tablist" style={{ flexDirection: 'row', width: '100%', maxWidth: 560, alignSelf: 'center' }}>
        {TABS.slice(0, 2).map(item)}
        <View style={{ width: 80, alignItems: 'center' }}>
          <View style={{ marginTop: -22 }}><AddButton disabled={!ready} onPress={() => setAdding(true)} /></View>
        </View>
        {TABS.slice(2).map(item)}
      </View>
      {sheet}
    </View>
  );
}
