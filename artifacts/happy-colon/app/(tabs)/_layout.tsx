import { Tabs } from "expo-router";
import { Feather } from "@expo/vector-icons";
import React from "react";
import { Platform } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export default function TabLayout() {
  const insets = useSafeAreaInsets();

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        animation: "fade",
        tabBarHideOnKeyboard: true,
        tabBarActiveTintColor: "#FFFFFF",
        tabBarInactiveTintColor: "#96958C",
        tabBarStyle: {
          backgroundColor: "#292925",
          borderTopWidth: 0,
          borderTopLeftRadius: 22,
          borderTopRightRadius: 22,
          elevation: 0,
          height: Platform.OS === "web" ? 84 : 54 + insets.bottom,
          paddingBottom: Platform.OS === "web" ? 18 : insets.bottom,
          paddingTop: 7,
        },
        tabBarLabelStyle: { fontSize: 10, fontWeight: "700", marginTop: 1 },
        tabBarIconStyle: { marginTop: 1 },
        tabBarItemStyle: { paddingHorizontal: 0 },
      }}
    >
      <Tabs.Screen name="index" options={{ title: "Guide", tabBarButtonTestID: "tab-guide", tabBarIcon: ({ focused }) => <Feather name="message-circle" size={20} color={focused ? "#FFFFFF" : "#96958C"} /> }} />
      <Tabs.Screen name="diary" options={{ title: "Diary", tabBarButtonTestID: "tab-diary", tabBarIcon: ({ focused }) => <Feather name="book-open" size={19} color={focused ? "#FFFFFF" : "#96958C"} /> }} />
      <Tabs.Screen name="meds" options={{ title: "Meds", tabBarButtonTestID: "tab-meds", tabBarIcon: ({ focused }) => <Feather name="package" size={19} color={focused ? "#FFFFFF" : "#96958C"} /> }} />
      <Tabs.Screen name="calendar" options={{ title: "Logs", tabBarButtonTestID: "tab-logs", tabBarIcon: ({ focused }) => <Feather name="calendar" size={19} color={focused ? "#FFFFFF" : "#96958C"} /> }} />
      <Tabs.Screen name="more" options={{ title: "More", tabBarButtonTestID: "tab-more", tabBarIcon: ({ focused }) => <Feather name="grid" size={19} color={focused ? "#FFFFFF" : "#96958C"} /> }} />
      <Tabs.Screen name="guide" options={{ tabBarButton: () => null, tabBarItemStyle: { display: "none" } }} />
      <Tabs.Screen name="menu" options={{ tabBarButton: () => null, tabBarItemStyle: { display: "none" } }} />
      <Tabs.Screen name="grocery" options={{ tabBarButton: () => null, tabBarItemStyle: { display: "none" } }} />
      <Tabs.Screen name="triggers" options={{ tabBarButton: () => null, tabBarItemStyle: { display: "none" } }} />
    </Tabs>
  );
}