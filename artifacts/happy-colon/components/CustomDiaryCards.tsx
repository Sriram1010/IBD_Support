import React, { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, TouchableOpacity, View, useColorScheme } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";

import { FloatingCard, useTint, type CardTint } from "@/components/FloatingCard";
import { SimpleTimeInput } from "@/components/WheelPicker";
import { clockTime } from "@/components/ExerciseEntries";
import Colors from "@/constants/colors";

const STORAGE_KEY = "mgi_custom_diary";
const TINTS: CardTint[] = ["yellow", "blue", "lilac", "sage", "peach", "sand"];

interface Entry { id: string; date: string; time: string; text: string }
interface Card { id: string; name: string; entries: Entry[] }

type Step =
  | { kind: "list" }
  | { kind: "name" }
  | { kind: "entry"; entry: Entry }
  | { kind: "delete" };

const newId = () => `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

/** Diary cards the user names themselves, each holding timed notes for the day. */
export function CustomDiaryCards({ today, takenNames, tileStyles }: {
  today: string;
  /** Names of the built-in cards, which a new card cannot reuse. */
  takenNames: string[];
  tileStyles: Record<"grid" | "tile" | "icon" | "title" | "value", any>;
}) {
  const colors = useColorScheme() === "dark" ? Colors.dark : Colors.light;
  const tint = useTint();
  const [cards, setCards] = useState<Card[] | null>(null);
  // `openId` is null while a new card is being named.
  const [openId, setOpenId] = useState<string | null>(null);
  const [step, setStep] = useState<Step | null>(null);
  const [name, setName] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then((value) => setCards(value ? JSON.parse(value) : []))
      .catch(() => setCards([]));
  }, []);

  const save = (next: Card[]) => {
    setCards(next);
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  };

  const card = cards?.find((c) => c.id === openId);
  const tintOf = (id: string | null) => TINTS[Math.max(0, (cards ?? []).findIndex((c) => c.id === id)) % TINTS.length];
  const todays = (c: Card) => c.entries.filter((e) => e.date === today).sort((a, b) => a.time.localeCompare(b.time));
  const change = (entries: (list: Entry[]) => Entry[]) =>
    card && save(cards!.map((c) => (c.id === card.id ? { ...c, entries: entries(c.entries) } : c)));

  const close = () => setStep(null);
  const openName = (id: string | null, current = "") => { setOpenId(id); setName(current); setError(""); setStep({ kind: "name" }); };
  const openEntry = (entry: Entry) => { setError(""); setStep({ kind: "entry", entry }); };

  const saveName = () => {
    const typed = name.trim().replace(/\s+/g, " ");
    if (!typed) { setError("Please enter a card name."); return; }
    const taken = [...takenNames, ...(cards ?? []).filter((c) => c.id !== openId).map((c) => c.name)];
    if (taken.some((n) => n.toLowerCase() === typed.toLowerCase())) {
      setError("Card name already exists. Please give it a different name.");
      return;
    }
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    if (card) {
      save(cards!.map((c) => (c.id === card.id ? { ...c, name: typed } : c)));
      setStep({ kind: "list" });
    } else {
      save([...(cards ?? []), { id: newId(), name: typed, entries: [] }]);
      close();
    }
  };

  const saveEntry = (entry: Entry) => {
    const text = entry.text.trim();
    if (!text) { setError("Please write something to save."); return; }
    const saved = { ...entry, id: entry.id || newId(), text };
    change((list) => (entry.id ? list.map((e) => (e.id === entry.id ? saved : e)) : [...list, saved]));
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setStep({ kind: "list" });
  };

  const back = step && step.kind !== "list" && card ? () => setStep({ kind: "list" }) : undefined;
  const title = !step ? ""
    : step.kind === "name" ? (card ? "Rename card" : "New diary card")
    : step.kind === "entry" ? (step.entry.id ? "Edit entry" : "Add entry")
    : step.kind === "delete" ? "Delete card?"
    : card?.name ?? "";

  const errorText = !!error && <Text accessibilityRole="alert" style={[s.caption, { color: colors.destructive, marginTop: 10 }]}>{error}</Text>;
  const buttons = (cancel: () => void, label: string, onPress: () => void, color: string = colors.purple) => (
    <View style={s.buttons}>
      <TouchableOpacity style={[s.button, { backgroundColor: colors.inputBg }]} onPress={cancel}>
        <Text style={[s.buttonText, { color: colors.textSecondary }]}>Cancel</Text>
      </TouchableOpacity>
      <TouchableOpacity testID="custom-card-confirm" style={[s.button, { backgroundColor: color }]} onPress={onPress}>
        <Text style={[s.buttonText, { color: "#FFFFFF" }]}>{label}</Text>
      </TouchableOpacity>
    </View>
  );

  // Wait for storage, so a new card can't overwrite saved ones.
  if (!cards) return null;

  return (
    <>
      <View style={[tileStyles.grid, { marginTop: 12 }]}>
        {cards.map((c) => {
          const count = todays(c).length;
          const value = count ? `${count} today` : "Not logged";
          return (
            <Pressable key={c.id} accessibilityRole="button" accessibilityLabel={`${c.name}, ${value}, view details`}
              onPress={() => { setOpenId(c.id); setStep({ kind: "list" }); }}
              style={({ pressed }) => [tileStyles.tile, { backgroundColor: tint(tintOf(c.id)), transform: [{ scale: pressed ? 0.96 : 1 }] }]}>
              <View style={[tileStyles.icon, { backgroundColor: colors.background }]}>
                <Feather name="edit-3" size={19} color={colors.text} />
              </View>
              <View>
                <Text style={[tileStyles.title, { color: colors.text }]} numberOfLines={2}>{c.name}</Text>
                <Text style={[tileStyles.value, { color: colors.text }]}>{value}</Text>
              </View>
            </Pressable>
          );
        })}
        <Pressable testID="add-diary-card" accessibilityRole="button" accessibilityLabel="Add a diary card" onPress={() => openName(null)}
          style={[tileStyles.tile, s.addTile, { borderColor: colors.border }]}>
          <Feather name="plus" size={26} color={colors.text} />
          <Text style={[tileStyles.title, { color: colors.text }]}>Add card</Text>
        </Pressable>
      </View>

      <FloatingCard visible={!!step} onClose={close} onBack={back} title={title} icon="edit-3" tint={tintOf(openId)}>
        {step?.kind === "name" && <View>
          <Text style={[s.label, { color: colors.textSecondary }]}>Card name</Text>
          <TextInput accessibilityLabel="Card name" style={[s.input, { backgroundColor: colors.inputBg, color: colors.text }]} value={name} onChangeText={(v) => { setName(v); setError(""); }} placeholder="e.g. Mood" placeholderTextColor={colors.placeholder} maxLength={20} autoFocus />
          {errorText}
          {buttons(card ? () => setStep({ kind: "list" }) : close, card ? "Save name" : "Add card", saveName)}
        </View>}

        {step?.kind === "list" && card && <View>
          {todays(card).length === 0 && <Text style={[s.caption, s.empty, { color: colors.textSecondary }]}>Nothing logged today.</Text>}
          {todays(card).map((entry) => (
            <View key={entry.id} style={[s.row, { backgroundColor: colors.card }]}>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={[s.rowText, { color: colors.text }]}>{entry.text}</Text>
                <Text style={[s.caption, { color: colors.textSecondary }]}>{clockTime(entry.time)}</Text>
              </View>
              <TouchableOpacity accessibilityLabel={`Edit entry ${entry.text}`} hitSlop={8} onPress={() => openEntry(entry)} style={s.action}>
                <Feather name="edit-2" size={15} color={colors.text} />
              </TouchableOpacity>
              <TouchableOpacity accessibilityLabel={`Delete entry ${entry.text}`} hitSlop={8} onPress={() => change((list) => list.filter((e) => e.id !== entry.id))} style={s.action}>
                <Feather name="trash-2" size={15} color={colors.destructive} />
              </TouchableOpacity>
            </View>
          ))}
          <TouchableOpacity accessibilityRole="button" style={[s.primary, { backgroundColor: colors.purple }]}
            onPress={() => openEntry({ id: "", date: today, time: new Date().toTimeString().slice(0, 5), text: "" })}>
            <Feather name="plus" size={17} color="#FFFFFF" />
            <Text style={[s.buttonText, { color: "#FFFFFF" }]}>Add entry</Text>
          </TouchableOpacity>
          <View style={s.links}>
            <TouchableOpacity accessibilityRole="button" hitSlop={8} onPress={() => openName(card.id, card.name)}>
              <Text style={[s.link, { color: colors.text }]}>Rename card</Text>
            </TouchableOpacity>
            <TouchableOpacity accessibilityRole="button" hitSlop={8} onPress={() => setStep({ kind: "delete" })}>
              <Text style={[s.link, { color: colors.destructive }]}>Delete card</Text>
            </TouchableOpacity>
          </View>
        </View>}

        {step?.kind === "entry" && <View>
          <Text style={[s.label, { color: colors.textSecondary }]}>Entry</Text>
          <TextInput accessibilityLabel="Entry" style={[s.input, s.multiline, { backgroundColor: colors.inputBg, color: colors.text }]} value={step.entry.text} onChangeText={(text) => { setError(""); setStep({ kind: "entry", entry: { ...step.entry, text } }); }} placeholder="What do you want to note?" placeholderTextColor={colors.placeholder} multiline maxLength={500} />
          <Text style={[s.label, { color: colors.textSecondary }]}>Time</Text>
          <View style={{ flexDirection: "row" }}>
            <SimpleTimeInput value={step.entry.time} colors={colors}
              onChange={(time) => setStep((current) => (current?.kind === "entry" ? { kind: "entry", entry: { ...current.entry, time } } : current))} />
          </View>
          {errorText}
          {buttons(() => setStep({ kind: "list" }), "Save entry", () => saveEntry(step.entry))}
        </View>}

        {step?.kind === "delete" && card && <View>
          <Text style={[s.rowText, { color: colors.text }]}>“{card.name}” and everything logged in it, including earlier days, will be removed.</Text>
          {buttons(() => setStep({ kind: "list" }), "Delete", () => { save(cards.filter((c) => c.id !== card.id)); close(); }, colors.destructive)}
        </View>}
      </FloatingCard>
    </>
  );
}

const s = StyleSheet.create({
  addTile: { alignItems: "center", justifyContent: "center", gap: 10, borderWidth: 1.5, borderStyle: "dashed" },
  label: { fontSize: 12, fontWeight: "600", letterSpacing: 0.5, marginTop: 6, marginBottom: 6 },
  input: { minHeight: 46, borderRadius: 12, paddingHorizontal: 12, fontSize: 16 },
  multiline: { minHeight: 84, paddingTop: 12, textAlignVertical: "top" },
  caption: { fontSize: 12, lineHeight: 17 },
  empty: { textAlign: "center", paddingVertical: 14 },
  row: { flexDirection: "row", alignItems: "center", gap: 10, borderRadius: 20, padding: 12, marginBottom: 8 },
  rowText: { fontSize: 14, fontWeight: "600", lineHeight: 20 },
  action: { width: 28, height: 32, alignItems: "center", justifyContent: "center" },
  primary: { flexDirection: "row", gap: 8, alignItems: "center", justifyContent: "center", padding: 15, borderRadius: 999, marginTop: 6 },
  links: { flexDirection: "row", justifyContent: "space-between", paddingHorizontal: 8, marginTop: 16 },
  link: { fontSize: 13, fontWeight: "600" },
  buttons: { flexDirection: "row", gap: 12, marginTop: 16 },
  button: { flex: 1, alignItems: "center", padding: 14, borderRadius: 999 },
  buttonText: { fontSize: 15, fontWeight: "600" },
});
