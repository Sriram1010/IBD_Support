import React, { useEffect, useRef, useState } from "react";
import {
  Animated, Easing, KeyboardAvoidingView, Modal, Platform, ScrollView, StyleSheet,
  Text, TouchableOpacity, TouchableWithoutFeedback, View, useColorScheme, useWindowDimensions,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import Colors from "@/constants/colors";

export type CardOrigin = { x: number; y: number };

/** A centred card that zooms out of the point that was tapped and floats over the screen. */
export function FloatingCard({ visible, onClose, title, icon, tint, origin, children }: {
  visible: boolean;
  onClose: () => void;
  title: string;
  icon: React.ComponentProps<typeof Feather>["name"];
  tint: string;
  origin: CardOrigin | null;
  children: React.ReactNode;
}) {
  const colors = useColorScheme() === "dark" ? Colors.dark : Colors.light;
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const progress = useRef(new Animated.Value(0)).current;
  const [mounted, setMounted] = useState(visible);
  // Keeps the last heading and body on screen while the card shrinks away.
  const content = useRef({ title, icon, tint, children });
  if (visible) content.current = { title, icon, tint, children };
  const shown = content.current;

  useEffect(() => {
    const useNativeDriver = Platform.OS !== "web";
    if (visible) {
      setMounted(true);
      Animated.spring(progress, { toValue: 1, damping: 18, stiffness: 210, mass: 0.9, useNativeDriver }).start();
    } else {
      Animated.timing(progress, { toValue: 0, duration: 170, easing: Easing.in(Easing.cubic), useNativeDriver })
        .start(({ finished }) => { if (finished) setMounted(false); });
    }
  }, [visible, progress]);

  const from = origin ?? { x: width / 2, y: height / 2 };

  return (
    <Modal visible={mounted} animationType="none" transparent onRequestClose={onClose}>
      <KeyboardAvoidingView style={styles.fill} behavior={Platform.OS === "ios" ? "padding" : "height"}>
        <Animated.View style={[StyleSheet.absoluteFill, styles.backdrop, { opacity: progress }]} />
        <View style={[styles.fill, styles.center, { paddingTop: insets.top + 24, paddingBottom: insets.bottom + 24 }]}>
          <TouchableWithoutFeedback onPress={onClose} accessible={false}>
            <View style={StyleSheet.absoluteFill} />
          </TouchableWithoutFeedback>
          <Animated.View
            style={[styles.card, {
              backgroundColor: colors.background,
              opacity: progress.interpolate({ inputRange: [0, 0.5], outputRange: [0, 1], extrapolate: "clamp" }),
              transform: [
                { translateX: progress.interpolate({ inputRange: [0, 1], outputRange: [from.x - width / 2, 0] }) },
                { translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [from.y - height / 2, 0] }) },
                { scale: progress.interpolate({ inputRange: [0, 1], outputRange: [0.3, 1] }) },
              ],
            }]}
          >
            <View style={[styles.banner, { backgroundColor: shown.tint }]}>
              <View style={[styles.bannerIcon, { backgroundColor: colors.background }]}>
                <Feather name={shown.icon} size={20} color={colors.text} />
              </View>
              <Text style={[styles.title, { color: colors.text }]} numberOfLines={2}>{shown.title}</Text>
              <TouchableOpacity accessibilityLabel="Close details" accessibilityRole="button" onPress={onClose} style={[styles.close, { backgroundColor: colors.background }]}>
                <Feather name="x" size={18} color={colors.text} />
              </TouchableOpacity>
            </View>
            <ScrollView style={styles.scroll} contentContainerStyle={styles.body} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
              {shown.children}
            </ScrollView>
          </Animated.View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  center: { alignItems: "center", justifyContent: "center", paddingHorizontal: 18 },
  backdrop: { backgroundColor: "rgba(20,20,17,0.55)" },
  card: {
    width: "100%", maxWidth: 440, maxHeight: "100%", borderRadius: 32, overflow: "hidden",
    shadowColor: "#000", shadowOpacity: 0.28, shadowRadius: 28, shadowOffset: { width: 0, height: 16 }, elevation: 18,
  },
  banner: { flexDirection: "row", alignItems: "center", gap: 12, padding: 18 },
  bannerIcon: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center" },
  title: { flex: 1, fontSize: 23, fontFamily: "BricolageGrotesque_700Bold", letterSpacing: -0.4 },
  close: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center" },
  scroll: { flexGrow: 0, flexShrink: 1 },
  body: { padding: 18 },
});
