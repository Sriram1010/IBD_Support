import React from "react";
import { StyleSheet, Text, View } from "react-native";

import Colors from "@/constants/colors";
import { useApp } from "@/context/AppContext";
import { useDateString } from "@/hooks/useDateString";

type Palette = typeof Colors.light;

function top(values: string[]) {
  const counts = new Map<string, number>();
  values.forEach((v) => counts.set(v, (counts.get(v) ?? 0) + 1));
  return Array.from(counts).sort((a, b) => b[1] - a[1]).slice(0, 5);
}

/** Counts from the reactions logged on this device over the last 30 days. */
export function TriggerInsights({ colors }: { colors: Palette }) {
  const { aiLearningEvents } = useApp();
  const start = new Date();
  start.setDate(start.getDate() - 29);
  const from = useDateString(start);
  const events = aiLearningEvents.filter((e) => e.date >= from);
  const difficult = events.filter((e) => e.outcome === "mixed" || e.outcome === "did_not_work");
  const groups = [
    { title: "Most logged symptoms", rows: top(events.flatMap((e) => e.symptoms ?? [])), color: colors.gold },
    { title: "Foods that didn't sit well", rows: top(difficult.map((e) => e.mealLabel)), color: colors.coral },
  ].filter((g) => g.rows.length);

  return (
    <View testID="trigger-insights" style={[s.card, { backgroundColor: colors.card }]}>
      <Text style={[s.title, { color: colors.text }]}>Trigger insights</Text>
      <Text style={[s.meta, { color: colors.textSecondary }]}>
        {events.length ? `Last 30 days · ${events.length} ${events.length === 1 ? "reaction" : "reactions"} logged, ${difficult.length} mixed or difficult` : "Log reactions in the Guide to see patterns here."}
      </Text>
      {groups.map((g) => (
        <View key={g.title} style={s.group}>
          <Text style={[s.groupTitle, { color: colors.text }]}>{g.title}</Text>
          {g.rows.map(([name, count]) => (
            <View key={name} style={s.row} accessibilityLabel={`${name}, ${count}`}>
              <Text style={[s.name, { color: colors.textSecondary }]} numberOfLines={1}>{name}</Text>
              <View style={[s.track, { backgroundColor: colors.progressTrack }]}><View style={[s.fill, { backgroundColor: g.color, width: `${(count / g.rows[0][1]) * 100}%` }]} /></View>
              <Text style={[s.count, { color: colors.text }]}>{count}</Text>
            </View>
          ))}
        </View>
      ))}
      {groups.length > 0 && <Text style={[s.meta, { color: colors.textSecondary }]}>Associations in your own logs, not proof of a cause.</Text>}
    </View>
  );
}

const s = StyleSheet.create({
  card: { marginHorizontal: 20, marginTop: 16, borderRadius: 14, padding: 17, gap: 8 },
  title: { fontSize: 18, fontFamily: "BricolageGrotesque_700Bold" },
  meta: { fontSize: 12, lineHeight: 17 },
  group: { gap: 7, marginTop: 6 },
  groupTitle: { fontSize: 13, fontWeight: "700" },
  row: { flexDirection: "row", alignItems: "center", gap: 9 },
  name: { width: 108, fontSize: 12 },
  track: { flex: 1, height: 8, borderRadius: 4, overflow: "hidden" },
  fill: { height: 8, borderRadius: 4 },
  count: { minWidth: 18, textAlign: "right", fontSize: 12, fontWeight: "700" },
});
