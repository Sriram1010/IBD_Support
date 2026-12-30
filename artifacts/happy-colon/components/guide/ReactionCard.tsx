import React, { useState } from "react";
import { Alert, StyleSheet, Text, TextInput, TouchableOpacity, View } from "react-native";
import { Feather } from "@expo/vector-icons";

import { outcomeText } from "@/components/ReactionList";
import Colors from "@/constants/colors";
import { useApp, type AiLearningEvent } from "@/context/AppContext";
import { useDateString } from "@/hooks/useDateString";

type Palette = typeof Colors.light;

const SYMPTOMS = ["Bloating", "Abdominal pain", "Cramping", "Gas", "Urgency", "Diarrhea", "Constipation", "Nausea", "Fatigue"];
const SEVERITY = ["Mild", "Moderate", "Severe"] as const;
const ONSET = ["Under 1 hour", "1–4 hours", "Over 4 hours"];
const GUT = [["steady", "Steady"], ["recovering", "Recovering"], ["sensitive", "Sensitive"], ["flare", "Flare"]] as const;
const OUTCOMES = [["worked_well", "Worked well"], ["mixed", "Mixed"], ["did_not_work", "Did not work"], ["other", "Others"]] as const;

/** Logs how a food sat. Everything here is saved on the device, like the rest of the Diary. */
export function ReactionCard({ colors }: { colors: Palette }) {
  const { meals, addAiLearningEvent } = useApp();
  const today = useDateString();
  const recent = Array.from(new Set(meals.slice(-8).reverse().map((m) => m.foodDetails.trim()).filter(Boolean))).slice(0, 4);
  const [food, setFood] = useState("");
  const [symptoms, setSymptoms] = useState<string[]>([]);
  const [severity, setSeverity] = useState<AiLearningEvent["severity"]>();
  const [onset, setOnset] = useState<string>();
  const [outcome, setOutcome] = useState<AiLearningEvent["outcome"]>();
  const [gut, setGut] = useState("unknown");
  const [notes, setNotes] = useState("");
  // Typed text for each "Other" choice; null while that choice is off.
  const [otherSymptom, setOtherSymptom] = useState<string | null>(null);
  const [otherOutcome, setOtherOutcome] = useState("");
  const [otherGut, setOtherGut] = useState<string | null>(null);
  const [saved, setSaved] = useState<Omit<AiLearningEvent, "id"> | null>(null);
  const allSymptoms = otherSymptom?.trim() ? [...symptoms, otherSymptom.trim()] : symptoms;
  const ready = !!food.trim() && !!outcome && (allSymptoms.length === 0 || !!severity)
    && (outcome !== "other" || !!otherOutcome.trim()) && otherSymptom?.trim() !== "" && otherGut?.trim() !== "";

  const chip = (key: string, label: string, on: boolean, onPress: () => void) => (
    <TouchableOpacity key={key} testID={`reaction-chip-${key}`} accessibilityRole="button" accessibilityState={{ selected: on }} onPress={onPress} style={[s.chip, { borderColor: on ? colors.leaf : colors.border, backgroundColor: on ? colors.leafLight : colors.card }]}>
      <Text style={[s.chipText, { color: on ? colors.leaf : colors.text }]}>{label}</Text>
    </TouchableOpacity>
  );
  const label = (text: string) => <Text style={[s.label, { color: colors.textSecondary }]}>{text}</Text>;

  const otherInput = (name: string, value: string, onChange: (v: string) => void) => (
    <TextInput accessibilityLabel={name} value={value} onChangeText={onChange} placeholder="Type your own" placeholderTextColor={colors.placeholder} maxLength={60} style={[s.input, { backgroundColor: colors.inputBg, color: colors.text }]} />
  );

  const save = async () => {
    if (!ready || !outcome) return;
    const event: Omit<AiLearningEvent, "id"> = {
      date: today, mealLabel: food.trim(), outcome, gutState: otherGut?.trim() || gut, notes: notes.trim(),
      outcomeNote: outcome === "other" ? otherOutcome.trim() : undefined,
      symptoms: allSymptoms, severity: allSymptoms.length ? severity : undefined, onset: allSymptoms.length ? onset : undefined,
    };
    try {
      await addAiLearningEvent(event);
      setSaved(event);
    } catch {
      Alert.alert("Storage Error", "Could not save your reaction. Please try again.");
    }
  };

  const reset = () => { setSaved(null); setFood(""); setSymptoms([]); setSeverity(undefined); setOnset(undefined); setOutcome(undefined); setGut("unknown"); setNotes(""); setOtherSymptom(null); setOtherOutcome(""); setOtherGut(null); };

  if (saved) {
    return (
      <View testID="reaction-saved" style={[s.card, { backgroundColor: colors.card, borderColor: colors.card }]}>
        <View style={s.row}><Feather name="check-circle" size={17} color={colors.success} /><Text style={[s.title, { color: colors.text }]}>Reaction saved to today's log</Text></View>
        <Text style={[s.food, { color: colors.text }]}>{saved.mealLabel}</Text>
        <Text style={[s.summary, { color: colors.textSecondary }]}>
          {[outcomeText(saved), saved.symptoms?.join(", ") || "No symptoms", saved.severity, saved.onset].filter(Boolean).join(" · ")}
        </Text>
        {saved.severity === "Severe" && (
          <Text style={[s.summary, { color: colors.destructive }]}>Severe pain, blood in your stool, fainting or being unable to keep fluids down need urgent medical care.</Text>
        )}
        <TouchableOpacity accessibilityRole="button" onPress={reset} style={[s.button, { backgroundColor: colors.inputBg }]}><Text style={[s.buttonText, { color: colors.text }]}>Log another</Text></TouchableOpacity>
      </View>
    );
  }

  return (
    <View testID="reaction-card" style={[s.card, { backgroundColor: colors.card, borderColor: colors.card }]}>
      <View style={s.row}><Feather name="activity" size={17} color={colors.teal} /><Text style={[s.title, { color: colors.text }]}>Log a reaction</Text></View>
      {label("WHAT DID YOU EAT?")}
      {recent.length > 0 && <View style={s.chips}>{recent.map((m, i) => chip(`meal-${i}`, m.length > 30 ? m.slice(0, 29) + "…" : m, food === m, () => setFood(m)))}</View>}
      <TextInput testID="reaction-food" value={food} onChangeText={setFood} placeholder="Food or meal" placeholderTextColor={colors.placeholder} style={[s.input, { backgroundColor: colors.inputBg, color: colors.text }]} />
      {label("ANY SYMPTOMS? SELECT ALL THAT APPLY")}
      <View style={s.chips}>{SYMPTOMS.map((x) => chip(x, x, symptoms.includes(x), () => setSymptoms((cur) => cur.includes(x) ? cur.filter((y) => y !== x) : [...cur, x])))}
        {chip("other-symptom", "Other", otherSymptom !== null, () => setOtherSymptom(otherSymptom === null ? "" : null))}
      </View>
      {otherSymptom !== null && otherInput("Other symptom", otherSymptom, setOtherSymptom)}
      {(symptoms.length > 0 || otherSymptom !== null) && (
        <>
          {label("HOW INTENSE?")}
          <View style={s.chips}>{SEVERITY.map((x) => chip(x, x, severity === x, () => setSeverity(x)))}</View>
          {label("WHEN DID IT START?")}
          <View style={s.chips}>{ONSET.map((x) => chip(x, x, onset === x, () => setOnset(x)))}</View>
        </>
      )}
      {label("OVERALL")}
      <View style={s.chips}>{OUTCOMES.map(([k, l]) => chip(k, l, outcome === k, () => setOutcome(k)))}</View>
      {outcome === "other" && otherInput("Other outcome", otherOutcome, setOtherOutcome)}
      {label("GUT STATUS (OPTIONAL)")}
      <View style={s.chips}>{GUT.map(([k, l]) => chip(k, l, otherGut === null && gut === k, () => { setOtherGut(null); setGut(gut === k && otherGut === null ? "unknown" : k); }))}
        {chip("other-gut", "Other", otherGut !== null, () => { setOtherGut(otherGut === null ? "" : null); setGut("unknown"); })}
      </View>
      {otherGut !== null && otherInput("Other gut status", otherGut, setOtherGut)}
      <TextInput value={notes} onChangeText={setNotes} multiline placeholder="Private notes (optional) · stays on this device" placeholderTextColor={colors.placeholder} style={[s.input, { backgroundColor: colors.inputBg, color: colors.text }]} />
      <TouchableOpacity testID="reaction-save" accessibilityRole="button" disabled={!ready} onPress={save} style={[s.button, { backgroundColor: colors.purple, opacity: ready ? 1 : 0.45 }]}>
        <Text style={[s.buttonText, { color: colors.background }]}>Save reaction</Text>
      </TouchableOpacity>
    </View>
  );
}

const s = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 20, padding: 15, gap: 10 },
  row: { flexDirection: "row", alignItems: "center", gap: 8 },
  title: { fontSize: 15, fontFamily: "BricolageGrotesque_700Bold" },
  label: { fontSize: 10, fontWeight: "800", letterSpacing: 1.1, marginTop: 3 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  chip: { minHeight: 36, justifyContent: "center", paddingHorizontal: 11, borderRadius: 12, borderWidth: 1 },
  chipText: { fontSize: 12, fontWeight: "700" },
  input: { minHeight: 44, borderRadius: 13, paddingHorizontal: 12, paddingVertical: 11, fontSize: 13.5 },
  food: { fontSize: 16, fontWeight: "700" },
  summary: { fontSize: 13, lineHeight: 19 },
  button: { minHeight: 44, borderRadius: 999, alignItems: "center", justifyContent: "center" },
  buttonText: { fontSize: 14, fontWeight: "800" },
});
