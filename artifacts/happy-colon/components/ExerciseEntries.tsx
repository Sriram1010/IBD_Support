import React, { useState } from "react";
import { StyleSheet, Text, TextInput, TouchableOpacity, View, useColorScheme } from "react-native";
import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";

import { SimpleTimeInput, parse24h } from "@/components/WheelPicker";
import Colors from "@/constants/colors";
import type { ExerciseEntry } from "@/context/AppContext";

export const PRESET_ACTIVITIES = [
  ["Running", "activity"],
  ["Walking", "navigation"],
  ["Strength Training", "zap"],
  ["Cardio", "heart"],
] as const;

const useColors = () => (useColorScheme() === "dark" ? Colors.dark : Colors.light);
const iconFor = (name: string) => PRESET_ACTIVITIES.find(([preset]) => preset === name)?.[1] ?? "plus-circle";

export const clockTime = (time?: string) => {
  if (!time) return "—";
  const { h12, min, ampm } = parse24h(time);
  return `${h12}:${String(min).padStart(2, "0")} ${ampm}`;
};

export function newExerciseEntry(): ExerciseEntry {
  return { id: "", time: new Date().toTimeString().slice(0, 5), activity: "Walking", minutes: 0 };
}

export function ExerciseList({ entries, onEdit, onDelete }: {
  entries: ExerciseEntry[];
  onEdit: (entry: ExerciseEntry) => void;
  onDelete: (entry: ExerciseEntry) => void;
}) {
  const colors = useColors();
  return (
    <View style={{ marginTop: 10 }}>
      {entries.map((entry) => (
        <View key={entry.id} style={[s.row, { backgroundColor: colors.card }]}>
          <Feather name={iconFor(entry.activity)} size={16} color={colors.text} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={[s.rowTitle, { color: colors.text }]}>{entry.activity} · {entry.minutes} min</Text>
            <Text style={[s.caption, { color: colors.textSecondary }]}>{clockTime(entry.time)}</Text>
            {!!entry.notes && <Text style={[s.caption, { color: colors.textSecondary }]}>{entry.notes}</Text>}
          </View>
          <TouchableOpacity accessibilityLabel={`Edit ${entry.activity} entry`} hitSlop={8} onPress={() => onEdit(entry)} style={s.action}>
            <Feather name="edit-2" size={15} color={colors.text} />
          </TouchableOpacity>
          <TouchableOpacity accessibilityLabel={`Delete ${entry.activity} entry`} hitSlop={8} onPress={() => onDelete(entry)} style={s.action}>
            <Feather name="trash-2" size={15} color={colors.destructive} />
          </TouchableOpacity>
        </View>
      ))}
    </View>
  );
}

export function ExerciseForm({ entry, onSave, onCancel }: { entry: ExerciseEntry; onSave: (entry: ExerciseEntry) => void; onCancel: () => void }) {
  const colors = useColors();
  const isPreset = PRESET_ACTIVITIES.some(([name]) => name === entry.activity);
  const [choice, setChoice] = useState(isPreset ? entry.activity : "Other");
  const [custom, setCustom] = useState(isPreset ? "" : entry.activity);
  const [minutes, setMinutes] = useState(entry.minutes ? String(entry.minutes) : "");
  const [time, setTime] = useState(entry.time);
  const [notes, setNotes] = useState(entry.notes ?? "");
  const [error, setError] = useState("");

  const save = () => {
    const typed = choice === "Other" ? custom.trim().replace(/\s+/g, " ") : choice;
    // "walking" typed by hand is the same activity as the Walking button.
    const activity = PRESET_ACTIVITIES.find(([name]) => name.toLowerCase() === typed.toLowerCase())?.[0] ?? typed;
    const value = Number(minutes);
    if (!activity) { setError("Please name the activity."); return; }
    if (!Number.isInteger(value) || value <= 0 || value > 1440) { setError("Enter the minutes as a number from 1 to 1440."); return; }
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    onSave({ ...entry, activity, minutes: value, time, notes: notes.trim() || undefined });
  };

  const label = [s.label, { color: colors.textSecondary }];
  const input = [s.input, { backgroundColor: colors.inputBg, color: colors.text }];
  return (
    <View>
      <Text style={label}>Activity</Text>
      <View style={s.chips}>
        {[...PRESET_ACTIVITIES.map(([name]) => name as string), "Other"].map((name) => (
          <TouchableOpacity key={name} accessibilityRole="radio" accessibilityState={{ checked: choice === name }}
            onPress={() => { setChoice(name); setError(""); }} style={[s.chip, { backgroundColor: choice === name ? colors.purple : colors.inputBg }]}>
            <Text style={[s.chipText, { color: choice === name ? "#FFFFFF" : colors.textSecondary }]}>{name}</Text>
          </TouchableOpacity>
        ))}
      </View>
      {choice === "Other" && <TextInput accessibilityLabel="Activity name" style={[input, { marginTop: 8 }]} value={custom} onChangeText={(v) => { setCustom(v); setError(""); }} placeholder="e.g. Yoga" placeholderTextColor={colors.placeholder} maxLength={30} />}
      <Text style={label}>Minutes</Text>
      <TextInput accessibilityLabel="Minutes" style={input} value={minutes} onChangeText={(v) => { setMinutes(v.replace(/[^0-9]/g, "")); setError(""); }} keyboardType="number-pad" maxLength={4} placeholder="30" placeholderTextColor={colors.placeholder} />
      <Text style={label}>Time</Text>
      <View style={{ flexDirection: "row" }}>
        <SimpleTimeInput value={time} onChange={setTime} colors={colors} />
      </View>
      {!time && <Text style={[s.caption, { color: colors.textSecondary, marginTop: 6 }]}>No time was recorded. Type one to add it.</Text>}
      <Text style={label}>Notes</Text>
      <TextInput accessibilityLabel="Exercise notes" style={[input, s.notes]} value={notes} onChangeText={setNotes} placeholder="What did you do? (optional)" placeholderTextColor={colors.placeholder} multiline maxLength={500} />
      {!!error && <Text accessibilityRole="alert" style={[s.caption, { color: colors.destructive, marginTop: 10 }]}>{error}</Text>}
      <View style={s.buttons}>
        <TouchableOpacity style={[s.button, { backgroundColor: colors.inputBg }]} onPress={onCancel}>
          <Text style={[s.buttonText, { color: colors.textSecondary }]}>Cancel</Text>
        </TouchableOpacity>
        <TouchableOpacity testID="save-exercise" style={[s.button, { backgroundColor: colors.purple }]} onPress={save}>
          <Text style={[s.buttonText, { color: "#FFFFFF" }]}>Save entry</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 10, borderRadius: 20, padding: 12, marginBottom: 8 },
  rowTitle: { fontSize: 14, fontWeight: "700" },
  caption: { fontSize: 12, lineHeight: 17 },
  action: { width: 28, height: 32, alignItems: "center", justifyContent: "center" },
  label: { fontSize: 12, fontWeight: "600", letterSpacing: 0.5, marginTop: 14, marginBottom: 6 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: { paddingHorizontal: 14, paddingVertical: 9, borderRadius: 999 },
  chipText: { fontSize: 13, fontWeight: "600" },
  input: { height: 44, borderRadius: 12, paddingHorizontal: 12, fontSize: 16 },
  notes: { height: undefined, minHeight: 76, paddingTop: 12, textAlignVertical: "top" },
  buttons: { flexDirection: "row", gap: 12, marginTop: 16 },
  button: { flex: 1, alignItems: "center", padding: 14, borderRadius: 999 },
  buttonText: { fontSize: 15, fontWeight: "600" },
});
