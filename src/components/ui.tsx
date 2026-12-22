import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useState, type ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View, type StyleProp, type TextProps, type ViewStyle } from 'react-native';

import { MONO, MONO_BOLD, useTheme } from './theme';

export type IconName = keyof typeof MaterialCommunityIcons.glyphMap;

export function Icon({ name, size = 22, color }: { name: string; size?: number; color?: string }) {
  const t = useTheme();
  return <MaterialCommunityIcons aria-hidden importantForAccessibility="no" name={name as IconName} size={size} color={color ?? t.ink} />;
}

type TxtProps = TextProps & { size?: number; soft?: boolean; bold?: boolean; mono?: boolean; color?: string };

export function Txt({ size = 16, soft, bold, mono, color, style, ...rest }: TxtProps) {
  const t = useTheme();
  return (
    <Text
      {...rest}
      style={[
        { fontSize: size, lineHeight: Math.round(size * 1.4), color: color ?? (soft ? t.soft : t.ink) },
        mono ? { fontFamily: bold ? MONO_BOLD : MONO } : bold && { fontWeight: '700' },
        style,
      ]}
    />
  );
}

export function Button({ label, icon, onPress, kind = 'main', disabled, busy, style }: {
  label: string; icon?: IconName; onPress: () => void; kind?: 'main' | 'quiet' | 'danger'; disabled?: boolean; busy?: boolean; style?: StyleProp<ViewStyle>;
}) {
  const t = useTheme();
  const color = kind === 'main' ? t.onCarbon : kind === 'danger' ? t.bad : t.carbon;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!(disabled || busy), busy: !!busy }}
      disabled={disabled || busy}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: kind === 'main' ? t.carbon : t.paper, borderColor: kind === 'main' ? t.carbon : t.line, opacity: disabled ? 0.45 : pressed ? 0.8 : 1 },
        style,
      ]}>
      {busy ? <ActivityIndicator color={color} /> : icon ? <Icon name={icon} color={color} /> : null}
      <Txt bold color={color}>{label}</Txt>
    </Pressable>
  );
}

export function IconButton({ icon, label, onPress, disabled }: { icon: IconName; label: string; onPress: () => void; disabled?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.iconButton, { opacity: disabled ? 0.3 : pressed ? 0.6 : 1 }]}>
      <Icon name={icon} size={26} />
    </Pressable>
  );
}

/** A piece of bill paper with a torn bottom edge. */
export function Paper({ children, torn, style }: { children: ReactNode; torn?: boolean; style?: StyleProp<ViewStyle> }) {
  const t = useTheme();
  const [width, setWidth] = useState(0);
  const tooth = 14;
  const count = Math.ceil(width / tooth);
  return (
    <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      <View style={[styles.paper, { backgroundColor: t.paper, borderBottomLeftRadius: torn ? 0 : 6, borderBottomRightRadius: torn ? 0 : 6 }, style]}>{children}</View>
      {torn && (
        <View style={styles.teeth} aria-hidden importantForAccessibility="no-hide-descendants">
          {Array.from({ length: count }, (_, i) => (
            <View key={i} style={{ width: width / count, alignItems: 'center' }}>
              <View style={{ width: width / count / Math.SQRT2, height: width / count / Math.SQRT2, marginTop: -(width / count) / 2 / Math.SQRT2, backgroundColor: t.paper, transform: [{ rotate: '45deg' }] }} />
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

export function Rule() {
  const t = useTheme();
  return <View style={{ borderTopWidth: 1.5, borderStyle: 'dashed', borderColor: t.line, marginVertical: 16 }} />;
}

export function Notice({ children, tone = 'info' }: { children: ReactNode; tone?: 'info' | 'bad' }) {
  const t = useTheme();
  return (
    <View accessibilityLiveRegion="polite" style={[styles.notice, { backgroundColor: t.wash }]}>
      <Icon name="alert-circle-outline" size={20} color={tone === 'bad' ? t.bad : t.carbon} />
      <Txt size={15} style={{ flex: 1 }}>{children}</Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  button: { minHeight: 52, borderRadius: 10, borderWidth: 1.5, paddingHorizontal: 18, flexDirection: 'row', gap: 10, alignItems: 'center', justifyContent: 'center' },
  iconButton: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  paper: { padding: 20, borderRadius: 6 },
  teeth: { flexDirection: 'row', height: 8, overflow: 'hidden' },
  notice: { flexDirection: 'row', gap: 10, padding: 14, borderRadius: 8, alignItems: 'flex-start' },
});
