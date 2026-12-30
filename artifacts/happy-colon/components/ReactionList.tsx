import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { Feather } from "@expo/vector-icons";

import { useApp, type AiLearningEvent } from "@/context/AppContext";

export const OUTCOME_LABELS = { worked_well: "Worked well", mixed: "Mixed", did_not_work: "Did not work", other: "Other" } as const;
const GUT_LABELS: Record<string, string> = { steady: "Steady", recovering: "Recovering", sensitive: "Sensitive", flare: "Flare" };

export const outcomeText = (e: Pick<AiLearningEvent, "outcome" | "outcomeNote">) => e.outcomeNote || OUTCOME_LABELS[e.outcome];

/** The reactions logged in the Guide for one day. Renders nothing when there are none. */
export function ReactionList({ date, colors }: { date: string; colors: any }) {
  const { aiLearningEvents } = useApp();
  const events = aiLearningEvents.filter((e) => e.date === date);
  if (!events.length) return null;
  return (
    <View testID="day-reactions" style={s.list}>
      <Text style={[s.heading, { color: colors.textSecondary }]}>Reactions</Text>
      {events.map((e) => (
        <View key={e.id} style={[s.row, { backgroundColor: colors.background }]}>
          <Feather name="activity" size={16} color={colors.text} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={[s.title, { color: colors.text }]}>{e.mealLabel} · {outcomeText(e)}</Text>
            <Text style={[s.detail, { color: colors.textSecondary }]}>
              {[e.symptoms?.join(", "), e.severity, e.onset, e.gutState && e.gutState !== "unknown" ? `Gut: ${GUT_LABELS[e.gutState] ?? e.gutState}` : ""].filter(Boolean).join(" · ") || "No symptoms"}
            </Text>
            {!!e.notes && <Text style={[s.detail, { color: colors.textSecondary }]}>{e.notes}</Text>}
          </View>
        </View>
      ))}
    </View>
  );
}

const s = StyleSheet.create({
  list: { marginTop: 14, gap: 8 },
  heading: { fontSize: 12, fontWeight: "600", letterSpacing: 0.5 },
  row: { flexDirection: "row", gap: 10, padding: 12, borderRadius: 16 },
  title: { fontSize: 14, fontWeight: "700", lineHeight: 19 },
  detail: { fontSize: 12, lineHeight: 17 },
});
