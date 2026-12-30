import React from "react";
import { StyleSheet, Text, View } from "react-native";
import Svg, { Circle, Line, Polyline, Text as SvgText } from "react-native-svg";

export interface DayPoint {
  /** HH:mm */
  time: string;
  /** Running total after this entry. */
  total: number;
  color: string;
}

const HOURS = [0, 4, 8, 12, 16, 20, 24];
const hourLabel = (h: number) => (h % 24 === 0 ? "12a" : h === 12 ? "12p" : h < 12 ? `${h}a` : `${h - 12}p`);
const W = 304, H = 150, LEFT = 34, RIGHT = 14, TOP = 12, BOTTOM = 26;

/** One day's running total against a fixed midnight-to-midnight time axis. */
export function DayTrend({ points, color, unit, colors }: { points: DayPoint[]; color: string; unit: string; colors: any }) {
  const top = Math.max(...points.map((p) => p.total), 1);
  // Whole-number gridlines, at most five.
  const rough = top / 4;
  const magnitude = 10 ** Math.floor(Math.log10(rough));
  const step = Math.max(1, ([1, 2, 5, 10].find((n) => n * magnitude >= rough) ?? 10) * magnitude);
  const max = Math.ceil(top / step) * step;
  const x = (hours: number) => LEFT + (hours / 24) * (W - LEFT - RIGHT);
  const y = (value: number) => TOP + (1 - value / max) * (H - TOP - BOTTOM);
  const dots = points.map((p) => {
    const [h, m] = p.time.split(":").map(Number);
    return { ...p, x: x(h + m / 60), y: y(p.total) };
  });
  // Steps: the total holds until the next entry.
  let last = 0;
  const line = [`${x(0)},${y(0)}`];
  dots.forEach((d) => { line.push(`${d.x},${y(last)}`, `${d.x},${d.y}`); last = d.total; });

  return (
    <View style={s.wrap}>
      <Text style={[s.axis, { color: colors.textSecondary, alignSelf: "flex-start" }]}>{unit}</Text>
      <Svg width={W} height={H}>
        {Array.from({ length: max / step + 1 }, (_, i) => i * step).map((v) => (
          <React.Fragment key={v}>
            <Line x1={LEFT} x2={W - RIGHT} y1={y(v)} y2={y(v)} stroke={colors.border} strokeWidth={0.5} strokeDasharray="3,3" />
            <SvgText x={LEFT - 5} y={y(v) + 3} fontSize={9} fill={colors.textSecondary} textAnchor="end">{String(v)}</SvgText>
          </React.Fragment>
        ))}
        {HOURS.map((h) => (
          <SvgText key={h} x={x(h)} y={H - 10} fontSize={9} fill={colors.textSecondary} textAnchor="middle">{hourLabel(h)}</SvgText>
        ))}
        {dots.length > 0 && <Polyline points={line.join(" ")} fill="none" stroke={color} strokeWidth={2} strokeLinejoin="round" />}
        {dots.map((d, i) => <Circle key={i} cx={d.x} cy={d.y} r={3.5} fill={d.color} />)}
      </Svg>
      <Text style={[s.axis, { color: colors.textSecondary }]}>Time</Text>
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { alignItems: "center", marginTop: 6 },
  axis: { fontSize: 10 },
});
