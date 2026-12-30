import React, { useState } from "react";
import { Alert, Image, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View, useColorScheme } from "react-native";
import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import * as ImagePicker from "expo-image-picker";

import { BowelLights } from "@/components/BowelLights";
import { SimpleTimeInput, parse24h } from "@/components/WheelPicker";
import Colors from "@/constants/colors";
import type { BowelEntry } from "@/context/AppContext";

const LABELS = { green: "Normal", yellow: "Moderate", red: "Severe" } as const;

const useColors = () => (useColorScheme() === "dark" ? Colors.dark : Colors.light);
const dot = (colors: ReturnType<typeof useColors>, color: BowelEntry["color"]) =>
  ({ green: colors.success, yellow: colors.warning, red: colors.destructive })[color];
const clock = (time: string) => {
  if (!time) return "—";
  const { h12, min, ampm } = parse24h(time);
  return `${h12}:${String(min).padStart(2, "0")} ${ampm}`;
};

/** A blank entry for a movement happening now. */
export function newBowelEntry(): BowelEntry {
  return { id: "", time: new Date().toTimeString().slice(0, 5), color: "green", notes: "", photos: [] };
}

/** The day's bowel movements, one row each. Leave out `onEdit` for days that are read-only. */
export function BowelList({ entries, onAdd, onEdit, onDelete, onPhotos }: {
  entries: BowelEntry[];
  onAdd: () => void;
  onEdit?: (entry: BowelEntry) => void;
  onDelete: (entry: BowelEntry) => void;
  onPhotos: (photos: string[]) => void;
}) {
  const colors = useColors();
  return (
    <View>
      <View style={s.hero}>
        <Text style={[s.heroValue, { color: colors.text }]}>{entries.length}</Text>
        <Text style={[s.caption, { color: colors.textSecondary }]}>{entries.length === 1 ? "bowel movement" : "bowel movements"}</Text>
      </View>
      {entries.map((entry) => (
        <View key={entry.id} style={[s.row, { backgroundColor: colors.card }]}>
          <View style={[s.dot, { backgroundColor: dot(colors, entry.color) }]} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={[s.rowTitle, { color: colors.text }]}>{clock(entry.time)} · {LABELS[entry.color]}</Text>
            {!!entry.notes && <Text style={[s.caption, { color: colors.textSecondary }]}>{entry.notes}</Text>}
          </View>
          {entry.photos.length > 0 && (
            <TouchableOpacity accessibilityLabel="View stool photos" onPress={() => onPhotos(entry.photos)}>
              <Image source={{ uri: entry.photos[0] }} style={s.thumb} />
            </TouchableOpacity>
          )}
          {onEdit && (
            <TouchableOpacity accessibilityLabel={`Edit ${clock(entry.time)} entry`} hitSlop={8} onPress={() => onEdit(entry)} style={s.action}>
              <Feather name="edit-2" size={15} color={colors.text} />
            </TouchableOpacity>
          )}
          <TouchableOpacity accessibilityLabel={`Delete ${clock(entry.time)} entry`} hitSlop={8} onPress={() => onDelete(entry)} style={s.action}>
            <Feather name="trash-2" size={15} color={colors.destructive} />
          </TouchableOpacity>
        </View>
      ))}
      <TouchableOpacity accessibilityRole="button" style={[s.primary, { backgroundColor: colors.purple }]} onPress={onAdd}>
        <Feather name="plus" size={17} color="#FFFFFF" />
        <Text style={s.primaryText}>Add bowel movement</Text>
      </TouchableOpacity>
    </View>
  );
}

/** Add or edit one movement. */
export function BowelForm({ entry, onSave, onCancel }: { entry: BowelEntry; onSave: (entry: BowelEntry) => void; onCancel: () => void }) {
  const colors = useColors();
  const [draft, setDraft] = useState(entry);
  const change = (values: Partial<BowelEntry>) => setDraft((d) => ({ ...d, ...values }));

  const addPhotos = (uris: string[]) => setDraft((d) => ({ ...d, photos: [...d.photos, ...uris] }));
  const choosePhotos = () => {
    const pick = async (camera: boolean) => {
      const permission = camera ? await ImagePicker.requestCameraPermissionsAsync() : await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (permission.status !== "granted") { Alert.alert("Permission needed", camera ? "Camera access required." : "Library access required."); return; }
      const r = camera
        ? await ImagePicker.launchCameraAsync({ quality: 0.8 })
        : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ImagePicker.MediaTypeOptions.Images, quality: 0.8, allowsMultipleSelection: true });
      if (!r.canceled) addPhotos(r.assets.map((a) => a.uri));
    };
    Alert.alert("Add Photos", "Choose source", [
      { text: "Camera", onPress: () => pick(true) },
      { text: "Photo Library", onPress: () => pick(false) },
      { text: "Cancel", style: "cancel" },
    ]);
  };

  const label = [s.label, { color: colors.textSecondary }];
  return (
    <View>
      <Text style={label}>Bowel movement color</Text>
      <BowelLights value={draft.color} onChange={(color) => change({ color })} />
      <Text style={label}>Time</Text>
      <View style={{ flexDirection: "row" }}>
        <SimpleTimeInput value={draft.time} onChange={(time) => change({ time })} colors={colors} />
      </View>
      {!draft.time && <Text style={[s.caption, { color: colors.textSecondary, marginTop: 6 }]}>No time was recorded. Type one to add it.</Text>}
      <Text style={label}>Notes</Text>
      <TextInput accessibilityLabel="Bowel notes" style={[s.notes, { backgroundColor: colors.inputBg, color: colors.text }]} value={draft.notes} onChangeText={(notes) => change({ notes })} placeholder="Optional notes…" placeholderTextColor={colors.placeholder} multiline numberOfLines={3} maxLength={1000} />
      <Text style={label}>Stool photos</Text>
      <TouchableOpacity onPress={choosePhotos} style={[s.photoButton, { backgroundColor: colors.inputBg }]}>
        <Feather name="camera" size={18} color={colors.goldText} />
        <Text style={{ color: colors.goldText, fontSize: 14, fontWeight: "500" }}>Add stool photos</Text>
      </TouchableOpacity>
      {draft.photos.length > 0 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 10 }}>
          {draft.photos.map((uri, index) => (
            <View key={`${uri}-${index}`} style={{ marginRight: 10 }}>
              <Image source={{ uri }} style={s.preview} />
              <TouchableOpacity accessibilityLabel={`Remove photo ${index + 1}`} style={s.remove} onPress={() => change({ photos: draft.photos.filter((_, i) => i !== index) })}>
                <Feather name="x" size={11} color="#fff" />
              </TouchableOpacity>
            </View>
          ))}
        </ScrollView>
      )}
      <View style={s.buttons}>
        <TouchableOpacity style={[s.button, { backgroundColor: colors.inputBg }]} onPress={onCancel}>
          <Text style={[s.primaryText, { color: colors.textSecondary }]}>Cancel</Text>
        </TouchableOpacity>
        <TouchableOpacity testID="save-bowel-log" style={[s.button, { backgroundColor: colors.purple }]}
          onPress={() => { Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success); onSave({ ...draft, notes: draft.notes.trim() }); }}>
          <Text style={s.primaryText}>Save entry</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  hero: { alignItems: "center", paddingBottom: 14 },
  heroValue: { fontSize: 46, fontFamily: "BricolageGrotesque_700Bold", letterSpacing: -1.5 },
  caption: { fontSize: 12, lineHeight: 17 },
  row: { flexDirection: "row", alignItems: "center", gap: 10, borderRadius: 20, padding: 12, marginBottom: 8 },
  dot: { width: 16, height: 16, borderRadius: 8 },
  rowTitle: { fontSize: 14, fontWeight: "700" },
  thumb: { width: 36, height: 36, borderRadius: 10 },
  action: { width: 28, height: 32, alignItems: "center", justifyContent: "center" },
  primary: { flexDirection: "row", gap: 8, alignItems: "center", justifyContent: "center", padding: 15, borderRadius: 999, marginTop: 6 },
  primaryText: { color: "#FFFFFF", fontSize: 15, fontWeight: "600" },
  label: { fontSize: 12, fontWeight: "600", letterSpacing: 0.5, marginTop: 16, marginBottom: 6 },
  notes: { borderRadius: 14, padding: 12, fontSize: 14, minHeight: 70, textAlignVertical: "top" },
  photoButton: { flexDirection: "row", alignItems: "center", gap: 10, minHeight: 48, borderRadius: 14, paddingHorizontal: 14 },
  preview: { width: 72, height: 72, borderRadius: 10 },
  remove: { position: "absolute", top: 3, right: 3, width: 18, height: 18, borderRadius: 9, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(0,0,0,0.65)" },
  buttons: { flexDirection: "row", gap: 12, marginTop: 16 },
  button: { flex: 1, alignItems: "center", padding: 14, borderRadius: 999 },
});
