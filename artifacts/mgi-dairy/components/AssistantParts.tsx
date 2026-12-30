import React from "react";
import { View, Text, StyleSheet, TouchableOpacity } from "react-native";
import Colors from "@/constants/colors";

type Palette = typeof Colors.light;

export function HealthSummary({ colors, severities, sentence, onOpenDiary }: { colors: Palette; severities: (string | undefined)[]; sentence: string; onOpenDiary: () => void }) {
  return (
    <TouchableOpacity
      testID="assistant-health-summary"
      accessibilityRole="button"
      accessibilityLabel={`Today's summary. ${sentence} Open diary`}
      activeOpacity={0.85}
      onPress={onOpenDiary}
      style={[s.summary, { backgroundColor: colors.card, borderColor: colors.border }]}
    >
      <View style={s.summaryTop}>
        <Text style={[s.summaryTitle, { color: colors.text }]}>Health summary</Text>
        <View style={[s.todayChip, { backgroundColor: colors.inputBg }]}>
          <Text style={[s.todayChipText, { color: colors.textSecondary }]}>Today</Text>
        </View>
      </View>
      <View style={s.segRow}>
        {(severities.length ? severities : [undefined]).map((level, i) => (
          <View key={i} style={[s.seg, { backgroundColor: level === "Severe" ? colors.destructive : level === "Moderate" ? colors.warning : level === "Mild" || level === "fine" ? colors.success : colors.progressTrack }]} />
        ))}
      </View>
      <Text style={[s.summaryFoot, { color: colors.textSecondary }]}>{sentence}</Text>
    </TouchableOpacity>
  );
}

const s = StyleSheet.create({
  summary: { borderWidth: 1, borderRadius: 20, padding: 15 },
  summaryTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  summaryTitle: { fontSize: 15, fontWeight: "800", letterSpacing: -0.3 },
  todayChip: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10 },
  todayChipText: { fontSize: 11, fontWeight: "800" },
  segRow: { flexDirection: "row", gap: 4, marginTop: 13 },
  seg: { flex: 1, height: 7, borderRadius: 4 },
  summaryFoot: { fontSize: 12.5, marginTop: 10, lineHeight: 18 },
});
