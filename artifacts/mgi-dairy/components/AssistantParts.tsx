import React from "react";
import { View, Text, StyleSheet, TouchableOpacity, ImageBackground, ImageSourcePropType } from "react-native";
import { Feather } from "@expo/vector-icons";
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
  summaryFoot: { fontSize: 12.5, marginTop: 10, lineHeight: 18 },
  cardRow: { flexDirection: "row", gap: 8 },
  card: { flex: 1, borderRadius: 18, borderWidth: 2, overflow: "hidden" },
  cardImg: { aspectRatio: 0.74, justifyContent: "space-between", padding: 6 },
  cardImgInner: { borderRadius: 16, width: "100%", height: "100%" },
  cardIcon: { width: 26, height: 26, borderRadius: 9, alignItems: "center", justifyContent: "center" },
  cardLabel: { borderRadius: 11, paddingHorizontal: 5, paddingVertical: 6 },
  cardTitle: { fontSize: 11, fontWeight: "800" },
  cardCaption: { fontSize: 9.5, marginTop: 1 },
});
