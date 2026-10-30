import React from "react";
import { View, Text, StyleSheet, TouchableOpacity, ImageBackground, ImageSourcePropType } from "react-native";
import { Feather } from "@expo/vector-icons";
import Colors from "@/constants/colors";

type Palette = typeof Colors.light;

export interface SummarySegment {
  key: string;
  label: string;
  logged: boolean;
  detail: string;
}

export function HealthSummary({ colors, segments, onOpenDiary }: { colors: Palette; segments: SummarySegment[]; onOpenDiary: () => void }) {
  const loggedCount = segments.filter((s) => s.logged).length;
  const segColors = [colors.leaf, colors.teal, colors.gold, colors.coral];
  return (
    <TouchableOpacity
      testID="assistant-health-summary"
      accessibilityRole="button"
      accessibilityLabel="Open today's diary"
      activeOpacity={0.85}
      onPress={onOpenDiary}
      style={[s.summary, { backgroundColor: colors.card, borderColor: colors.border }]}
    >
      <View style={s.summaryTop}>
        <Text style={[s.summaryTitle, { color: colors.text }]}>Today's log</Text>
        <View style={[s.todayChip, { backgroundColor: colors.leafLight }]}>
          <Text style={[s.todayChipText, { color: colors.leaf }]}>Today</Text>
        </View>
      </View>
      <View style={s.segRow}>
        {segments.map((seg, i) => (
          <View key={seg.key} style={[s.seg, { backgroundColor: seg.logged ? segColors[i % segColors.length] : colors.progressTrack }]} />
        ))}
      </View>
      <View style={s.segLabels}>
        {segments.map((seg) => (
          <View key={seg.key} style={s.segLabel}>
            <Text style={[s.segName, { color: seg.logged ? colors.text : colors.textSecondary }]} numberOfLines={1}>{seg.label}</Text>
            <Text style={[s.segDetail, { color: colors.textSecondary }]} numberOfLines={1}>{seg.detail}</Text>
          </View>
        ))}
      </View>
      <Text style={[s.summaryFoot, { color: colors.textSecondary }]}>
        {loggedCount === 0
          ? "Nothing logged yet today. Tap to open your diary."
          : `${loggedCount} of ${segments.length} areas logged today. A record, not a score.`}
      </Text>
    </TouchableOpacity>
  );
}

export interface PhotoAction {
  key: string;
  title: string;
  caption: string;
  icon: React.ComponentProps<typeof Feather>["name"];
  image: ImageSourcePropType;
  selected?: boolean;
  onPress: () => void;
}

export function PhotoActionCards({ colors, actions }: { colors: Palette; actions: PhotoAction[] }) {
  return (
    <View style={s.cardRow}>
      {actions.map((a) => (
        <TouchableOpacity
          key={a.key}
          testID={`assistant-card-${a.key}`}
          accessibilityRole="button"
          accessibilityLabel={a.title}
          accessibilityState={{ selected: !!a.selected }}
          activeOpacity={0.85}
          onPress={a.onPress}
          style={[s.card, { borderColor: a.selected ? colors.gold : "transparent" }]}
        >
          <ImageBackground source={a.image} style={s.cardImg} imageStyle={s.cardImgInner} resizeMode="cover">
            <View style={[s.cardIcon, { backgroundColor: colors.surface }]}>
              <Feather name={a.icon} size={14} color={colors.purple} />
            </View>
            <View style={[s.cardLabel, { backgroundColor: colors.surface }]}>
              <Text style={[s.cardTitle, { color: colors.text }]} numberOfLines={1}>{a.title}</Text>
              <Text style={[s.cardCaption, { color: colors.textSecondary }]} numberOfLines={1}>{a.caption}</Text>
            </View>
          </ImageBackground>
        </TouchableOpacity>
      ))}
    </View>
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
  segLabels: { flexDirection: "row", gap: 4, marginTop: 8 },
  segLabel: { flex: 1 },
  segName: { fontSize: 11, fontWeight: "700" },
  segDetail: { fontSize: 10, marginTop: 1 },
  summaryFoot: { fontSize: 11, marginTop: 10, lineHeight: 15 },
  cardRow: { flexDirection: "row", gap: 8 },
  card: { flex: 1, borderRadius: 18, borderWidth: 2, overflow: "hidden" },
  cardImg: { aspectRatio: 0.74, justifyContent: "space-between", padding: 6 },
  cardImgInner: { borderRadius: 16, width: "100%", height: "100%" },
  cardIcon: { width: 26, height: 26, borderRadius: 9, alignItems: "center", justifyContent: "center" },
  cardLabel: { borderRadius: 11, paddingHorizontal: 8, paddingVertical: 6 },
  cardTitle: { fontSize: 12, fontWeight: "800" },
  cardCaption: { fontSize: 9.5, marginTop: 1 },
});
