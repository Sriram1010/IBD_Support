import React, { useState, useMemo, useCallback } from "react";
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  Image, Alert, Platform, useColorScheme,
  TextInput,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import { router, useFocusEffect } from "expo-router";
import Svg, { Path, Circle, Line, Text as SvgText } from "react-native-svg";
import * as ImagePicker from "expo-image-picker";
import * as Haptics from "expo-haptics";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import Colors from "@/constants/colors";
import { FloatingCard, CardPhotos } from "@/components/FloatingCard";
import { TriggerInsights } from "@/components/TriggerInsights";
import { smoothPath } from "@/lib/smoothPath";
import { ReactionList } from "@/components/ReactionList";
import { DayTrend } from "@/components/DayTrend";
import { BowelForm, BowelList, newBowelEntry } from "@/components/BowelEntries";
import { useApp, BowelLog, BowelEntry, bowelEntries, MealEntry } from "@/context/AppContext";
import { calcSleepHours, calcSleepHoursNum } from "@/hooks/useDateString";
import { SimpleTimeInput, parse24h, to24h } from "@/components/WheelPicker";
import { AutoHideScrollView } from "@/components/AutoHideScrollView";
import { ProfileSettingsButton } from "@/components/ProfileSettingsButton";

function CalSimple24hInput({ value, onChange, colors }: { value: string; onChange: (v: string) => void; colors: any }) {
  const [text, setText] = React.useState(value || "07:00");
  React.useEffect(() => { setText(value); }, [value]);
  const tryEmit = (t: string) => {
    const m = t.match(/^(\d{1,2}):(\d{2})$/);
    if (m) {
      const h = parseInt(m[1], 10); const mn = parseInt(m[2], 10);
      if (h >= 0 && h <= 23 && mn >= 0 && mn <= 59)
        onChange(`${String(h).padStart(2, "0")}:${String(mn).padStart(2, "0")}`);
    }
  };
  return (
    <TextInput value={text} onChangeText={(t) => { setText(t); tryEmit(t); }}
      placeholder="22:00" keyboardType="numbers-and-punctuation" maxLength={5}
      style={{ flex: 1, height: 32, borderRadius: 8, paddingHorizontal: 10, fontSize: 14, fontWeight: "600" as const, backgroundColor: colors.inputBg, color: colors.text }} />
  );
}

type ViewMode = "daily" | "weekly" | "monthly" | "yearly";
type BowelColor = "red" | "yellow" | "green";
type TrendMetric = "water" | "sleep" | "stoolType" | "weight";
type TrendPeriod = ViewMode;

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MON_SUN = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const MON_SUN_LABELS = ["M", "T", "W", "T", "F", "S", "S"];
const MONTHS = ["January","February","March","April","May","June","July","August","September","October","November","December"];
const MONTHS_SHORT = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];

function toDateStr(year: number, month: number, day: number): string {
  return `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}
function getMonthDays(year: number, month: number) {
  return { firstDay: new Date(year, month, 1).getDay(), daysInMonth: new Date(year, month + 1, 0).getDate() };
}
function bowelDotColor(color: BowelColor | undefined): string {
  if (color === "red") return Colors.light.destructive;
  if (color === "yellow") return Colors.light.warning;
  if (color === "green") return Colors.light.success;
  return "transparent";
}
function addDays(dateStr: string, days: number): string {
  const d = new Date(dateStr + "T12:00");
  d.setDate(d.getDate() + days);
  return toDateStr(d.getFullYear(), d.getMonth(), d.getDate());
}
function getMondayOfWeek(todayStr: string): string {
  const d = new Date(todayStr + "T12:00");
  const dayOfWeek = d.getDay();
  const daysFromMonday = dayOfWeek === 0 ? 6 : dayOfWeek - 1;
  d.setDate(d.getDate() - daysFromMonday);
  return toDateStr(d.getFullYear(), d.getMonth(), d.getDate());
}

function getStoolTypeColor(bColor: BowelColor | undefined): string {
  if (!bColor) return Colors.light.placeholder;
  if (bColor === "green") return Colors.light.success;
  if (bColor === "yellow") return Colors.light.warning;
  return Colors.light.destructive;
}

function getProgressColor(pct: number): string {
  if (pct < 35) return Colors.light.destructive;
  if (pct < 65) return Colors.light.warning;
  if (pct < 85) return Colors.light.goldText;
  return Colors.light.success;
}

export default function CalendarScreen() {
  const colorScheme = useColorScheme();
  const colors = colorScheme === "dark" ? Colors.dark : Colors.light;
  const insets = useSafeAreaInsets();

  const today = new Date();
  const todayStr = toDateStr(today.getFullYear(), today.getMonth(), today.getDate());

  const [viewMode, setViewMode] = useState<ViewMode>("daily");
  const [viewYear, setViewYear] = useState(today.getFullYear());
  const [viewMonth, setViewMonth] = useState(today.getMonth());
  // Outside Daily, nothing is selected until a date is tapped.
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [showDaySheet, setShowDaySheet] = useState(false);
  const [sheetDate, setSheetDate] = useState(todayStr);
  const [bowelDraft, setBowelDraft] = useState<BowelEntry | null>(null);
  const [showImageViewer, setShowImageViewer] = useState<string | null>(null);
  const [viewerImages, setViewerImages] = useState<string[]>([]);
  const [viewerIndex, setViewerIndex] = useState(0);
  const [trendMetric, setTrendMetric] = useState<TrendMetric>("water");
  // Yearly starts as twelve tiles; this is true once one of them is opened.
  const [monthOpen, setMonthOpen] = useState(false);
  // An opened month in Yearly is charted exactly like Monthly.
  const trendPeriod: TrendPeriod = viewMode === "yearly" && monthOpen ? "monthly" : viewMode;

  const showCurrentMonth = () => { setViewYear(new Date().getFullYear()); setViewMonth(new Date().getMonth()); };
  // Coming back to Logs never leaves Monthly on a month browsed earlier.
  useFocusEffect(useCallback(() => {
    if (viewMode === "monthly") { showCurrentMonth(); setSelectedDate(null); }
  }, [viewMode]));
  const pickYearMonth = (month: number) => {
    setSelectedDate(null);
    setMonthOpen(!(monthOpen && month === viewMonth));
    setViewMonth(month);
  };
  // The single day on show, or null when the whole week, month or year is.
  const dayDate = viewMode === "daily" ? todayStr : selectedDate;
  const logDate = dayDate ?? todayStr;

  const [activeEditSheet, setActiveEditSheet] = useState<"water" | "sleep" | "weight" | "meals" | null>(null);
  const [editWaterAmount, setEditWaterAmount] = useState("250");
  const [editingWaterId, setEditingWaterId] = useState<string | null>(null);
  const [editSleepBed, setEditSleepBed] = useState("22:00");
  const [editSleepWake, setEditSleepWake] = useState("07:00");
  const [calSleepFmt, setCalSleepFmt] = useState<"12h" | "24h">("12h");
  const [editWeightKg, setEditWeightKg] = useState("");
  const [mealFormTime, setMealFormTime] = useState("08:00");
  const [mealFormFood, setMealFormFood] = useState("");
  const [calMealFmt, setCalMealFmt] = useState<"12h" | "24h">("12h");
  const [mealFormImages, setMealFormImages] = useState<string[]>([]);
  const [showMealAddForm, setShowMealAddForm] = useState(false);
  const [deletingMealId, setDeletingMealId] = useState<string | null>(null);
  const [editingMealId, setEditingMealId] = useState<string | null>(null);

  const {
    meals, waterEntries, sleepLogs, bowelLogs, weightLogs,
    saveBowelEntry, deleteBowelEntry,
    waterGoalMl, sleepGoalHours, weightGoalKg,
    addWaterEntry, deleteWaterEntry, updateWaterEntry,
    addSleepLog, updateSleepLog,
    saveWeightEntry,
    addMeal, updateMeal, deleteMeal,
  } = useApp();

  const bowelMap = useMemo(() => {
    const map: Record<string, BowelLog> = {};
    bowelLogs.forEach((b) => { map[b.date] = b; });
    return map;
  }, [bowelLogs]);

  const weightMap = useMemo(() => {
    const map: Record<string, number> = {};
    weightLogs.forEach((w) => { map[w.date] = w.weightKg; });
    return map;
  }, [weightLogs]);

  const openDaySheet = (date: string) => {
    setSheetDate(date);
    setBowelDraft(null);
    setShowDaySheet(true);
  };

  const handleDayTap = (date: string) => { setSelectedDate((current) => (current === date ? null : date)); };

  const openEditSheet = (type: "water" | "sleep" | "weight" | "meals") => {
    if (type === "sleep") {
      const sl = sleepLogs.find((s) => s.date === logDate);
      setEditSleepBed(sl?.bedtime ?? "22:00");
      setEditSleepWake(sl?.wakeTime ?? "07:00");
    } else if (type === "weight") {
      const wt = weightMap[logDate];
      setEditWeightKg(wt ? wt.toFixed(1) : "");
    } else if (type === "water") {
      setEditWaterAmount("250");
    } else if (type === "meals") {
      setShowMealAddForm(false);
      setEditingMealId(null);
      setMealFormTime("08:00");
      setMealFormFood("");
    }
    setDeletingMealId(null);
    setActiveEditSheet(type);
  };

  const handleAddWater = async () => {
    const ml = parseFloat(editWaterAmount) || 0;
    if (ml <= 0) return;
    if (editingWaterId) {
      await updateWaterEntry(editingWaterId, { amountMl: ml });
      setEditingWaterId(null);
    } else {
      await addWaterEntry({ date: logDate, amountMl: ml, time: new Date().toTimeString().slice(0, 5) });
    }
    setEditWaterAmount("250");
  };

  const startEditWater = (id: string, amountMl: number) => {
    setEditingWaterId(id);
    setEditWaterAmount(String(amountMl));
  };

  const handleSaveSleep = async () => {
    if (!editSleepBed || !editSleepWake) return;
    const existing = sleepLogs.find((s) => s.date === logDate);
    if (existing) {
      await updateSleepLog(existing.id, { bedtime: editSleepBed, wakeTime: editSleepWake });
    } else {
      await addSleepLog({ date: logDate, bedtime: editSleepBed, wakeTime: editSleepWake, notes: "" });
    }
    setActiveEditSheet(null);
  };

  const handleSaveWeight = async () => {
    const kg = parseFloat(editWeightKg);
    if (!kg || kg <= 0) return;
    await saveWeightEntry({ date: logDate, weightKg: kg });
    setActiveEditSheet(null);
  };

  const handleSaveMeal = async () => {
    if (!mealFormFood.trim()) return;
    if (editingMealId) {
      await updateMeal(editingMealId, { time: mealFormTime, foodDetails: mealFormFood, images: mealFormImages.length > 0 ? mealFormImages : undefined });
    } else {
      await addMeal({ date: logDate, time: mealFormTime, foodDetails: mealFormFood, images: mealFormImages.length > 0 ? mealFormImages : undefined });
    }
    setMealFormFood("");
    setMealFormTime("08:00");
    setMealFormImages([]);
    setEditingMealId(null);
    setShowMealAddForm(false);
  };

  const openEditMeal = (meal: MealEntry) => {
    setEditingMealId(meal.id);
    setMealFormTime(meal.time);
    setMealFormFood(meal.foodDetails);
    setMealFormImages(meal.images ?? (meal.imagePath ? [meal.imagePath] : []));
    setShowMealAddForm(true);
  };

  const handleAddMealPhoto = () => {
    Alert.alert("Add Photo", "Choose source", [
      {
        text: "Camera", onPress: async () => {
          const cp = await ImagePicker.requestCameraPermissionsAsync();
          if (cp.status !== "granted") { Alert.alert("Permission needed", "Camera access required."); return; }
          const r = await ImagePicker.launchCameraAsync({ quality: 0.8 });
          if (!r.canceled && r.assets[0]) setMealFormImages((p) => [...p, r.assets[0].uri]);
        },
      },
      {
        text: "Photo Library", onPress: async () => {
          const gp = await ImagePicker.requestMediaLibraryPermissionsAsync();
          if (gp.status !== "granted") { Alert.alert("Permission needed", "Library access required."); return; }
          const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ImagePicker.MediaTypeOptions.Images, quality: 0.8, allowsMultipleSelection: true });
          if (!r.canceled) setMealFormImages((p) => [...p, ...r.assets.map((a) => a.uri)]);
        },
      },
      { text: "Cancel", style: "cancel" },
    ]);
  };

  const showPhoto = (i: number) => { setViewerIndex(i); setShowImageViewer(viewerImages[i]); };
  const openPhotoViewer = (photos: string[], startIdx: number) => {
    setViewerImages(photos); setViewerIndex(startIdx); setShowImageViewer(photos[startIdx]);
  };

  const topPad = Platform.OS === "web" ? 67 + insets.top : insets.top;
  const tabBarHeight = Platform.OS === "web" ? 60 : 50;
  const bottomPad = insets.bottom + tabBarHeight + 16;

  const prevMonth = () => { setSelectedDate(null); if (viewMonth === 0) { setViewMonth(11); setViewYear((y) => y - 1); } else setViewMonth((m) => m - 1); };
  const nextMonth = () => { setSelectedDate(null); if (viewMonth === 11) { setViewMonth(0); setViewYear((y) => y + 1); } else setViewMonth((m) => m + 1); };

  const selectedMeals = meals.filter((m) => m.date === logDate);
  const selectedWater = waterEntries.filter((w) => w.date === logDate).reduce((s, w) => s + w.amountMl, 0);
  const selectedSleep = sleepLogs.find((s) => s.date === logDate);
  const selectedBowel = bowelMap[logDate];
  const selectedWeight = weightMap[logDate];
  const selectedDayPhotos = bowelMap[logDate]?.photos ?? [];

  const dayWater = waterEntries.filter((w) => w.date === logDate).sort((a, b) => (a.time ?? "").localeCompare(b.time ?? ""));
  const daySleep = selectedSleep ? calcSleepHours(selectedSleep.bedtime, selectedSleep.wakeTime) : "Not logged";
  const sleepTimes = selectedSleep ? `${selectedSleep.bedtime} to ${selectedSleep.wakeTime}` : "Sleep is logged once a day";
  const dayWeight = selectedWeight ? `${selectedWeight.toFixed(1)} kg` : "Not logged";

  // Running totals through the day, for the entries that have a time.
  const timed = trendMetric === "water"
    ? dayWater.map((w) => ({ time: w.time, amount: w.amountMl, color: colors.teal }))
    : bowelEntries(selectedBowel).map((e) => ({ time: e.time, amount: 1, color: getStoolTypeColor(e.color) }));
  const untimed = timed.filter((e) => !e.time).length;
  let running = 0;
  const dayPoints = timed.filter((e) => e.time).map((e) => ({ time: e.time!, total: (running += e.amount), color: e.color }));

  // Days still to come, and days without a sleep or weight reading, are gaps rather than zeros.
  const point = (label: string, future: boolean, value: number, pointColor: string): TrendPoint => {
    const unread = value === 0 && (trendMetric === "sleep" || trendMetric === "weight");
    return { label, value: future || unread ? null : value, pointColor };
  };

  const getTrendData = (): TrendPoint[] => {
    if (trendPeriod === "weekly") {
      const monday = getMondayOfWeek(todayStr);
      const days = Array.from({ length: 7 }, (_, i) => addDays(monday, i));
      return days.map((d, i) => {
        let value = 0;
        let pointColor = "#9CA3AF";
        if (trendMetric === "water") {
          const ml = waterEntries.filter((w) => w.date === d).reduce((s, w) => s + w.amountMl, 0);
          value = ml;
          const pct = Math.min((ml / waterGoalMl) * 100, 100);
          pointColor = ml > 0 ? getProgressColor(pct) : "#9CA3AF";
        } else if (trendMetric === "sleep") {
          const sl = sleepLogs.find((s) => s.date === d);
          value = sl ? calcSleepHoursNum(sl.bedtime, sl.wakeTime) : 0;
          const pct = Math.min((value / sleepGoalHours) * 100, 100);
          pointColor = value > 0 ? getProgressColor(pct) : "#9CA3AF";
        } else if (trendMetric === "stoolType") {
          const b = bowelMap[d];
          value = bowelEntries(b).length;
          pointColor = getStoolTypeColor(b?.color);
        } else if (trendMetric === "weight") {
          value = weightMap[d] ?? 0;
          if (value > 0 && weightGoalKg > 0) {
            const diff = Math.abs(value - weightGoalKg) / weightGoalKg;
            pointColor = getProgressColor(Math.max(0, 100 - diff * 200));
          } else { pointColor = value > 0 ? colors.tint : colors.placeholder; }
        }
        return point(MON_SUN_LABELS[i], d > todayStr, value, pointColor);
      });
    } else if (trendPeriod === "monthly") {
      const { daysInMonth } = getMonthDays(viewYear, viewMonth);
      const allDays = Array.from({ length: daysInMonth }, (_, i) => toDateStr(viewYear, viewMonth, i + 1));
      return allDays.map((d) => {
        let value = 0;
        let pointColor = "#9CA3AF";
        const dayNum = parseInt(d.slice(-2), 10);
        if (trendMetric === "water") {
          const ml = waterEntries.filter((w) => w.date === d).reduce((s, w) => s + w.amountMl, 0);
          value = ml;
          pointColor = ml > 0 ? getProgressColor(Math.min((ml / waterGoalMl) * 100, 100)) : "#9CA3AF";
        } else if (trendMetric === "sleep") {
          const sl = sleepLogs.find((s) => s.date === d);
          value = sl ? calcSleepHoursNum(sl.bedtime, sl.wakeTime) : 0;
          pointColor = value > 0 ? getProgressColor(Math.min((value / sleepGoalHours) * 100, 100)) : "#9CA3AF";
        } else if (trendMetric === "stoolType") {
          const b = bowelMap[d];
          value = bowelEntries(b).length;
          pointColor = getStoolTypeColor(b?.color);
        } else if (trendMetric === "weight") {
          value = weightMap[d] ?? 0;
          pointColor = value > 0 ? colors.tint : colors.placeholder;
        }
        const labelled = dayNum === 1 || dayNum % 5 === 0;
        return point(labelled ? String(dayNum) : "", d > todayStr, value, pointColor);
      });
    } else {
      return Array.from({ length: 12 }, (_, m) => {
        const monthStr = `${viewYear}-${String(m + 1).padStart(2, "0")}`;
        let value = 0;
        let pointColor = "#9CA3AF";
        if (trendMetric === "water") {
          const dayEntries = waterEntries.filter((w) => w.date.startsWith(monthStr));
          const total = dayEntries.reduce((s, w) => s + w.amountMl, 0);
          const daysCount = new Set(dayEntries.map((w) => w.date)).size;
          value = daysCount > 0 ? total / daysCount : 0;
          pointColor = value > 0 ? getProgressColor(Math.min((value / waterGoalMl) * 100, 100)) : "#9CA3AF";
        } else if (trendMetric === "sleep") {
          const monthSleeps = sleepLogs.filter((s) => s.date.startsWith(monthStr));
          const avg = monthSleeps.reduce((s, sl) => s + calcSleepHoursNum(sl.bedtime, sl.wakeTime), 0) / (monthSleeps.length || 1);
          value = monthSleeps.length > 0 ? avg : 0;
          pointColor = value > 0 ? getProgressColor(Math.min((value / sleepGoalHours) * 100, 100)) : "#9CA3AF";
        } else if (trendMetric === "stoolType") {
          const monthBowels = bowelLogs.filter((b) => b.date.startsWith(monthStr));
          value = monthBowels.reduce((s, b) => s + bowelEntries(b).length, 0);
          // The month takes its most severe colour.
          pointColor = getStoolTypeColor(monthBowels.some((b) => b.color === "red") ? "red" : monthBowels.some((b) => b.color === "yellow") ? "yellow" : "green");
        } else if (trendMetric === "weight") {
          const monthWeights = weightLogs.filter((w) => w.date.startsWith(monthStr));
          value = monthWeights.length > 0 ? monthWeights.reduce((s, w) => s + w.weightKg, 0) / monthWeights.length : 0;
          pointColor = value > 0 ? colors.tint : colors.placeholder;
        }
        return point(MONTHS_SHORT[m], monthStr > todayStr.slice(0, 7), value, pointColor);
      });
    }
  };

  const trendData = useMemo(() => getTrendData(), [trendMetric, trendPeriod, waterEntries, sleepLogs, bowelLogs, weightLogs, viewYear, viewMonth, waterGoalMl, sleepGoalHours, weightGoalKg, todayStr]);

  const metricColor = trendMetric === "water" ? colors.teal
    : trendMetric === "sleep" ? colors.goldText
    : trendMetric === "stoolType" ? colors.success
    : colors.tint;

  const isCount = trendMetric === "stoolType" && trendPeriod !== "daily";
  const average = trendPeriod === "yearly" ? ", daily average" : "";
  const metricUnit = isCount ? ""
    : trendMetric === "water" ? `ml${average}`
    : trendMetric === "sleep" ? `hrs${average}`
    : `kg${average}`;

  const longDate = (date: string) => new Date(date + "T12:00").toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });
  const rangeLabel = dayDate ? (dayDate === todayStr ? "Today" : longDate(dayDate))
    : trendPeriod === "weekly" ? "This week"
    : trendPeriod === "monthly" ? `${MONTHS[viewMonth]} ${viewYear}`
    : String(viewYear);

  const METRIC_LABELS: Record<TrendMetric, string> = {
    water: "Water",
    sleep: "Sleep",
    stoolType: "BM",
    weight: "Weight",
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { backgroundColor: colors.headerBg, paddingTop: topPad + 10 }]}>
        <Text style={[styles.headerTitle, { color: colors.headerText }]}>Logs</Text>
        <ProfileSettingsButton color={colors.headerText} />
      </View>

      <View style={[styles.viewTabsRow, { backgroundColor: colors.background }]}>
        <View style={[styles.viewTabs, { backgroundColor: colors.card, borderColor: colors.border }]}>
          {(["daily", "weekly", "monthly", "yearly"] as ViewMode[]).map((mode) => (
            <TouchableOpacity key={mode} style={[styles.viewTab, viewMode === mode && { backgroundColor: colors.headerBg }]} onPress={() => { setViewMode(mode); setSelectedDate(null); setMonthOpen(false); if (mode === "monthly") showCurrentMonth(); }}>
              <Text style={[styles.viewTabText, { color: viewMode === mode ? colors.headerText : colors.textSecondary }]}>{mode.charAt(0).toUpperCase() + mode.slice(1)}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      <AutoHideScrollView contentContainerStyle={{ paddingBottom: bottomPad }}>
        {viewMode === "monthly" && (
          <MonthlyView viewYear={viewYear} viewMonth={viewMonth} todayStr={todayStr} selectedDate={selectedDate} bowelMap={bowelMap} colors={colors} onPrev={prevMonth} onNext={nextMonth} onDayTap={handleDayTap} />
        )}
        {viewMode === "weekly" && (
          <WeeklyView todayStr={todayStr} selectedDate={selectedDate} bowelMap={bowelMap} colors={colors} onDayTap={handleDayTap} />
        )}
        {viewMode === "yearly" && (
          <>
            <YearlyView year={viewYear} month={monthOpen ? viewMonth : null} bowelMap={bowelMap} todayStr={todayStr} colors={colors}
              onYearChange={(y: number) => { setSelectedDate(null); setMonthOpen(false); setViewYear(y); }} onMonthTap={pickYearMonth} />
            {monthOpen && <MonthlyView viewYear={viewYear} viewMonth={viewMonth} todayStr={todayStr} selectedDate={selectedDate} bowelMap={bowelMap} colors={colors} onDayTap={handleDayTap} />}
          </>
        )}

        <TouchableOpacity style={[styles.logEntryBtn, { backgroundColor: colors.accent }, viewMode === "daily" && { marginTop: 12 }]}
          // Today is logged in the Diary; earlier days only have the sheet here.
          onPress={() => (logDate === todayStr ? router.navigate("/diary") : openDaySheet(logDate))}>
          <Feather name="plus" size={18} color={colors.onGold} />
          <Text style={[styles.logEntryBtnText, { color: colors.onGold }]}>Log Entry for {logDate === todayStr ? "Today" : logDate.slice(5).replace("-", "/")}</Text>
        </TouchableOpacity>

        {/* WELLNESS TREND */}
        <View style={[styles.trendCard, { backgroundColor: colors.card, shadowColor: colors.shadow }]}>
          <Text style={[styles.trendTitle, { color: colors.text, marginBottom: 4 }]}>Wellness Trend</Text>
          <View style={styles.rangeRow}>
            <Text testID="trend-range" style={[styles.dailySub, { color: colors.textSecondary }]}>{rangeLabel}</Text>
            {viewMode !== "daily" && (dayDate || (viewMode === "yearly" && monthOpen)) && (
              <TouchableOpacity accessibilityRole="button" onPress={() => (dayDate ? setSelectedDate(null) : setMonthOpen(false))} style={[styles.chip, { backgroundColor: colors.sectionBg }]}>
                <Text style={[styles.chipText, { color: colors.text }]}>Show whole {!dayDate ? "year" : trendPeriod === "weekly" ? "week" : "month"}</Text>
              </TouchableOpacity>
            )}
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 10 }}>
            <View style={styles.chipRow}>
              {(["water", "sleep", "stoolType", "weight"] as TrendMetric[]).map((m) => {
                const metColors: Record<TrendMetric, string> = { water: colors.teal, sleep: colors.gold, stoolType: colors.success, weight: colors.tint };
                const active = trendMetric === m;
                return (
                  <TouchableOpacity key={m} style={[styles.chip, { backgroundColor: active ? metColors[m] : colors.sectionBg }]} onPress={() => setTrendMetric(m)}>
                    <Text style={[styles.chipText, { color: active ? (m === "sleep" ? colors.onGold : "#fff") : colors.textSecondary }]}>{METRIC_LABELS[m]}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </ScrollView>
          {!dayDate ? (
            <LineChart data={trendData} color={metricColor} unit={metricUnit} colors={colors} counts={isCount} />
          ) : trendMetric === "water" || trendMetric === "stoolType" ? (
            <>
              <DayTrend points={dayPoints} color={metricColor} unit={trendMetric === "water" ? "ml" : "Count"} colors={colors} />
              {dayPoints.length === 0 && <Text style={[styles.dailySub, { color: colors.textSecondary, textAlign: "center" }]}>Nothing logged with a time on this day</Text>}
              {untimed > 0 && <Text style={[styles.dailySub, { color: colors.textSecondary, textAlign: "center" }]}>{untimed} without a time, not shown</Text>}
            </>
          ) : (
            <View style={styles.daySingle}>
              <Text style={[styles.daySingleValue, { color: colors.text }]}>{trendMetric === "sleep" ? daySleep : dayWeight}</Text>
              <Text style={[styles.dailySub, { color: colors.textSecondary }]}>{trendMetric === "sleep" ? sleepTimes : "Weight is logged once a day"}</Text>
            </View>
          )}
          {trendMetric === "stoolType" && (
            <View style={styles.legendRow}>
              <LegendDot color={colors.success} label="Normal" />
              <LegendDot color={colors.warning} label="Moderate" />
              <LegendDot color={colors.destructive} label="Severe" />
            </View>
          )}
        </View>

        {dayDate && <>
        {/* Stool Photos for selected day */}
        {selectedDayPhotos.length > 0 && (
          <View style={[styles.photoStrip, { backgroundColor: colors.card, shadowColor: colors.shadow }]}>
            <Text style={[styles.photoStripTitle, { color: colors.text }]}>
              Stool Photos · {logDate === todayStr ? "Today" : logDate.slice(5).replace("-", "/")}
            </Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 8 }}>
              {selectedDayPhotos.map((uri, idx) => (
                <TouchableOpacity key={`${uri}-${idx}`} style={styles.photoThumbWrap} onPress={() => openPhotoViewer(selectedDayPhotos, idx)}>
                  <Image source={{ uri }} style={styles.photoThumb} />
                  {selectedBowel && <View style={[styles.photoThumbDot, { backgroundColor: bowelDotColor(selectedBowel.color as BowelColor) }]} />}
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        )}

        {/* DAILY LOG */}
        <View style={[styles.dailyLogCard, { backgroundColor: colors.card, shadowColor: colors.shadow }]}>
          <Text style={[styles.trendTitle, { color: colors.text }]}>
            {logDate === todayStr ? "Today's Log" : new Date(logDate + "T12:00").toLocaleDateString(undefined, { month: "short", day: "numeric" })}
          </Text>

          {selectedBowel ? (
            <TouchableOpacity style={[styles.dailyRow, { borderBottomColor: colors.border }]} onPress={() => openDaySheet(logDate)}>
              <View style={[styles.bowelDot, { backgroundColor: bowelDotColor(selectedBowel.color) }]} />
              <View style={{ flex: 1 }}>
                <Text style={[styles.dailyLabel, { color: colors.text }]}>BM — {selectedBowel.color === "green" ? "Normal" : selectedBowel.color === "yellow" ? "Moderate" : "Severe"}</Text>
                {selectedBowel.count > 0 && <Text style={[styles.dailySub, { color: colors.textSecondary }]}>{selectedBowel.count} movement{selectedBowel.count !== 1 ? "s" : ""}</Text>}
                {!!selectedBowel.notes && <Text style={[styles.dailySub, { color: colors.textSecondary }]} numberOfLines={2}>{selectedBowel.notes}</Text>}
              </View>
              <Feather name="chevron-right" size={15} color={colors.placeholder} />
            </TouchableOpacity>
          ) : (
            <TouchableOpacity style={[styles.dailyRowEmpty, { borderColor: colors.border }]} onPress={() => openDaySheet(logDate)}>
              <Feather name="plus-circle" size={14} color={colors.placeholder} />
              <Text style={[styles.dailyEmptyText, { color: colors.placeholder }]}>Log bowel movement</Text>
            </TouchableOpacity>
          )}

          {selectedMeals.length > 0 ? (
            <TouchableOpacity style={[styles.dailyRow, { borderBottomColor: colors.border }]} onPress={() => openEditSheet("meals")}>
              <Feather name="coffee" size={16} color={colors.tint} />
              <View style={{ flex: 1, marginLeft: 10 }}>
                <Text style={[styles.dailyLabel, { color: colors.text }]}>Meals — {selectedMeals.length} logged</Text>
                <Text style={[styles.dailySub, { color: colors.textSecondary }]} numberOfLines={1}>{selectedMeals.map((m) => m.foodDetails).join(" · ")}</Text>
              </View>
              <Feather name="chevron-right" size={15} color={colors.placeholder} />
            </TouchableOpacity>
          ) : (
            <TouchableOpacity style={[styles.dailyRowEmpty, { borderColor: colors.border }]} onPress={() => openEditSheet("meals")}>
              <Feather name="coffee" size={14} color={colors.placeholder} />
              <Text style={[styles.dailyEmptyText, { color: colors.placeholder }]}>No meals logged — tap to add</Text>
            </TouchableOpacity>
          )}

          {selectedWater > 0 ? (
            <TouchableOpacity style={[styles.dailyRow, { borderBottomColor: colors.border }]} onPress={() => openEditSheet("water")}>
              <Feather name="droplet" size={16} color={colors.teal} />
              <Text style={[styles.dailyLabel, { color: colors.text, marginLeft: 10, flex: 1 }]}>Water — {selectedWater} ml</Text>
              <Feather name="chevron-right" size={15} color={colors.placeholder} />
            </TouchableOpacity>
          ) : (
            <TouchableOpacity style={[styles.dailyRowEmpty, { borderColor: colors.border }]} onPress={() => openEditSheet("water")}>
              <Feather name="droplet" size={14} color={colors.placeholder} />
              <Text style={[styles.dailyEmptyText, { color: colors.placeholder }]}>No water logged — tap to add</Text>
            </TouchableOpacity>
          )}

          {selectedSleep ? (
            <TouchableOpacity style={[styles.dailyRow, { borderBottomColor: colors.border }]} onPress={() => openEditSheet("sleep")}>
              <Feather name="moon" size={16} color={colors.goldText} />
              <Text style={[styles.dailyLabel, { color: colors.text, marginLeft: 10, flex: 1 }]}>Sleep — {calcSleepHours(selectedSleep.bedtime, selectedSleep.wakeTime)}</Text>
              <Feather name="chevron-right" size={15} color={colors.placeholder} />
            </TouchableOpacity>
          ) : (
            <TouchableOpacity style={[styles.dailyRowEmpty, { borderColor: colors.border }]} onPress={() => openEditSheet("sleep")}>
              <Feather name="moon" size={14} color={colors.placeholder} />
              <Text style={[styles.dailyEmptyText, { color: colors.placeholder }]}>No sleep logged — tap to add</Text>
            </TouchableOpacity>
          )}

          {selectedWeight ? (
            <TouchableOpacity style={[styles.dailyRow, { borderBottomColor: colors.border }]} onPress={() => openEditSheet("weight")}>
              <Feather name="trending-up" size={16} color={colors.tint} />
              <Text style={[styles.dailyLabel, { color: colors.text, marginLeft: 10, flex: 1 }]}>Weight — {selectedWeight.toFixed(1)} kg</Text>
              <Feather name="chevron-right" size={15} color={colors.placeholder} />
            </TouchableOpacity>
          ) : (
            <TouchableOpacity style={[styles.dailyRowEmpty, { borderColor: colors.border }]} onPress={() => openEditSheet("weight")}>
              <Feather name="trending-up" size={14} color={colors.placeholder} />
              <Text style={[styles.dailyEmptyText, { color: colors.placeholder }]}>No weight logged — tap to add</Text>
            </TouchableOpacity>
          )}
          <ReactionList date={logDate} colors={colors} />
        </View>
        <TriggerInsights colors={colors} />
        </>}
      </AutoHideScrollView>

      {/* DAY SHEET */}
      <FloatingCard
        visible={showDaySheet}
        onClose={() => { setShowImageViewer(null); setBowelDraft(null); setShowDaySheet(false); }}
        onBack={showImageViewer ? () => setShowImageViewer(null) : bowelDraft ? () => setBowelDraft(null) : undefined}
        title={showImageViewer ? "Photos" : bowelDraft ? (bowelDraft.id ? "Edit entry" : "Add entry") : new Date(sheetDate + "T12:00").toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" })}
        icon="calendar"
        tint="sand"
      >
        {showImageViewer ? <CardPhotos photos={viewerImages} index={viewerIndex} onIndex={showPhoto} /> : <>
          {bowelDraft ? (
            <BowelForm entry={bowelDraft} onCancel={() => setBowelDraft(null)}
              onSave={(entry) => { saveBowelEntry(sheetDate, entry); setBowelDraft(null); }} />
          ) : (
            // As with water, only today's entries can be edited.
            <BowelList
              entries={bowelEntries(bowelMap[sheetDate])}
              onAdd={() => setBowelDraft({ ...newBowelEntry(), ...(sheetDate === todayStr ? {} : { time: "" }) })}
              onEdit={sheetDate === todayStr ? setBowelDraft : undefined}
              onDelete={(entry) => deleteBowelEntry(sheetDate, entry.id)}
              onPhotos={(photos) => openPhotoViewer(photos, 0)}
            />
          )}
        </>}
      </FloatingCard>

      {/* EDIT SHEET — water / sleep / weight / meals */}
      <FloatingCard
        visible={activeEditSheet !== null}
        onClose={() => setActiveEditSheet(null)}
        title={`${activeEditSheet === "water" ? "Water" : activeEditSheet === "sleep" ? "Sleep" : activeEditSheet === "weight" ? "Weight" : "Meals"} · ${new Date(logDate + "T12:00").toLocaleDateString(undefined, { month: "short", day: "numeric" })}`}
        icon={activeEditSheet === "water" ? "droplet" : activeEditSheet === "sleep" ? "moon" : activeEditSheet === "weight" ? "trending-up" : "coffee"}
        tint={activeEditSheet === "water" ? "blue" : activeEditSheet === "sleep" ? "lilac" : activeEditSheet === "weight" ? "sage" : "yellow"}
      >
                  {/* WATER */}
                  {activeEditSheet === "water" && (
                    <View>
                      {waterEntries.filter((w) => w.date === logDate).length > 0 && (
                        <View style={{ marginBottom: 16 }}>
                          <Text style={[styles.fieldLabel, { color: colors.textSecondary, marginBottom: 8 }]}>LOGGED ENTRIES</Text>
                          {waterEntries.filter((w) => w.date === logDate).map((w) => (
                            <View key={w.id} style={[styles.dailyRow, { backgroundColor: editingWaterId === w.id ? "#1B8A7B22" : colors.sectionBg, marginBottom: 6, borderWidth: editingWaterId === w.id ? 1 : 0, borderColor: colors.teal }]}>
                              <Feather name="droplet" size={14} color={colors.teal} />
                              <Text style={[styles.dailyLabel, { color: colors.text, marginLeft: 8, flex: 1 }]}>{w.amountMl} ml{w.time ? `  ·  ${w.time}` : ""}</Text>
                              {logDate === todayStr && (
                                <TouchableOpacity onPress={() => startEditWater(w.id, w.amountMl)} style={{ padding: 6 }}>
                                <Feather name="edit-2" size={14} color={colors.tint} />
                              </TouchableOpacity>
                              )}
                              <TouchableOpacity onPress={() => { if (editingWaterId === w.id) setEditingWaterId(null); deleteWaterEntry(w.id); }} style={{ padding: 6 }}>
                                <Feather name="trash-2" size={14} color="#EF4444" />
                              </TouchableOpacity>
                            </View>
                          ))}
                          <Text style={[styles.dailySub, { color: colors.teal, textAlign: "right", marginBottom: 8 }]}>
                            Total: {waterEntries.filter((w) => w.date === logDate).reduce((s, w) => s + w.amountMl, 0)} ml
                          </Text>
                        </View>
                      )}
                      <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>{editingWaterId ? "EDIT ENTRY (ml)" : "ADD WATER (ml)"}</Text>
                      <View style={[styles.countRow, { backgroundColor: colors.sectionBg }]}>
                        <TouchableOpacity style={[styles.countBtn, { backgroundColor: colors.border }]} onPress={() => setEditWaterAmount((v) => String(Math.max(50, (parseFloat(v) || 0) - 50)))}>
                          <Feather name="minus" size={18} color={colors.text} />
                        </TouchableOpacity>
                        <TextInput style={[styles.countInput, { color: colors.text }]} value={editWaterAmount} onChangeText={setEditWaterAmount} keyboardType="numeric" maxLength={5} />
                        <TouchableOpacity style={[styles.countBtn, { backgroundColor: colors.purple }]} onPress={() => setEditWaterAmount((v) => String((parseFloat(v) || 0) + 50))}>
                          <Feather name="plus" size={18} color="#fff" />
                        </TouchableOpacity>
                        <Text style={[styles.countLabel, { color: colors.textSecondary }]}>ml</Text>
                      </View>
                      <View style={{ flexDirection: "row", gap: 8, marginBottom: 8, flexWrap: "wrap" }}>
                        {[150, 200, 250, 350, 500].map((ml) => (
                          <TouchableOpacity key={ml} onPress={() => setEditWaterAmount(String(ml))} style={[styles.chip, { backgroundColor: editWaterAmount === String(ml) ? colors.purple : colors.sectionBg }]}>
                            <Text style={[styles.chipText, { color: editWaterAmount === String(ml) ? "#fff" : colors.textSecondary }]}>{ml} ml</Text>
                          </TouchableOpacity>
                        ))}
                      </View>
                      <View style={{ flexDirection: "row", gap: 8 }}>
                        {editingWaterId && (
                          <TouchableOpacity style={[styles.cancelBtn, { backgroundColor: colors.sectionBg, flex: 1 }]} onPress={() => { setEditingWaterId(null); setEditWaterAmount("250"); }}>
                            <Text style={[styles.cancelText, { color: colors.textSecondary }]}>Cancel Edit</Text>
                          </TouchableOpacity>
                        )}
                        <TouchableOpacity style={[styles.saveBtn, { backgroundColor: colors.purple, flex: 1 }]} onPress={handleAddWater}>
                          <Text style={styles.saveText}>{editingWaterId ? "Update Entry" : "Add Entry"}</Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  )}

                  {/* SLEEP */}
                  {activeEditSheet === "sleep" && (
                    <View>
                      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 12 }}>
                        <Text style={[styles.fieldLabel, { color: colors.textSecondary, marginBottom: 0 }]}>TIME FORMAT</Text>
                        <View style={[styles.toggleGroup, { borderColor: colors.border, borderWidth: 1 }]}>
                          <TouchableOpacity style={[styles.toggleBtn, calSleepFmt === "12h" && { backgroundColor: colors.purple }]} onPress={() => setCalSleepFmt("12h")}>
                            <Text style={[styles.toggleBtnText, { color: calSleepFmt === "12h" ? "#fff" : colors.textSecondary }]}>12 HR</Text>
                          </TouchableOpacity>
                          <TouchableOpacity style={[styles.toggleBtn, calSleepFmt === "24h" && { backgroundColor: colors.purple }]} onPress={() => setCalSleepFmt("24h")}>
                            <Text style={[styles.toggleBtnText, { color: calSleepFmt === "24h" ? "#fff" : colors.textSecondary }]}>24 HR</Text>
                          </TouchableOpacity>
                        </View>
                      </View>
                      <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>BEDTIME</Text>
                      <View style={{ flexDirection: "row", alignItems: "center", marginBottom: 12 }}>
                        <Feather name="moon" size={16} color={colors.goldText} style={{ marginRight: 10 }} />
                        {calSleepFmt === "12h"
                          ? <SimpleTimeInput value={editSleepBed} onChange={setEditSleepBed} colors={colors} />
                          : <CalSimple24hInput value={editSleepBed} onChange={setEditSleepBed} colors={colors} />}
                      </View>
                      <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>WAKE TIME</Text>
                      <View style={{ flexDirection: "row", alignItems: "center", marginBottom: 8 }}>
                        <Feather name="sun" size={16} color="#F97316" style={{ marginRight: 10 }} />
                        {calSleepFmt === "12h"
                          ? <SimpleTimeInput value={editSleepWake} onChange={setEditSleepWake} colors={colors} />
                          : <CalSimple24hInput value={editSleepWake} onChange={setEditSleepWake} colors={colors} />}
                      </View>
                      {editSleepBed && editSleepWake && (
                        <Text style={[styles.dailySub, { color: colors.teal, marginBottom: 12 }]}>
                          Duration: {calcSleepHours(editSleepBed, editSleepWake)}
                        </Text>
                      )}
                      <TouchableOpacity style={[styles.saveBtn, { backgroundColor: colors.purple }]} onPress={handleSaveSleep}>
                        <Text style={styles.saveText}>Save Sleep</Text>
                      </TouchableOpacity>
                    </View>
                  )}

                  {/* WEIGHT */}
                  {activeEditSheet === "weight" && (
                    <View>
                      <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>WEIGHT (kg)</Text>
                      <View style={[styles.countRow, { backgroundColor: colors.sectionBg }]}>
                        <TouchableOpacity style={[styles.countBtn, { backgroundColor: colors.border }]} onPress={() => setEditWeightKg((v) => { const n = parseFloat(v) || 0; return n > 0.1 ? (n - 0.1).toFixed(1) : v; })}>
                          <Feather name="minus" size={18} color={colors.text} />
                        </TouchableOpacity>
                        <TextInput style={[styles.countInput, { color: colors.text }]} value={editWeightKg} onChangeText={setEditWeightKg} keyboardType="decimal-pad" maxLength={6} placeholder="70.0" placeholderTextColor={colors.placeholder} />
                        <TouchableOpacity style={[styles.countBtn, { backgroundColor: colors.purple }]} onPress={() => setEditWeightKg((v) => { const n = parseFloat(v) || 0; return (n + 0.1).toFixed(1); })}>
                          <Feather name="plus" size={18} color="#fff" />
                        </TouchableOpacity>
                        <Text style={[styles.countLabel, { color: colors.textSecondary }]}>kg</Text>
                      </View>
                      <TouchableOpacity style={[styles.saveBtn, { backgroundColor: colors.purple }]} onPress={handleSaveWeight}>
                        <Text style={styles.saveText}>Save Weight</Text>
                      </TouchableOpacity>
                    </View>
                  )}

                  {/* MEALS */}
                  {activeEditSheet === "meals" && (
                    <View>
                      {meals.filter((m) => m.date === logDate).length === 0 && !showMealAddForm && (
                        <View style={{ alignItems: "center", paddingVertical: 16 }}>
                          <Feather name="coffee" size={28} color={colors.placeholder} />
                          <Text style={[styles.dailySub, { color: colors.placeholder, marginTop: 8 }]}>No meals logged for this day</Text>
                        </View>
                      )}
                      {meals.filter((m) => m.date === logDate).sort((a, b) => a.time.localeCompare(b.time)).map((meal) => (
                        <View key={meal.id} style={[styles.dailyRow, { backgroundColor: colors.sectionBg, marginBottom: 6, alignItems: "flex-start" }]}>
                          <View style={{ flex: 1 }}>
                            <Text style={[styles.dailySub, { color: colors.textSecondary }]}>{meal.time}</Text>
                            <Text style={[styles.dailyLabel, { color: colors.text }]} numberOfLines={2}>{meal.foodDetails}</Text>
                          </View>
                          <TouchableOpacity onPress={() => openEditMeal(meal)} style={{ padding: 6 }}>
                            <Feather name="edit-2" size={14} color={colors.tint} />
                          </TouchableOpacity>
                          <TouchableOpacity accessibilityLabel={deletingMealId === meal.id ? "Confirm delete meal" : "Delete meal"} style={{ padding: 6 }}
                            // A second tap confirms.
                            onPress={() => { if (deletingMealId === meal.id) { deleteMeal(meal.id); setDeletingMealId(null); } else setDeletingMealId(meal.id); }}>
                            {deletingMealId === meal.id ? <Text style={[styles.dailySub, { color: "#EF4444", fontWeight: "700" }]}>Delete?</Text> : <Feather name="trash-2" size={14} color="#EF4444" />}
                          </TouchableOpacity>
                        </View>
                      ))}
                      {!showMealAddForm && (
                        <TouchableOpacity style={[styles.photoAddBtn, { backgroundColor: colors.sectionBg, borderColor: colors.border, marginTop: 8 }]} onPress={() => { setShowMealAddForm(true); setEditingMealId(null); setMealFormFood(""); setMealFormTime("08:00"); }}>
                          <Feather name="plus" size={16} color={colors.tint} />
                          <Text style={[styles.photoAddText, { color: colors.tint }]}>Add Meal</Text>
                        </TouchableOpacity>
                      )}
                      {showMealAddForm && (
                        <View style={{ marginTop: 12 }}>
                          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 10 }}>
                            <Text style={[styles.fieldLabel, { color: colors.textSecondary, marginBottom: 0 }]}>{editingMealId ? "EDIT MEAL" : "NEW MEAL"}</Text>
                            <View style={[styles.toggleGroup, { borderColor: colors.border, borderWidth: 1 }]}>
                              <TouchableOpacity style={[styles.toggleBtn, calMealFmt === "12h" && { backgroundColor: colors.purple }]} onPress={() => setCalMealFmt("12h")}>
                                <Text style={[styles.toggleBtnText, { color: calMealFmt === "12h" ? "#fff" : colors.textSecondary }]}>12h</Text>
                              </TouchableOpacity>
                              <TouchableOpacity style={[styles.toggleBtn, calMealFmt === "24h" && { backgroundColor: colors.purple }]} onPress={() => setCalMealFmt("24h")}>
                                <Text style={[styles.toggleBtnText, { color: calMealFmt === "24h" ? "#fff" : colors.textSecondary }]}>24h</Text>
                              </TouchableOpacity>
                            </View>
                          </View>
                          <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>MEAL TIME</Text>
                          <View style={[styles.modalTimeRow, { marginBottom: 10 }]}>
                            {calMealFmt === "12h"
                              ? <SimpleTimeInput value={mealFormTime} onChange={setMealFormTime} colors={colors} />
                              : <CalSimple24hInput value={mealFormTime} onChange={setMealFormTime} colors={colors} />}
                          </View>
                          <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>FOOD DETAILS</Text>
                          <View style={[{ backgroundColor: colors.sectionBg, borderRadius: 12, padding: 12, marginBottom: 10 }]}>
                            <TextInput
                              style={[{ color: colors.text, fontSize: 14, minHeight: 60 }]}
                              value={mealFormFood}
                              onChangeText={setMealFormFood}
                              placeholder="Food details…"
                              placeholderTextColor={colors.placeholder}
                              multiline
                            />
                          </View>
                          <TouchableOpacity style={[styles.photoAddBtn, { backgroundColor: colors.sectionBg, borderColor: colors.border, marginBottom: 8 }]} onPress={handleAddMealPhoto}>
                            <Feather name="camera" size={16} color={colors.goldText} />
                            <Text style={[styles.photoAddText, { color: colors.goldText }]}>Add Food Photo</Text>
                          </TouchableOpacity>
                          {mealFormImages.length > 0 && (
                            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 10 }}>
                              {mealFormImages.map((uri, idx) => (
                                <View key={`${uri}-${idx}`} style={{ marginRight: 8 }}>
                                  <Image source={{ uri }} style={styles.bigPhotoThumb} />
                                  <TouchableOpacity style={styles.photoDeleteBtn} onPress={() => setMealFormImages((p) => p.filter((_, i) => i !== idx))}>
                                    <Feather name="x" size={12} color="#fff" />
                                  </TouchableOpacity>
                                </View>
                              ))}
                            </ScrollView>
                          )}
                          <View style={{ flexDirection: "row", gap: 8 }}>
                            <TouchableOpacity style={[styles.cancelBtn, { backgroundColor: colors.sectionBg, flex: 1 }]} onPress={() => { setShowMealAddForm(false); setEditingMealId(null); setMealFormImages([]); }}>
                              <Text style={[styles.cancelText, { color: colors.textSecondary }]}>Cancel</Text>
                            </TouchableOpacity>
                            <TouchableOpacity style={[styles.saveBtn, { backgroundColor: colors.purple, flex: 1 }]} onPress={handleSaveMeal}>
                              <Text style={styles.saveText}>{editingMealId ? "Update" : "Add"}</Text>
                            </TouchableOpacity>
                          </View>
                        </View>
                      )}
                    </View>
                  )}

      </FloatingCard>

      {/* PHOTOS opened from the page itself */}
      <FloatingCard visible={!!showImageViewer && !showDaySheet} onClose={() => setShowImageViewer(null)} title="Photos" icon="image" tint="sand">
        <CardPhotos photos={viewerImages} index={viewerIndex} onIndex={showPhoto} />
      </FloatingCard>
    </View>
  );
}

function LegendDot({ color, label }: { color: string; label: string }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
      <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: color }} />
      <Text style={{ fontSize: 10, color: "#6B7280" }}>{label}</Text>
    </View>
  );
}

type TrendPoint = { label: string; value: number | null; pointColor: string };

function LineChart({ data, color, unit, colors, counts }: { data: TrendPoint[]; color: string; unit: string; colors: any; counts?: boolean }) {
  const padL = 36; const padR = 16; const padT = 14; const padB = 28;
  const H = 130;
  const plotW = 252;
  const radius = data.length > 12 ? 2.5 : 4;
  const W = padL + plotW + padR;
  const plotH = H - padT - padB;
  const maxVal = Math.max(...data.map((d) => d.value ?? 0), 1);
  const pts = data.map((d, i) => ({
    x: padL + (i / Math.max(data.length - 1, 1)) * plotW,
    y: padT + plotH - ((d.value ?? 0) / maxVal) * plotH,
    label: d.label, value: d.value, pointColor: d.pointColor,
  }));
  const read = pts.filter((p) => p.value !== null);
  // Counts only have whole-number gridlines.
  const step = Math.ceil(maxVal / 4);
  const tickValues = counts
    ? Array.from({ length: Math.floor(maxVal / step) + 1 }, (_, i) => i * step)
    : [0, maxVal / 2, maxVal];
  const yTicks = tickValues.map((v) => ({
    y: padT + plotH - (v / maxVal) * plotH,
    label: counts ? String(v) : maxVal > 999 ? (v === 0 ? "0" : `${+(v / 1000).toFixed(1)}k`) : v.toFixed(maxVal < 5 ? 1 : 0),
  }));
  const chartEl = (
    <Svg width={W} height={H}>
      {yTicks.map((t, i) => (
        <React.Fragment key={i}>
          <Line x1={padL} y1={t.y} x2={W - padR} y2={t.y} stroke={colors.border ?? "#E5E5E5"} strokeWidth={0.5} strokeDasharray="3,3" />
          <SvgText x={padL - 4} y={t.y + 4} fontSize={8} fill={colors.textSecondary ?? "#888"} textAnchor="end">{t.label}</SvgText>
        </React.Fragment>
      ))}
      {read.length > 1 && <Path d={smoothPath(read)} fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" />}
      {pts.map((p, i) => (
        <React.Fragment key={i}>
          {p.value !== null && <Circle cx={p.x} cy={p.y} r={radius} fill={p.value > 0 ? p.pointColor : colors.border ?? "#E5E5E5"} />}
          <SvgText x={p.x} y={H - 8} fontSize={8} fill={colors.textSecondary ?? "#888"} textAnchor="middle">{p.label}</SvgText>
        </React.Fragment>
      ))}
    </Svg>
  );
  return (
    <View style={{ marginTop: 8 }}>
      <View style={{ alignItems: "center" }}>{chartEl}</View>
      {!!unit && <Text style={{ fontSize: 10, color: colors.placeholder, marginTop: 4, textAlign: "center" }}>{unit}</Text>}
    </View>
  );
}

function MonthlyView({ viewYear, viewMonth, todayStr, selectedDate, bowelMap, colors, onPrev, onNext, onDayTap }: any) {
  const { firstDay, daysInMonth } = getMonthDays(viewYear, viewMonth);
  const cells: (number | null)[] = Array(firstDay).fill(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);
  return (
    <View style={[styles.calCard, { backgroundColor: colors.card }]}>
      <View style={styles.monthNav}>
        {onPrev && <TouchableOpacity testID="month-prev" accessibilityLabel="Previous month" onPress={onPrev} style={styles.navBtn}><Feather name="chevron-left" size={22} color={colors.tint} /></TouchableOpacity>}
        <Text style={[styles.monthLabel, { color: colors.text, flex: 1, textAlign: "center" }]}>{MONTHS[viewMonth]} {viewYear}</Text>
        {onNext && <TouchableOpacity accessibilityLabel="Next month" onPress={onNext} style={styles.navBtn}><Feather name="chevron-right" size={22} color={colors.tint} /></TouchableOpacity>}
      </View>
      <View style={styles.weekdaysRow}>
        {WEEKDAYS.map((d) => <Text key={d} style={[styles.weekday, { color: colors.textSecondary }]}>{d}</Text>)}
      </View>
      <View style={styles.grid}>
        {cells.map((day, idx) => {
          if (day === null) return <View key={`e${idx}`} style={styles.cell} />;
          const dateStr = toDateStr(viewYear, viewMonth, day);
          const isSelected = dateStr === selectedDate;
          const isToday = dateStr === todayStr;
          const bowel = bowelMap[dateStr];
          const dotColor = bowelDotColor(bowel?.color);
          return (
            <TouchableOpacity key={dateStr}
              style={[styles.cell,
                isToday && !isSelected && { backgroundColor: colors.tealLight, borderRadius: 20 },
                isSelected && { backgroundColor: colors.teal, borderRadius: 20 }]}
              onPress={() => onDayTap(dateStr)}>
              <Text style={[styles.dayText, { color: isSelected ? "#fff" : isToday ? colors.teal : colors.text }, isToday && { fontWeight: "700" as const }]}>{day}</Text>
              {bowel ? <View style={[styles.dot, { backgroundColor: dotColor }]} /> : null}
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

function WeeklyView({ todayStr, selectedDate, bowelMap, colors, onDayTap }: any) {
  const monday = getMondayOfWeek(todayStr);
  const days = Array.from({ length: 7 }, (_, i) => addDays(monday, i));
  return (
    <View style={[styles.calCard, { backgroundColor: colors.card }]}>
      <Text style={[styles.monthLabel, { color: colors.text, marginBottom: 16 }]}>This Week</Text>
      <View style={styles.weekStrip}>
        {days.map((dateStr, i) => {
          const isToday = dateStr === todayStr;
          const isSelected = dateStr === selectedDate;
          const bowel = bowelMap[dateStr];
          const dotColor = bowelDotColor(bowel?.color);
          const day = parseInt(dateStr.slice(-2), 10);
          return (
            <TouchableOpacity key={dateStr}
              style={[styles.weekDay,
                isToday && !isSelected && { backgroundColor: colors.tealLight, borderRadius: 12 },
                isSelected && { backgroundColor: colors.teal, borderRadius: 12 }]}
              onPress={() => onDayTap(dateStr)}>
              <Text style={[styles.weekDayName, { color: isSelected || isToday ? (isSelected ? "#fff" : colors.teal) : colors.textSecondary }]}>{MON_SUN[i].slice(0, 3)}</Text>
              <Text style={[styles.weekDayNum, { color: isSelected ? "#fff" : isToday ? colors.teal : colors.text }, isToday && !isSelected && { fontWeight: "700" as const }]}>{day}</Text>
              <View style={[styles.weekDot, { backgroundColor: bowel ? dotColor : "transparent" }]} />
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

function YearlyView({ year, month, bowelMap, todayStr, colors, onYearChange, onMonthTap }: any) {
  return (
    <View>
      <View style={styles.yearNav}>
        <TouchableOpacity accessibilityLabel="Previous year" onPress={() => onYearChange(year - 1)} style={styles.navBtn}><Feather name="chevron-left" size={22} color={colors.tint} /></TouchableOpacity>
        <Text style={[styles.monthLabel, { color: colors.text }]}>{year}</Text>
        <TouchableOpacity accessibilityLabel="Next year" onPress={() => onYearChange(year + 1)} style={styles.navBtn}><Feather name="chevron-right" size={22} color={colors.tint} /></TouchableOpacity>
      </View>
      <View style={styles.monthTiles}>
        {MONTHS_SHORT.map((label, m) => {
          const key = `${year}-${String(m + 1).padStart(2, "0")}`;
          const isOpen = m === month;
          const isCurrent = todayStr.startsWith(key);
          // The dot shows the month's most severe bowel colour.
          const found: BowelColor[] = Object.keys(bowelMap).filter((date) => date.startsWith(key)).map((date) => bowelMap[date].color);
          const worst = found.includes("red") ? "red" : found.includes("yellow") ? "yellow" : found[0];
          return (
            <TouchableOpacity key={label} testID={`month-tile-${m + 1}`} accessibilityRole="button" accessibilityLabel={`${MONTHS[m]} ${year}`} accessibilityState={{ selected: isOpen }} aria-selected={isOpen}
              style={[styles.monthTile, { backgroundColor: isOpen ? colors.teal : isCurrent ? colors.tealLight : colors.card }]}
              onPress={() => onMonthTap(m)}>
              <Text style={[styles.monthTileText, { color: isOpen ? "#fff" : isCurrent ? colors.teal : colors.text }]}>{label}</Text>
              <View style={[styles.weekDot, { backgroundColor: worst ? bowelDotColor(worst) : "transparent" }]} />
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { paddingHorizontal: 22, paddingBottom: 15, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  headerTitle: { fontSize: 23, fontFamily: "BricolageGrotesque_700Bold", letterSpacing: -0.6 },
  viewTabsRow: { paddingHorizontal: 20, paddingTop: 15, paddingBottom: 2 },
  viewTabs: { flexDirection: "row", borderRadius: 11, padding: 3, borderWidth: 1 },
  viewTab: { flex: 1, paddingVertical: 8, borderRadius: 8, alignItems: "center" },
  viewTabText: { fontSize: 13, fontWeight: "600" as const },
  calCard: { marginHorizontal: 20, marginTop: 14, marginBottom: 18, borderRadius: 13, padding: 17 },
  monthNav: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 16 },
  navBtn: { padding: 8 },
  monthLabel: { fontSize: 18, fontWeight: "600" as const },
  weekdaysRow: { flexDirection: "row", marginBottom: 8 },
  weekday: { flex: 1, textAlign: "center", fontSize: 12, fontWeight: "500" as const },
  grid: { flexDirection: "row", flexWrap: "wrap" },
  cell: { width: `${100 / 7}%`, aspectRatio: 1, alignItems: "center", justifyContent: "center" },
  dayText: { fontSize: 14 },
  dot: { width: 5, height: 5, borderRadius: 3, marginTop: 1 },
  weekStrip: { flexDirection: "row", justifyContent: "space-between" },
  weekDay: { flex: 1, alignItems: "center", padding: 8 },
  weekDayName: { fontSize: 11, fontWeight: "500" as const, marginBottom: 4 },
  weekDayNum: { fontSize: 16, fontWeight: "700" as const },
  weekDot: { width: 6, height: 6, borderRadius: 3, marginTop: 4 },
  monthTiles: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", rowGap: 8, marginHorizontal: 20, marginBottom: 14 },
  monthTile: { width: "15.2%", alignItems: "center", paddingTop: 12, paddingBottom: 7, borderRadius: 14, gap: 4 },
  monthTileText: { fontSize: 13, fontWeight: "700" as const },
  yearNav: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 16, paddingVertical: 12 },
  logEntryBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, marginHorizontal: 20, marginBottom: 20, padding: 12, borderRadius: 999 },
  logEntryBtnText: { color: "#fff", fontSize: 15, fontWeight: "600" as const },
  photoStrip: { marginHorizontal: 20, marginBottom: 12, borderRadius: 12, padding: 17 },
  photoStripTitle: { fontSize: 14, fontWeight: "700" as const },
  photoThumbWrap: { marginRight: 10, alignItems: "center" },
  photoThumb: { width: 70, height: 70, borderRadius: 12 },
  photoThumbDot: { width: 8, height: 8, borderRadius: 4, marginTop: 4 },
  daySingle: { alignItems: "center", paddingVertical: 28, gap: 4 },
  daySingleValue: { fontSize: 32, fontFamily: "BricolageGrotesque_700Bold" },
  trendCard: { marginHorizontal: 20, marginBottom: 12, borderRadius: 12, padding: 17 },
  trendTitle: { fontSize: 17, fontFamily: "BricolageGrotesque_700Bold", marginBottom: 14, letterSpacing: -0.3 },
  chipRow: { flexDirection: "row", gap: 8 },
  chip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8 },
  chipText: { fontSize: 12, fontWeight: "600" as const },
  periodRow: { flexDirection: "row", borderRadius: 10, padding: 4, marginBottom: 8 },
  periodBtn: { flex: 1, paddingVertical: 7, borderRadius: 8, alignItems: "center" },
  periodBtnText: { fontSize: 12, fontWeight: "600" as const },
  rangeRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", minHeight: 30, marginBottom: 8 },
  legendRow: { flexDirection: "row", gap: 12, marginTop: 8, flexWrap: "wrap", justifyContent: "center" },
  dailyLogCard: { marginHorizontal: 20, marginBottom: 12, borderRadius: 12, padding: 17 },
  dailyRow: { flexDirection: "row", alignItems: "center", paddingVertical: 14, paddingHorizontal: 2, borderBottomWidth: StyleSheet.hairlineWidth },
  dailyRowEmpty: { flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 14, paddingHorizontal: 2, borderBottomWidth: StyleSheet.hairlineWidth },
  dailyLabel: { fontSize: 14, fontWeight: "500" as const },
  dailySub: { fontSize: 12, marginTop: 2 },
  dailyEmptyText: { fontSize: 13 },
  bowelDot: { width: 12, height: 12, borderRadius: 6, marginRight: 8 },
  fieldLabel: { fontSize: 12, fontWeight: "600" as const, letterSpacing: 0.5, marginBottom: 10 },
  countRow: { flexDirection: "row", alignItems: "center", borderRadius: 12, padding: 8, gap: 10, marginBottom: 16 },
  countBtn: { width: 40, height: 40, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  countInput: { fontSize: 24, fontWeight: "700" as const, minWidth: 50, textAlign: "center" },
  countLabel: { fontSize: 13, flex: 1 },
  saveBtn: { padding: 14, borderRadius: 999, alignItems: "center" },
  saveText: { color: "#fff", fontSize: 15, fontWeight: "600" as const },
  cancelBtn: { padding: 14, borderRadius: 999, alignItems: "center" },
  cancelText: { fontSize: 15, fontWeight: "600" as const },
  photoAddBtn: { flexDirection: "row", alignItems: "center", gap: 8, padding: 14, borderRadius: 12, borderWidth: 1.5, borderStyle: "dashed" },
  photoAddText: { fontSize: 14, fontWeight: "500" as const },
  bigPhotoThumb: { width: 90, height: 90, borderRadius: 12 },
  photoDeleteBtn: { position: "absolute", top: 4, right: 4, backgroundColor: "rgba(0,0,0,0.6)", width: 20, height: 20, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  toggleGroup: { flexDirection: "row", borderRadius: 8, overflow: "hidden" },
  toggleBtn: { paddingHorizontal: 12, paddingVertical: 6 },
  toggleBtnText: { fontSize: 13, fontWeight: "600" as const },
  modalTimeRow: { flexDirection: "row", alignItems: "center" },
});
