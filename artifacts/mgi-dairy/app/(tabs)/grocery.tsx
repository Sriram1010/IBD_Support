import React, { useEffect, useState } from "react";
import { Alert, Platform, StyleSheet, Text, TextInput, TouchableOpacity, View, useColorScheme } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Feather } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AutoHideScrollView } from "@/components/AutoHideScrollView";
import { FloatingCard, useTint, withZoom } from "@/components/FloatingCard";
import { ProfileSettingsButton } from "@/components/ProfileSettingsButton";
import Colors from "@/constants/colors";
import { useDateString } from "@/hooks/useDateString";

type GroceryItem = {
  id: string;
  name: string;
  quantity: string;
  /** Monday of the week the item is for, as YYYY-MM-DD. */
  week: string;
  /** 0 = Monday … 6 = Sunday, or null for the whole week. */
  day: number | null;
  done: boolean;
};
type View_ = "day" | "week" | "all";

const STORAGE_KEY = "mgi_grocery";
const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

function mondayOf(date: string) {
  const d = new Date(`${date}T12:00`);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
const weekLabel = (week: string) => `Week of ${new Date(`${week}T12:00`).toLocaleDateString(undefined, { month: "short", day: "numeric" })}`;

function GroceryScreen() {
  const colors = useColorScheme() === "dark" ? Colors.dark : Colors.light;
  const tint = useTint();
  const insets = useSafeAreaInsets();
  const today = useDateString();
  const thisWeek = mondayOf(today);
  const todayIndex = (new Date(`${today}T12:00`).getDay() + 6) % 7;

  const [items, setItems] = useState<GroceryItem[] | null>(null);
  const [view, setView] = useState<View_>("week");
  const [selectedDay, setSelectedDay] = useState(todayIndex);
  const [showForm, setShowForm] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [quantity, setQuantity] = useState("");
  const [day, setDay] = useState<number | null>(null);

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then((raw) => setItems(raw ? JSON.parse(raw) : []))
      .catch(() => Alert.alert("Grocery list", "Your saved list could not be loaded. Please reopen the app."));
  }, []);

  // Nothing can change before the saved list has loaded, so it is never overwritten.
  const change = (update: (list: GroceryItem[]) => GroceryItem[]) => {
    setItems((list) => {
      if (!list) return list;
      const next = update(list);
      AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      return next;
    });
  };

  const openAdd = () => {
    setEditId(null); setName(""); setQuantity("");
    setDay(view === "day" ? selectedDay : null);
    setShowForm(true);
  };
  const openEdit = (item: GroceryItem) => {
    setEditId(item.id); setName(item.name); setQuantity(item.quantity); setDay(item.day);
    setShowForm(true);
  };
  const save = () => {
    if (!name.trim()) { Alert.alert("Required", "Please enter the item name."); return; }
    const values = { name: name.trim(), quantity: quantity.trim(), day };
    change((list) => editId
      ? list.map((i) => (i.id === editId ? { ...i, ...values } : i))
      : [...list, { id: `${Date.now()}`, week: thisWeek, done: false, ...values }]);
    setShowForm(false);
  };

  const all = items ?? [];
  const current = all.filter((i) => i.week === thisWeek);
  const byDay = (list: GroceryItem[], prefix = "") => [null, 0, 1, 2, 3, 4, 5, 6].map((d) => ({
    title: `${prefix}${d === null ? "Whole week" : DAYS[d]}`,
    data: list.filter((i) => i.day === d),
  }));
  const sections = (view === "day"
    ? [{ title: DAYS[selectedDay], data: current.filter((i) => i.day === selectedDay) }]
    : view === "week"
      ? byDay(current)
      : [...new Set(all.map((i) => i.week))].sort().reverse().flatMap((w) => byDay(all.filter((i) => i.week === w), `${weekLabel(w)} · `))
  ).filter((s) => s.data.length > 0);
  const shown = sections.flatMap((s) => s.data);
  const left = shown.filter((i) => !i.done).length;

  const topPad = Platform.OS === "web" ? 67 + insets.top : insets.top;
  const chip = (key: string, label: string, selected: boolean, onPress: () => void) => (
    <TouchableOpacity key={key} accessibilityRole="button" accessibilityState={{ selected }} onPress={onPress}
      style={[s.chip, { backgroundColor: selected ? colors.purple : colors.card }]}>
      <Text style={[s.chipText, { color: selected ? "#FFFFFF" : colors.textSecondary }]}>{label}</Text>
    </TouchableOpacity>
  );

  return (
    <View style={[s.container, { backgroundColor: colors.background }]}>
      <View style={[s.header, { paddingTop: topPad + 12 }]}>
        <View style={{ flex: 1 }}>
          <Text style={[s.title, { color: colors.text }]}>Grocery List</Text>
          <Text style={[s.sub, { color: colors.textSecondary }]}>{left} {left === 1 ? "item" : "items"} to buy</Text>
        </View>
        <TouchableOpacity accessibilityLabel="Add grocery item" style={[s.add, { backgroundColor: colors.purple }]} onPress={openAdd}>
          <Feather name="plus" size={18} color="#FFFFFF" />
        </TouchableOpacity>
        <ProfileSettingsButton color={colors.text} />
      </View>

      <View style={s.chips}>
        {chip("day", "Day", view === "day", () => setView("day"))}
        {chip("week", "This week", view === "week", () => setView("week"))}
        {chip("all", "Everything", view === "all", () => setView("all"))}
      </View>
      {view === "day" && (
        <View style={s.chips}>
          {DAYS.map((label, i) => chip(label, label, selectedDay === i, () => setSelectedDay(i)))}
        </View>
      )}

      <AutoHideScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 18, paddingBottom: insets.bottom + 100 }}>
        {items && sections.length === 0 && (
          <View style={[s.empty, { backgroundColor: tint("sage") }]}>
            <Feather name="shopping-bag" size={30} color={colors.text} />
            <Text style={[s.emptyTitle, { color: colors.text }]}>Nothing on this list yet</Text>
            <TouchableOpacity style={[s.primary, { backgroundColor: colors.purple }]} onPress={openAdd}>
              <Text style={s.primaryText}>Add an item</Text>
            </TouchableOpacity>
          </View>
        )}
        {sections.map((section) => (
          <View key={section.title} style={{ marginBottom: 16 }}>
            <Text style={[s.section, { color: colors.textSecondary }]}>{section.title}</Text>
            {section.data.map((item) => (
              <View key={item.id} style={[s.row, { backgroundColor: colors.card }]}>
                <TouchableOpacity accessibilityRole="checkbox" accessibilityState={{ checked: item.done }} accessibilityLabel={`Bought ${item.name}`}
                  onPress={() => change((list) => list.map((i) => (i.id === item.id ? { ...i, done: !i.done } : i)))} style={s.icon}>
                  <Feather name={item.done ? "check-square" : "square"} size={22} color={colors.text} />
                </TouchableOpacity>
                <TouchableOpacity style={{ flex: 1 }} onPress={() => openEdit(item)} accessibilityLabel={`Edit ${item.name}`}>
                  <Text style={[s.name, { color: item.done ? colors.textSecondary : colors.text, textDecorationLine: item.done ? "line-through" : "none" }]}>{item.name}</Text>
                  {!!item.quantity && <Text style={[s.sub, { color: colors.textSecondary }]}>{item.quantity}</Text>}
                </TouchableOpacity>
                <TouchableOpacity accessibilityLabel={`Delete ${item.name}`} onPress={() => change((list) => list.filter((i) => i.id !== item.id))} style={s.icon}>
                  <Feather name="trash-2" size={17} color={colors.destructive} />
                </TouchableOpacity>
              </View>
            ))}
          </View>
        ))}
      </AutoHideScrollView>

      <FloatingCard visible={showForm} onClose={() => setShowForm(false)} title={editId ? "Edit item" : "Add item"} icon="shopping-bag" tint="sage">
        <Text style={[s.label, { color: colors.textSecondary }]}>Item</Text>
        <TextInput style={[s.input, { backgroundColor: colors.inputBg, color: colors.text }]} value={name} onChangeText={setName} placeholder="e.g. Oats" placeholderTextColor={colors.placeholder} autoFocus />
        <Text style={[s.label, { color: colors.textSecondary }]}>Quantity (optional)</Text>
        <TextInput style={[s.input, { backgroundColor: colors.inputBg, color: colors.text }]} value={quantity} onChangeText={setQuantity} placeholder="e.g. 500 g" placeholderTextColor={colors.placeholder} />
        <Text style={[s.label, { color: colors.textSecondary }]}>Needed for</Text>
        <View style={s.formChips}>
          {chip("whole", "Whole week", day === null, () => setDay(null))}
          {DAYS.map((label, i) => chip(label, label, day === i, () => setDay(i)))}
        </View>
        <TouchableOpacity style={[s.primary, { backgroundColor: colors.purple }]} onPress={save}>
          <Text style={s.primaryText}>{editId ? "Save changes" : "Add to list"}</Text>
        </TouchableOpacity>
      </FloatingCard>
    </View>
  );
}

export default withZoom(GroceryScreen, true);

const s = StyleSheet.create({
  container: { flex: 1 },
  header: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 22, paddingBottom: 14 },
  title: { fontSize: 23, fontFamily: "BricolageGrotesque_700Bold", letterSpacing: -0.6 },
  sub: { fontSize: 12, marginTop: 3 },
  add: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center" },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 6, paddingHorizontal: 18, paddingBottom: 8 },
  formChips: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginBottom: 6 },
  chip: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999 },
  chipText: { fontSize: 12, fontWeight: "600" },
  empty: { alignItems: "center", borderRadius: 30, padding: 28, gap: 12 },
  emptyTitle: { fontSize: 17, fontFamily: "BricolageGrotesque_700Bold", textAlign: "center" },
  section: { fontSize: 11, fontWeight: "700", letterSpacing: 1, textTransform: "uppercase", marginBottom: 8 },
  row: { flexDirection: "row", alignItems: "center", gap: 6, borderRadius: 20, paddingVertical: 8, paddingHorizontal: 8, marginBottom: 8 },
  icon: { width: 38, height: 38, alignItems: "center", justifyContent: "center" },
  name: { fontSize: 15, fontWeight: "600" },
  label: { fontSize: 12, fontWeight: "600", marginBottom: 6 },
  input: { height: 48, borderRadius: 14, paddingHorizontal: 14, fontSize: 15, marginBottom: 14 },
  primary: { alignItems: "center", borderRadius: 999, paddingVertical: 15, paddingHorizontal: 28, marginTop: 8, alignSelf: "stretch" },
  primaryText: { color: "#FFFFFF", fontSize: 15, fontWeight: "600" },
});
