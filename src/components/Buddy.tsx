import { useEffect, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Platform, View } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

import { useTheme } from './theme';

export type Mood = 'happy' | 'hello' | 'worried' | 'oops';

const INK = '#141B4D';

/** A little bill with a face. It shows how the month is going before you read any number. */
export function Buddy({ mood, size = 96, hop }: { mood: Mood; size?: number; hop?: number }) {
  const [lift] = useState(() => new Animated.Value(0));

  // One small hop when something was saved.
  useEffect(() => {
    if (!hop) return;
    let stop = false;
    void AccessibilityInfo.isReduceMotionEnabled().then((reduce) => {
      if (reduce || stop) return;
      const step = (toValue: number, duration: number) =>
        Animated.timing(lift, { toValue, duration, easing: Easing.out(Easing.quad), useNativeDriver: Platform.OS !== 'web' });
      Animated.sequence([step(-14, 160), step(0, 180), step(-6, 120), step(0, 140)]).start();
    });
    return () => {
      stop = true;
    };
  }, [hop, lift]);

  return (
    <Animated.View aria-hidden importantForAccessibility="no-hide-descendants" style={{ transform: [{ translateY: lift }] }}>
      <Svg width={size} height={size} viewBox="0 0 100 100">
        {/* the pink copy behind */}
        <Path d="M32 16 h46 a7 7 0 0 1 7 7 v62 q-4.5 7 -9 0 q-4.5 7 -9 0 q-4.5 7 -9 0 q-4.5 7 -9 0 q-4.5 7 -9 0 q-4.5 7 -9 0 z" fill="#F9CBD8" transform="rotate(7 58 50)" />
        {/* arms */}
        <Path d={mood === 'hello' ? 'M20 56 Q7 48 9 32' : mood === 'oops' ? 'M20 56 Q8 52 14 42' : 'M20 56 Q8 62 11 72'} stroke="#FFFFFF" strokeWidth={5} strokeLinecap="round" fill="none" />
        <Path d={mood === 'happy' ? 'M74 56 Q88 48 87 34' : mood === 'oops' ? 'M74 56 Q86 52 80 42' : 'M74 56 Q86 62 83 72'} stroke="#FFFFFF" strokeWidth={5} strokeLinecap="round" fill="none" />
        {/* the white copy */}
        <Path d="M27 12 h40 a8 8 0 0 1 8 8 v64 q-4.67 7 -9.33 0 q-4.67 7 -9.33 0 q-4.67 7 -9.34 0 q-4.67 7 -9.33 0 q-4.67 7 -9.33 0 q-4.67 7 -9.34 0 v-64 a8 8 0 0 1 8 -8 z" fill="#FFFFFF" />
        <Rect x={28} y={66} width={24} height={4} rx={2} fill="#CDD4FF" />
        <Rect x={57} y={66} width={10} height={4} rx={2} fill="#CDD4FF" />
        <Rect x={28} y={75} width={16} height={4} rx={2} fill="#CDD4FF" />
        <Rect x={57} y={75} width={10} height={4} rx={2} fill="#CDD4FF" />
        {/* face */}
        {mood === 'happy' ? (
          <>
            <Path d="M31 37 q4.5 -7 9 0" stroke={INK} strokeWidth={3.4} strokeLinecap="round" fill="none" />
            <Path d="M54 37 q4.5 -7 9 0" stroke={INK} strokeWidth={3.4} strokeLinecap="round" fill="none" />
          </>
        ) : (
          <>
            <Circle cx={35.5} cy={36} r={4} fill={INK} />
            <Circle cx={58.5} cy={36} r={4} fill={INK} />
            <Circle cx={37} cy={34.6} r={1.3} fill="#FFFFFF" />
            <Circle cx={60} cy={34.6} r={1.3} fill="#FFFFFF" />
          </>
        )}
        {(mood === 'worried' || mood === 'oops') && (
          <>
            <Path d="M30 28 l8 -3" stroke={INK} strokeWidth={2.6} strokeLinecap="round" />
            <Path d="M64 28 l-8 -3" stroke={INK} strokeWidth={2.6} strokeLinecap="round" />
          </>
        )}
        <Circle cx={29} cy={46} r={4} fill="#F9CBD8" />
        <Circle cx={65} cy={46} r={4} fill="#F9CBD8" />
        {mood === 'worried' ? (
          <Path d="M42 51 q5 -3 10 0" stroke={INK} strokeWidth={3} strokeLinecap="round" fill="none" />
        ) : mood === 'oops' ? (
          <Circle cx={47} cy={51} r={3.6} fill={INK} />
        ) : (
          <Path d="M39 46 q8 11 16 0 z" fill={INK} stroke={INK} strokeWidth={2.4} strokeLinejoin="round" />
        )}
      </Svg>
    </Animated.View>
  );
}

/** The buddy is white, so on light pages it needs its own blue corner. */
export function BuddyBadge({ mood, hop }: { mood: Mood; hop?: number }) {
  const t = useTheme();
  return (
    <View style={{ width: 76, height: 76, borderRadius: 20, backgroundColor: t.book, alignItems: 'center', justifyContent: 'center' }}>
      <Buddy mood={mood} size={64} hop={hop} />
    </View>
  );
}
