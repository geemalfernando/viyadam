import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useState, type ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View, type StyleProp, type TextProps, type ViewStyle } from 'react-native';

import { formatAmount } from '@/lib/money';
import { FONT, FONT_BOLD, ON_YELLOW, ROUND, ROUND_SMALL, useTheme, YELLOW } from './theme';

export type IconName = keyof typeof MaterialCommunityIcons.glyphMap;

export function Icon({ name, size = 22, color }: { name: string; size?: number; color?: string }) {
  const t = useTheme();
  return <MaterialCommunityIcons aria-hidden importantForAccessibility="no" name={name as IconName} size={size} color={color ?? t.ink} />;
}

type TxtProps = TextProps & { size?: number; soft?: boolean; bold?: boolean; color?: string };

export function Txt({ size = 16, soft, bold, color, style, ...rest }: TxtProps) {
  const t = useTheme();
  return (
    <Text
      {...rest}
      style={[{ fontFamily: bold ? FONT_BOLD : FONT, fontSize: size, lineHeight: Math.round(size * 1.4), color: color ?? (soft ? t.soft : t.ink) }, style]}
    />
  );
}

/** A price in a list. Not stencil, because small stencil commas look like dots. */
export function Amount({ cents, ...rest }: TxtProps & { cents: number }) {
  return <Txt bold {...rest}>{formatAmount(cents)}</Txt>;
}

/** Titles and big totals. */
export function Title({ size = 19, ...rest }: TxtProps) {
  return <Txt bold role="heading" aria-level={2} size={size} {...rest} style={[{ lineHeight: Math.round(size * 1.22) }, rest.style]} />;
}

type Kind = 'main' | 'quiet' | 'danger' | 'yellow' | 'outline';

/** `yellow` and `outline` are for the blue parts of the app. The others are for paper. */
export function Button({ label, icon, onPress, kind = 'main', disabled, busy, style }: {
  label: string; icon?: IconName; onPress: () => void; kind?: Kind; disabled?: boolean; busy?: boolean; style?: StyleProp<ViewStyle>;
}) {
  const t = useTheme();
  const look = {
    main: { back: t.book, text: t.onBook, edge: t.book },
    quiet: { back: 'transparent', text: t.link, edge: t.line },
    danger: { back: 'transparent', text: t.bad, edge: t.line },
    yellow: { back: YELLOW, text: ON_YELLOW, edge: YELLOW },
    outline: { back: 'transparent', text: t.onBook, edge: t.onBookSoft },
  }[kind];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!(disabled || busy), busy: !!busy }}
      disabled={disabled || busy}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: look.back, borderColor: look.edge, opacity: disabled ? 0.45 : 1, transform: [{ scale: pressed ? 0.97 : 1 }] },
        style,
      ]}>
      {busy ? <ActivityIndicator color={look.text} /> : icon ? <Icon name={icon} color={look.text} /> : null}
      <Txt bold numberOfLines={1} color={look.text}>{label}</Txt>
    </Pressable>
  );
}

export function IconButton({ icon, label, onPress, disabled, color }: { icon: IconName; label: string; onPress: () => void; disabled?: boolean; color?: string }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.iconButton, { opacity: disabled ? 0.35 : pressed ? 0.6 : 1 }]}>
      <Icon name={icon} size={26} color={color} />
    </Pressable>
  );
}

/** A card. `torn` makes it a bill, with a soft wavy bottom edge. */
export function Sheet({ children, torn, style }: { children: ReactNode; torn?: boolean; style?: StyleProp<ViewStyle> }) {
  const t = useTheme();
  const [width, setWidth] = useState(0);
  const count = Math.max(1, Math.round(width / 18));
  return (
    <View onLayout={torn ? (e) => setWidth(e.nativeEvent.layout.width) : undefined}>
      <View style={[styles.sheet, { backgroundColor: t.paper }, torn && { borderBottomLeftRadius: 0, borderBottomRightRadius: 0 }, style]}>{children}</View>
      {torn && width > 0 && (
        <View style={{ flexDirection: 'row' }} aria-hidden importantForAccessibility="no-hide-descendants">
          {Array.from({ length: count }, (_, i) => (
            <View key={i} style={{ flex: 1, height: 9, borderBottomLeftRadius: 9, borderBottomRightRadius: 9, backgroundColor: t.paper }} />
          ))}
        </View>
      )}
    </View>
  );
}

export function Rule({ color }: { color?: string }) {
  const t = useTheme();
  return <View style={{ borderTopWidth: 1.5, borderStyle: 'dashed', borderColor: color ?? t.line, marginVertical: 14 }} />;
}

export function Notice({ children, tone = 'info' }: { children: ReactNode; tone?: 'info' | 'bad' }) {
  const t = useTheme();
  return (
    <View accessibilityLiveRegion="polite" style={[styles.notice, { backgroundColor: t.wash }]}>
      <Icon name="alert-circle-outline" size={22} color={tone === 'bad' ? t.bad : t.link} />
      <Txt size={16} style={{ flex: 1 }}>{children}</Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  button: { minHeight: 54, borderRadius: ROUND_SMALL, borderWidth: 1.5, paddingHorizontal: 18, flexDirection: 'row', gap: 10, alignItems: 'center', justifyContent: 'center' },
  iconButton: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  sheet: { padding: 18, borderRadius: ROUND },
  notice: { flexDirection: 'row', gap: 10, padding: 14, borderRadius: ROUND_SMALL, alignItems: 'flex-start' },
});
