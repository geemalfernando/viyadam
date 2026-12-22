import { useState } from 'react';
import { Pressable, StyleSheet, View, type GestureResponderEvent } from 'react-native';
import Svg, { Circle, Line, Path } from 'react-native-svg';

import { category } from '@/lib/categories';
import { niceTop, shareOf100, type RunningPoint } from '@/lib/chartData';
import { dayKey, dayTitle, type DayKey } from '@/lib/dates';
import type { CategoryShare } from '@/lib/evaluateMonth';
import { formatRs, type Cents } from '@/lib/money';
import { useDark, useTheme } from './theme';
import { Icon, Txt } from './ui';

const whole = { decimals: 'never' } as const;

export function useCategoryColor(): (id: string) => string {
  const dark = useDark();
  return (id) => category(id).color[dark ? 1 : 0];
}

/** The category picture on its own colour, like a sticker. */
export function CategoryBadge({ id, size = 40 }: { id: string; size?: number }) {
  const color = useCategoryColor()(id);
  // White is hard to see on the light colours.
  const lightBack = ['food', 'education', 'fun', 'shopping'].includes(category(id).id);
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2.8, backgroundColor: color, alignItems: 'center', justifyContent: 'center' }}>
      <Icon name={category(id).icon} size={size * 0.52} color={lightBack ? '#141B4D' : '#FFFFFF'} />
    </View>
  );
}

/** Short money for chart edges: 45,000 -> "45K". */
export function shortRs(cents: Cents): string {
  const rs = cents / 100;
  if (rs >= 1_000_000) return `${+(rs / 1_000_000).toFixed(1)}M`;
  if (rs >= 10_000) return `${+(rs / 1000).toFixed(1)}K`;
  return Math.round(rs).toLocaleString('en-US');
}

/* ---------- One bar for each day ---------- */

const BAR_HEIGHT = 96;

export function DayBars({ days, spent, coming, chosen, onChoose }: {
  days: DayKey[]; spent: Map<DayKey, Cents>; coming: Map<DayKey, Cents>; chosen: DayKey; onChoose: (day: DayKey) => void;
}) {
  const t = useTheme();
  const today = dayKey(new Date());
  // Rent day would make every other bar tiny. Very tall days are cut, and a gap in the bar shows it.
  const sizes = [...spent.values()].sort((a, b) => a - b);
  const typical = sizes[Math.floor((sizes.length - 1) * 0.8)] ?? 0;
  const everyday = [...coming.values()].sort((a, b) => a - b);
  const top = Math.max(Math.min(sizes[sizes.length - 1] ?? 0, typical * 2), everyday[Math.floor(everyday.length / 2)] ?? 0, 1);

  return (
    // Screen readers skip the bars, because the lists below say the same thing in words.
    <View aria-hidden importantForAccessibility="no-hide-descendants">
      <View style={styles.bars}>
        {days.map((day) => {
          const real = spent.get(day) ?? 0;
          const amount = real || (coming.get(day) ?? 0);
          const predicted = !real && amount > 0;
          const cut = amount > top;
          const height = amount ? Math.max(5, (Math.min(amount, top) / top) * BAR_HEIGHT) : 3;
          const on = day === chosen;
          const fill = !amount ? t.line : predicted ? t.pinkLine : t.link;
          const look = { backgroundColor: fill, borderRadius: 3, opacity: on || !amount ? 1 : predicted ? 0.5 : 0.45 };
          return (
            <Pressable key={day} testID={`day-${day}`} tabIndex={-1} disabled={day > today} onPress={() => onChoose(day)} style={styles.bar}>
              {cut && <View style={[look, { height: 6, marginBottom: 3 }]} />}
              <View style={[look, { height: cut ? height - 9 : height }]} />
            </Pressable>
          );
        })}
      </View>
      <View style={styles.numbers}>
        {days.map((day, i) => {
          const n = i + 1;
          const on = day === chosen;
          const close = Math.abs(Number(chosen.slice(8)) - n) === 1;
          return (
            <View key={day} style={styles.number}>
              {(on || ((n === 1 || n % 5 === 0) && !close)) && (
                <Txt size={13} bold={on} soft={!on} style={{ width: 28, textAlign: 'center' }}>{n}</Txt>
              )}
            </View>
          );
        })}
      </View>
    </View>
  );
}

/* ---------- Where the money went ---------- */

const RING = 208;
const THICK = 30;

/** A ring with one piece for each category. The list under it has the names and numbers. */
export function Donut({ shares, total }: { shares: CategoryShare[]; total: Cents }) {
  const t = useTheme();
  const color = useCategoryColor();
  const radius = (RING - THICK) / 2;
  const around = 2 * Math.PI * radius;
  const gap = shares.length > 1 ? 3 : 0;
  // Always the same order, so colours that sit next to each other are easy to tell apart.
  const parts = shareOf100(shares).map((p) => shares.find((s) => s.id === p.id)!);
  const starts = parts.map((_, i) => parts.slice(0, i).reduce((s, p) => s + p.share, 0));
  const label = [...shares].map((s) => `${category(s.id).label} ${Math.round(s.share * 100)}%`).join(', ');
  return (
    <View accessible role="img" accessibilityLabel={`Your spending by category: ${label}`} style={{ width: RING, height: RING, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={RING} height={RING} style={StyleSheet.absoluteFill}>
        {parts.map((p, i) => (
          <Circle
            key={p.id}
            cx={RING / 2}
            cy={RING / 2}
            r={radius}
            fill="none"
            stroke={color(p.id)}
            strokeWidth={THICK}
            strokeDasharray={[Math.max(1.5, p.share * around - gap), around]}
            strokeDashoffset={-starts[i] * around}
            transform={`rotate(-90 ${RING / 2} ${RING / 2})`}
          />
        ))}
      </Svg>
      <Txt soft size={14}>Total</Txt>
      <Txt bold size={22} color={t.ink}>{formatRs(total, whole)}</Txt>
    </View>
  );
}

/* ---------- Will it last? ---------- */

const PLOT = 170;
const LEFT = 38;
const RIGHT = 8;
const TOP = 10;

export function RunningChart({ points, budget }: { points: RunningPoint[]; budget: Cents | null }) {
  const t = useTheme();
  const [width, setWidth] = useState(0);
  const [at, setAt] = useState<number | null>(null);
  const today = dayKey(new Date());

  const top = niceTop(Math.max(budget ?? 0, ...points.map((p) => p.high ?? p.total)));
  const inner = Math.max(1, width - LEFT - RIGHT);
  const x = (i: number) => LEFT + (points.length > 1 ? (i / (points.length - 1)) * inner : 0);
  const y = (v: Cents) => TOP + (1 - v / top) * PLOT;
  const line = (list: [number, Cents][]) => list.map(([i, v], n) => `${n ? 'L' : 'M'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join(' ');

  const real = points.flatMap((p, i): [number, Cents][] => (p.predicted ? [] : [[i, p.total]]));
  const last = real[real.length - 1];
  const guess = points.flatMap((p, i): [number, Cents][] => (p.predicted ? [[i, p.total]] : []));
  const high = points.flatMap((p, i): [number, Cents][] => (p.predicted ? [[i, p.high!]] : []));
  const low = points.flatMap((p, i): [number, Cents][] => (p.predicted ? [[i, p.low!]] : [])).reverse();
  const end = points[points.length - 1];

  const find = (px: number) => setAt(Math.max(0, Math.min(points.length - 1, Math.round(((px - LEFT) / inner) * (points.length - 1)))));
  const touch = (e: GestureResponderEvent) => find(e.nativeEvent.locationX);
  const shown = points[at ?? -1];

  const summary = `${formatRs(last?.[1] ?? 0, whole)} spent so far.${guess.length ? ` Expected ${formatRs(end.total, whole)} at the end of the month.` : ''}${budget ? ` Your budget is ${formatRs(budget, whole)}.` : ''}`;
  return (
    <View>
      <View style={{ minHeight: 24 }} aria-hidden>
        {shown ? (
          <Txt size={16}>
            <Txt size={16} bold>{formatRs(shown.total, whole)}</Txt> {shown.predicted ? 'expected by' : 'spent by'} {dayTitle(shown.day, today)}
          </Txt>
        ) : (
          <View style={styles.legend}>
            <Key color={t.link} label="Spent" />
            {guess.length > 0 && <Key color={t.pinkLine} label="Expected" />}
          </View>
        )}
      </View>
      <View
        accessible
        role="img"
        accessibilityLabel={summary}
        onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
        onStartShouldSetResponder={() => true}
        onResponderGrant={touch}
        onResponderMove={touch}
        onPointerMove={(e) => find(e.nativeEvent.offsetX)}
        onPointerLeave={() => setAt(null)}
        style={{ height: PLOT + TOP + 28, marginTop: 6 }}>
        {width > 0 && (
          <View pointerEvents="none" style={StyleSheet.absoluteFill}>
            <Svg width={width} height={PLOT + TOP + 4}>
              {[0, 0.5, 1].map((f) => <Line key={f} x1={LEFT} x2={width - RIGHT} y1={y(top * f)} y2={y(top * f)} stroke={t.line} strokeWidth={1} />)}
              {budget !== null && <Line x1={LEFT} x2={width - RIGHT} y1={y(budget)} y2={y(budget)} stroke={t.soft} strokeWidth={1.5} strokeDasharray="6 4" />}
              {guess.length > 0 && last && (
                <>
                  <Path d={`${line([last, ...high])} ${line([...low, last]).replace('M', 'L')} Z`} fill={t.pink} opacity={0.75} />
                  <Path d={line([last, ...guess])} stroke={t.pinkLine} strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" fill="none" />
                </>
              )}
              {last && <Path d={`${line([[0, 0], ...real, [last[0], 0]])} Z`} fill={t.link} opacity={0.1} />}
              <Path d={line(real)} stroke={t.link} strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" fill="none" />
              {at !== null && shown && <Line x1={x(at)} x2={x(at)} y1={TOP} y2={TOP + PLOT} stroke={t.soft} strokeWidth={1} />}
              {guess.length > 0 && <Circle cx={x(points.length - 1)} cy={y(end.total)} r={5} fill={t.pinkLine} stroke={t.paper} strokeWidth={2} />}
              {last && <Circle cx={x(last[0])} cy={y(last[1])} r={5.5} fill={t.link} stroke={t.paper} strokeWidth={2} />}
              {shown && at !== null && <Circle cx={x(at)} cy={y(shown.total)} r={6} fill={shown.predicted ? t.pinkLine : t.link} stroke={t.paper} strokeWidth={2} />}
            </Svg>
            {[0.5, 1].map((f) => (
              <Txt key={f} soft size={13} style={{ position: 'absolute', left: 0, width: LEFT - 6, textAlign: 'right', top: y(top * f) - 9 }}>{shortRs(top * f)}</Txt>
            ))}
            {budget !== null && (
              <Txt size={13} bold style={{ position: 'absolute', left: LEFT + 6, top: y(budget) + 3, paddingHorizontal: 4, backgroundColor: t.paper }}>Budget {shortRs(budget)}</Txt>
            )}
            {points.map((p, i) => {
              const n = i + 1;
              return n === 1 || n === points.length || (n % 10 === 0 && points.length - n > 2) ? (
                <Txt key={p.day} soft size={13} style={{ position: 'absolute', top: TOP + PLOT + 6, left: Math.min(x(i) - 14, width - 28), width: 28, textAlign: 'center' }}>{n}</Txt>
              ) : null;
            })}
          </View>
        )}
      </View>
    </View>
  );
}

function Key({ color, label }: { color: string; label: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      <View style={{ width: 16, height: 3, borderRadius: 2, backgroundColor: color }} />
      <Txt soft size={15}>{label}</Txt>
    </View>
  );
}

/* ---------- A few columns next to each other ---------- */

export type Column = { key: string; name: string; short: string; value: Cents; strong?: boolean };

export function Columns({ items, onPress, hint }: { items: Column[]; onPress?: (key: string) => void; hint?: string }) {
  const t = useTheme();
  const top = Math.max(...items.map((i) => i.value), 1);
  const biggest = items.find((i) => i.value === top);
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-end' }}>
      {items.map((item) => (
        <Pressable
          key={item.key}
          role={onPress ? 'button' : undefined}
          accessible
          accessibilityLabel={`${item.name}, ${formatRs(item.value, whole)}${hint ? `, ${hint}` : ''}`}
          disabled={!onPress}
          onPress={() => onPress?.(item.key)}
          style={({ pressed }) => ({ flex: 1, alignItems: 'center', opacity: pressed ? 0.6 : 1 })}>
          <Txt size={14} bold={item.strong} soft={!item.strong} style={{ minHeight: 22 }}>{item.strong || item === biggest || items.length <= 6 ? shortRs(item.value) : ''}</Txt>
          <View style={{ width: '56%', maxWidth: 24, minWidth: 14, height: Math.max(3, (item.value / top) * 110), borderTopLeftRadius: 5, borderTopRightRadius: 5, backgroundColor: item.strong ? t.link : t.line }} />
          <Txt size={15} bold={item.strong} soft={!item.strong} style={{ marginTop: 6 }}>{item.short}</Txt>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  bars: { flexDirection: 'row', gap: 2, height: BAR_HEIGHT },
  bar: { flex: 1, height: BAR_HEIGHT, justifyContent: 'flex-end' },
  numbers: { flexDirection: 'row', gap: 2, height: 22, marginTop: 4 },
  number: { flex: 1, alignItems: 'center', overflow: 'visible' },
  legend: { flexDirection: 'row', gap: 18 },
});
