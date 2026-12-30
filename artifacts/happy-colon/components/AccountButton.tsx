import React from "react";
import { Alert, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useAuth, useUser } from "@clerk/expo";

export function AccountButton({ color, accent }: { color: string; accent: string }) {
  const { isSignedIn, signOut } = useAuth();
  const { user } = useUser();
  const router = useRouter();

  if (!isSignedIn) {
    return (
      <TouchableOpacity testID="account-sign-in" accessibilityRole="button" accessibilityLabel="Sign in" onPress={() => router.push("/sign-in")} style={s.btn}>
        <Feather name="log-in" size={20} color={color} />
      </TouchableOpacity>
    );
  }
  const email = user?.primaryEmailAddress?.emailAddress ?? "Signed in";
  const initial = (user?.firstName || email).charAt(0).toUpperCase();
  return (
    <TouchableOpacity
      testID="account-menu"
      accessibilityRole="button"
      accessibilityLabel={`Account, ${email}`}
      style={s.btn}
      onPress={() =>
        Alert.alert("Your account", email, [
          { text: "Cancel", style: "cancel" },
          { text: "Guide history", onPress: () => router.push("/history") },
          { text: "Sign out", style: "destructive", onPress: async () => {
            try { await signOut(); router.replace("/"); } catch { Alert.alert("Sign out failed", "Please try again."); }
          } },
        ])
      }
    >
      <View style={[s.avatar, { borderColor: accent }]}><Text style={[s.initial, { color: accent }]}>{initial}</Text></View>
    </TouchableOpacity>
  );
}

const s = StyleSheet.create({
  btn: { width: 40, height: 44, alignItems: "center", justifyContent: "center" },
  avatar: { width: 26, height: 26, borderRadius: 13, borderWidth: 1.5, alignItems: "center", justifyContent: "center" },
  initial: { fontSize: 12, fontWeight: "800" },
});
