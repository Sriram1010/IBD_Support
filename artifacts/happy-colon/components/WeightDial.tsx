import React, { useEffect, useRef } from "react";
import { ScrollView, StyleSheet, Text, TouchableOpacity, View, useColorScheme, type ScrollViewInstance } from "react-native";
import * as Haptics from "expo-haptics";

import Colors from "@/constants/colors";

const ITEM = 40;

function Wheel({ label, min, max, value, onChange }: { label: string; min: number; max: number; value: number; onChange: (v: number) => void }) {
  const colors = useColorScheme() === "dark" ? Colors.dark : Colors.light;
  const ref = useRef<ScrollViewInstance>(null);
  // The row the wheel is resting on. Scrolls that land on it are our own and are not reported back.
  const at = useRef(value - min);

  useEffect(() => {
    at.current = value - min;
    ref.current?.scrollTo({ y: at.current * ITEM, animated: false });
  }, [value, min]);

  const go = (index: number) => {
    const next = Math.max(0, Math.min(max - min, index));
    if (next === at.current) return;
    at.current = next;
    Haptics.selectionAsync().catch(() => undefined);
    onChange(min + next);
  };

  return (
    <ScrollView
      ref={ref} accessibilityLabel={label} nestedScrollEnabled showsVerticalScrollIndicator={false}
      style={s.wheel} contentContainerStyle={{ paddingVertical: ITEM }}
      contentOffset={{ x: 0, y: (value - min) * ITEM }}
      onContentSizeChange={() => ref.current?.scrollTo({ y: at.current * ITEM, animated: false })}
      snapToInterval={ITEM} decelerationRate="fast" scrollEventThrottle={16}
      onScroll={(e) => go(Math.round(e.nativeEvent.contentOffset.y / ITEM))}
    >
      {Array.from({ length: max - min + 1 }, (_, i) => {
        const on = min + i === value;
        return (
          <TouchableOpacity key={i} style={s.item} onPress={() => { go(i); ref.current?.scrollTo({ y: i * ITEM, animated: false }); }}>
            <Text style={{ fontSize: on ? 26 : 19, fontWeight: on ? "700" : "400", color: on ? colors.text : colors.textSecondary, opacity: on ? 1 : 0.55 }}>{min + i}</Text>
          </TouchableOpacity>
        );
      })}
    </ScrollView>
  );
}

/** Scroll wheels for a weight, to one decimal place. */
export function WeightDial({ value, unit, onChange }: { value: number; unit: "kg" | "lbs"; onChange: (v: string) => void }) {
  const colors = useColorScheme() === "dark" ? Colors.dark : Colors.light;
  const [min, max] = unit === "kg" ? [20, 300] : [44, 660];
  const tenths = Math.round(Math.max(min, Math.min(max, value)) * 10);
  const whole = Math.floor(tenths / 10);
  const decimal = tenths % 10;
  return (
    <View style={[s.dial, { backgroundColor: colors.card }]}>
      <View pointerEvents="none" style={[s.window, { backgroundColor: colors.background }]} />
      <Wheel label="Weight dial" min={min} max={max} value={whole} onChange={(w) => onChange(`${w}.${decimal}`)} />
      <Text style={[s.point, { color: colors.text }]}>.</Text>
      <Wheel label="Weight dial decimal" min={0} max={9} value={decimal} onChange={(d) => onChange(`${whole}.${d}`)} />
      <Text style={[s.unit, { color: colors.textSecondary }]}>{unit}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  dial: { flexDirection: "row", alignItems: "center", justifyContent: "center", borderRadius: 24, gap: 6, marginBottom: 12 },
  window: { position: "absolute", left: 16, right: 16, top: ITEM, height: ITEM, borderRadius: 14 },
  wheel: { width: 76, height: ITEM * 3, flexGrow: 0 },
  item: { height: ITEM, alignItems: "center", justifyContent: "center" },
  point: { fontSize: 26, fontWeight: "700" },
  unit: { fontSize: 15, fontWeight: "600", width: 30 },
});
