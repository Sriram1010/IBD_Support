import React from "react";
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from "react-native";
import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from "react-native-reanimated";

import Colors from "@/constants/colors";

type Palette = typeof Colors.light;

export interface GridAction {
  key: string;
  label: string;
  icon: React.ComponentProps<typeof Feather>["name"];
  active: boolean;
  onPress: () => void;
}

function Tile({ action, colors, style }: { action: GridAction; colors: Palette; style?: StyleProp<ViewStyle> }) {
  const scale = useSharedValue(1);
  const pressed = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));
  const tint = action.active ? colors.onGold : colors.text;
  return (
    <Animated.View style={[style, pressed]}>
      <Pressable
        testID={`assistant-chip-${action.key}`}
        accessibilityRole="button"
        accessibilityState={{ selected: action.active }}
        onPressIn={() => scale.set(withSpring(0.96, { damping: 20, stiffness: 400 }))}
        onPressOut={() => scale.set(withSpring(1, { damping: 14, stiffness: 260 }))}
        onPress={() => { Haptics.selectionAsync().catch(() => undefined); action.onPress(); }}
        style={[s.tile, { backgroundColor: action.active ? colors.accent : colors.card }]}
      >
        <View style={[s.icon, { backgroundColor: action.active ? colors.onGold : colors.accent }]}>
          <Feather name={action.icon} size={17} color={action.active ? colors.accent : colors.onGold} />
        </View>
        <Text style={[s.label, { color: tint }]} numberOfLines={2}>{action.label}</Text>
      </Pressable>
    </Animated.View>
  );
}

export function ActionGrid({ actions, colors }: { actions: GridAction[]; colors: Palette }) {
  return (
    <View style={s.grid}>
      {actions.map((a) => <Tile key={a.key} action={a} colors={colors} style={s.cell} />)}
    </View>
  );
}

const s = StyleSheet.create({
  grid: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", rowGap: 9 },
  cell: { width: "48.5%" },
  tile: { alignItems: "flex-start", justifyContent: "space-between", gap: 12, minHeight: 104, padding: 14, borderRadius: 22 },
  icon: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center" },
  label: { fontSize: 15, lineHeight: 19, fontFamily: "BricolageGrotesque_700Bold" },
});
