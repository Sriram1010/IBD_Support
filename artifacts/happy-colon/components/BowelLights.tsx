import React from "react";
import { StyleSheet, Text, TouchableOpacity, View, useColorScheme } from "react-native";

import Colors from "@/constants/colors";

type BowelColor = "red" | "yellow" | "green";

/** Pick a bowel movement colour: three lamps in a row, each above its name. */
export function BowelLights({ value, onChange }: { value: BowelColor; onChange: (v: BowelColor) => void }) {
  const colors = useColorScheme() === "dark" ? Colors.dark : Colors.light;
  const lights: { value: BowelColor; label: string; color: string }[] = [
    { value: "green", label: "Normal", color: colors.success },
    { value: "yellow", label: "Moderate", color: colors.warning },
    { value: "red", label: "Severe", color: colors.destructive },
  ];
  return (
    <View style={s.row}>
      {lights.map((light) => {
        const on = value === light.value;
        return (
          <TouchableOpacity key={light.value} accessibilityRole="radio" accessibilityLabel={light.label} accessibilityState={{ checked: on }} aria-checked={on}
            onPress={() => onChange(light.value)} style={[s.option, { backgroundColor: on ? colors.card : "transparent" }]}>
            <View style={[s.ring, { borderColor: on ? light.color : "transparent" }]}>
              <View style={[s.lamp, { backgroundColor: light.color, opacity: on ? 1 : 0.35 }]} />
            </View>
            <Text style={[s.text, { color: on ? colors.text : colors.textSecondary, fontWeight: on ? "700" : "500" }]}>{light.label}</Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: "row", gap: 8, marginTop: 6 },
  option: { flex: 1, alignItems: "center", gap: 8, paddingVertical: 12, borderRadius: 24 },
  ring: { width: 56, height: 56, borderRadius: 28, borderWidth: 3, alignItems: "center", justifyContent: "center" },
  lamp: { width: 40, height: 40, borderRadius: 20 },
  text: { fontSize: 13 },
});
