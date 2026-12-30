import React from "react";
import { Feather } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { Platform, Pressable, ScrollView, StyleSheet, Text, View, useColorScheme } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Colors from "@/constants/colors";
import { useTint } from "@/components/FloatingCard";
import { ProfileSettingsButton } from "@/components/ProfileSettingsButton";

const destinations = [
  { title: "Weekly Menu", subtitle: "Plan your meals for the week", icon: "list" as const, tint: "peach" as const, route: "/menu" as const },
  { title: "Food notes", subtitle: "Track foods that feel safe or worth watching", icon: "feather" as const, tint: "yellow" as const, route: "/triggers" as const },
  { title: "Your profile", subtitle: "Settings and your personal details", icon: "user" as const, tint: "lilac" as const, route: "/profile" as const },
];

export default function MoreScreen() {
  const router = useRouter();
  const tint = useTint();
  const insets = useSafeAreaInsets();
  const colors = Colors[useColorScheme() === "dark" ? "dark" : "light"];

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <ScrollView
        contentContainerStyle={[styles.content, {
          paddingTop: (Platform.OS === "web" ? 67 : insets.top) + 20,
          paddingBottom: (Platform.OS === "web" ? 84 : insets.bottom + 54) + 24,
        }]}
      >
        <View style={styles.heading}>
          <View>
            <Text style={[styles.eyebrow, { color: colors.leaf }]}>HAPPY COLON / YOUR SPACE</Text>
            <Text style={[styles.title, { color: colors.text }]}>More</Text>
          </View>
          <ProfileSettingsButton color={colors.text} />
        </View>
        <Text style={[styles.intro, { color: colors.textSecondary }]}>
          Your records and settings, together in one place.
        </Text>
        <View style={styles.list}>
          {destinations.map((item) => (
            <Pressable
              key={item.route}
              accessibilityRole="button"
              onPress={() => router.push(item.route)}
              style={({ pressed }) => [styles.card, { backgroundColor: tint(item.tint), transform: [{ scale: pressed ? 0.96 : 1 }] }]}
            >
              <View style={styles.cardTop}>
                <View style={[styles.icon, { backgroundColor: colors.background }]}>
                  <Feather name={item.icon} size={21} color={colors.text} />
                </View>
                <Feather name="arrow-up-right" size={22} color={colors.text} />
              </View>
              <Text style={[styles.rowTitle, { color: colors.text }]}>{item.title}</Text>
              <Text style={[styles.subtitle, { color: colors.text }]}>{item.subtitle}</Text>
            </Pressable>
          ))}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { paddingHorizontal: 22 },
  heading: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  eyebrow: { fontSize: 10, fontWeight: "700", letterSpacing: 1.5, marginBottom: 22 },
  title: { fontSize: 36, fontFamily: "BricolageGrotesque_700Bold", letterSpacing: -1.4 },
  intro: { fontSize: 14, lineHeight: 22, marginTop: 8, marginBottom: 30 },
  list: { gap: 14 },
  card: { borderRadius: 30, padding: 18, shadowColor: "#000", shadowOpacity: 0.14, shadowRadius: 14, shadowOffset: { width: 0, height: 8 }, elevation: 5 },
  cardTop: { flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", marginBottom: 18 },
  icon: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center" },
  rowTitle: { fontSize: 22, fontFamily: "BricolageGrotesque_700Bold", letterSpacing: -0.5 },
  subtitle: { fontSize: 13, lineHeight: 18, marginTop: 3 },
});
