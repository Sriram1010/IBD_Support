import React from "react";
import { StyleSheet, Text, TouchableOpacity, View, useColorScheme } from "react-native";

import Colors from "@/constants/colors";

type BowelColor = "red" | "yellow" | "green";

// Top to bottom, like a real traffic light.
const LIGHTS: { value: BowelColor; label: string; hex: string }[] = [
  { value: "red", label: "Severe", hex: "#EF5743" },
  { value: "yellow", label: "Moderate", hex: "#F9B934" },
  { value: "green", label: "Normal", hex: "#5DBB4F" },
];

/** Pick a bowel movement colour by tapping a lamp (or its name). */
export function BowelTrafficLight({ value, onChange }: { value: BowelColor; onChange: (v: BowelColor) => void }) {
  const colors = useColorScheme() === "dark" ? Colors.dark : Colors.light;
  return (
    <View style={s.wrap}>
      <View style={s.housing}>
        {LIGHTS.map((light) => (
          <View key={light.value} style={s.rows}>
            <View style={[s.halo, value === light.value && { backgroundColor: light.hex + "55" }]}>
              <View style={[s.lamp, { backgroundColor: light.hex, opacity: value === light.value ? 1 : 0.25 }]} />
            </View>
          </View>
        ))}
      </View>
      <View style={s.labels}>
        {LIGHTS.map((light) => {
          const on = value === light.value;
          return (
            <TouchableOpacity key={light.value} accessibilityRole="radio" accessibilityLabel={light.label} accessibilityState={{ checked: on }} aria-checked={on}
              onPress={() => onChange(light.value)} style={s.hit}>
              <View style={[s.label, on && { backgroundColor: light.hex + "33" }]}>
                <Text style={[s.text, { color: on ? colors.text : colors.textSecondary, fontWeight: on ? "700" : "500" }]}>{light.label}</Text>
              </View>
            </TouchableOpacity>
          );
        })}
      </View>
      {/* The lamps themselves are tappable too. */}
      <View style={s.lampHits}>
        {LIGHTS.map((light) => (
          <TouchableOpacity key={light.value} accessible={false} onPress={() => onChange(light.value)} style={s.lampHit} />
        ))}
      </View>
    </View>
  );
}

const ROW = 56;
const PAD = 8;
const HOUSING = 72;

const s = StyleSheet.create({
  wrap: { flexDirection: "row", alignSelf: "center", gap: 14, marginTop: 6, marginBottom: 4 },
  housing: { width: HOUSING, paddingVertical: PAD, borderRadius: 36, backgroundColor: "#292925" },
  rows: { height: ROW, alignItems: "center", justifyContent: "center" },
  halo: { width: 54, height: 54, borderRadius: 27, alignItems: "center", justifyContent: "center" },
  lamp: { width: 42, height: 42, borderRadius: 21 },
  labels: { paddingVertical: PAD },
  hit: { height: ROW, justifyContent: "center" },
  label: { minWidth: 112, paddingHorizontal: 16, paddingVertical: 9, borderRadius: 999 },
  text: { fontSize: 15 },
  lampHits: { position: "absolute", left: 0, top: PAD, width: HOUSING },
  lampHit: { height: ROW },
});
