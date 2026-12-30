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
  const tint = action.active ? colors.leaf : colors.text;
  return (
    <Animated.View style={[style, pressed]}>
      <Pressable
        testID={`assistant-chip-${action.key}`}
        accessibilityRole="button"
        accessibilityState={{ selected: action.active }}
        onPressIn={() => scale.set(withSpring(0.96, { damping: 20, stiffness: 400 }))}
        onPressOut={() => scale.set(withSpring(1, { damping: 14, stiffness: 260 }))}
        onPress={() => { Haptics.selectionAsync().catch(() => undefined); action.onPress(); }}
        style={[s.tile, { backgroundColor: action.active ? colors.leafLight : colors.card, borderColor: action.active ? colors.leaf : colors.border }]}
      >
        <View style={[s.icon, { backgroundColor: action.active ? colors.card : colors.leafLight }]}>
          <Feather name={action.icon} size={17} color={colors.leaf} />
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
  tile: { flexDirection: "row", alignItems: "center", gap: 10, minHeight: 60, paddingHorizontal: 11, borderRadius: 17, borderWidth: 1 },
  icon: { width: 34, height: 34, borderRadius: 11, alignItems: "center", justifyContent: "center" },
  label: { flex: 1, fontSize: 13, lineHeight: 17, fontWeight: "700" },
});
