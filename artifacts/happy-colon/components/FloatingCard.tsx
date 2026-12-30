import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Animated, Easing, Image, KeyboardAvoidingView, Modal, Platform, ScrollView, StyleSheet,
  Text, TouchableOpacity, TouchableWithoutFeedback, View, useColorScheme, useWindowDimensions,
  type GestureResponderEvent,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import { useFocusEffect } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import Colors from "@/constants/colors";

const TINTS = {
  yellow: { light: "#F9D146", dark: "#5C4B12" },
  blue: { light: "#BFDCE5", dark: "#24424D" },
  lilac: { light: "#D9CEEB", dark: "#3B3152" },
  sage: { light: "#C7D1AC", dark: "#3C4529" },
  peach: { light: "#F5C3A8", dark: "#59361F" },
  sand: { light: "#E6DCC3", dark: "#484130" },
};
export type CardTint = keyof typeof TINTS;

export function useTint() {
  const mode = useColorScheme() === "dark" ? "dark" : "light";
  return (name: CardTint) => TINTS[name][mode];
}

// Where the finger last touched the screen, so cards and screens can zoom out of that spot.
let lastTouch: { x: number; y: number } | null = null;

/** Attach to the root view's onStartShouldSetResponderCapture. It only observes. */
export function recordTouch(e: GestureResponderEvent) {
  lastTouch = { x: e.nativeEvent.pageX, y: e.nativeEvent.pageY };
  return false;
}

const useNativeDriver = Platform.OS !== "web";
const zoomIn = (value: Animated.Value) =>
  Animated.spring(value, { toValue: 1, damping: 18, stiffness: 210, mass: 0.9, useNativeDriver });

function useZoomStyle(progress: Animated.Value, startScale: number, travel: number) {
  const { width, height } = useWindowDimensions();
  const from = lastTouch ?? { x: width / 2, y: height / 2 };
  const origin = useRef(from);
  const range = (a: number, b: number) => progress.interpolate({ inputRange: [0, 1], outputRange: [a, b] });
  return {
    origin,
    style: {
      opacity: progress.interpolate({ inputRange: [0, 0.5], outputRange: [0, 1], extrapolate: "clamp" as const }),
      transform: [
        { translateX: range((origin.current.x - width / 2) * travel, 0) },
        { translateY: range((origin.current.y - height / 2) * travel, 0) },
        { scale: range(startScale, 1) },
      ],
    },
  };
}

/** Zooms a whole screen in. Use `everyFocus` for tab screens, which stay mounted. */
export function withZoom<P extends object>(Screen: React.ComponentType<P>, everyFocus = false) {
  return function ZoomedScreen(props: P) {
    const progress = useRef(new Animated.Value(0)).current;
    const { style, origin } = useZoomStyle(progress, 0.85, 0.18);
    const play = useCallback(() => {
      if (lastTouch) origin.current = lastTouch;
      progress.setValue(0);
      zoomIn(progress).start();
    }, [progress, origin]);
    useEffect(() => { if (!everyFocus) play(); }, [play]);
    useFocusEffect(useCallback(() => { if (everyFocus) play(); }, [play]));
    return <Animated.View style={[styles.fill, style]}><Screen {...props} /></Animated.View>;
  };
}

/** A centred card that zooms out of the point that was tapped and floats over the screen. */
export function FloatingCard({ visible, onClose, onBack, title, icon, tint, fill, children }: {
  visible: boolean;
  onClose: () => void;
  /** Set when the card is showing a step inside itself. */
  onBack?: () => void;
  title: string;
  icon: React.ComponentProps<typeof Feather>["name"];
  tint: CardTint;
  /** The content fills the card and scrolls itself (web pages). */
  fill?: boolean;
  children: React.ReactNode;
}) {
  const colors = useColorScheme() === "dark" ? Colors.dark : Colors.light;
  const tintFor = useTint();
  const insets = useSafeAreaInsets();
  const progress = useRef(new Animated.Value(0)).current;
  const [mounted, setMounted] = useState(visible);
  const { style, origin } = useZoomStyle(progress, 0.3, 1);
  const wasVisible = useRef(false);
  if (visible && !wasVisible.current && lastTouch) origin.current = lastTouch;
  wasVisible.current = visible;
  // Keeps the last heading and body on screen while the card shrinks away.
  const content = useRef({ title, icon, tint, fill, onBack, children });
  if (visible) content.current = { title, icon, tint, fill, onBack, children };
  const shown = content.current;

  useEffect(() => {
    if (visible) {
      setMounted(true);
      zoomIn(progress).start();
    } else {
      Animated.timing(progress, { toValue: 0, duration: 170, easing: Easing.in(Easing.cubic), useNativeDriver })
        .start(({ finished }) => { if (finished) setMounted(false); });
    }
  }, [visible, progress]);

  return (
    <Modal visible={mounted} animationType="none" transparent onRequestClose={shown.onBack ?? onClose}>
      <KeyboardAvoidingView style={styles.fill} behavior={Platform.OS === "ios" ? "padding" : "height"}>
        <Animated.View style={[StyleSheet.absoluteFill, styles.backdrop, { opacity: progress }]} />
        <View style={[styles.fill, styles.center, { paddingTop: insets.top + 24, paddingBottom: insets.bottom + 24 }]}>
          <TouchableWithoutFeedback onPress={onClose} accessible={false}>
            <View style={StyleSheet.absoluteFill} />
          </TouchableWithoutFeedback>
          <Animated.View style={[styles.card, shown.fill && styles.fill, { backgroundColor: colors.background }, style]}>
            <View style={[styles.banner, { backgroundColor: tintFor(shown.tint) }]}>
              {shown.onBack ? (
                <TouchableOpacity accessibilityLabel="Back" accessibilityRole="button" onPress={shown.onBack} style={[styles.bannerIcon, { backgroundColor: colors.background }]}>
                  <Feather name="arrow-left" size={20} color={colors.text} />
                </TouchableOpacity>
              ) : (
                <View style={[styles.bannerIcon, { backgroundColor: colors.background }]}>
                  <Feather name={shown.icon} size={20} color={colors.text} />
                </View>
              )}
              <Text style={[styles.title, { color: colors.text }]} numberOfLines={2}>{shown.title}</Text>
              <TouchableOpacity accessibilityLabel="Close details" accessibilityRole="button" onPress={onClose} style={[styles.close, { backgroundColor: colors.background }]}>
                <Feather name="x" size={18} color={colors.text} />
              </TouchableOpacity>
            </View>
            {shown.fill ? (
              <View style={styles.fill}>{shown.children}</View>
            ) : (
              // Keyed by title so each step starts at the top.
              <ScrollView key={shown.title} style={styles.scroll} contentContainerStyle={styles.body} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
                {shown.children}
              </ScrollView>
            )}
          </Animated.View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

/** Photos shown inside a floating card, so viewing one never opens a second pop-up. */
export function CardPhotos({ photos, index, onIndex }: { photos: string[]; index: number; onIndex: (i: number) => void }) {
  const colors = useColorScheme() === "dark" ? Colors.dark : Colors.light;
  const { height } = useWindowDimensions();
  const step = (to: number, icon: "chevron-left" | "chevron-right", label: string) => (
    <TouchableOpacity accessibilityLabel={label} disabled={to < 0 || to >= photos.length} onPress={() => onIndex(to)}
      style={[styles.close, { backgroundColor: colors.card, opacity: to < 0 || to >= photos.length ? 0.35 : 1 }]}>
      <Feather name={icon} size={20} color={colors.text} />
    </TouchableOpacity>
  );
  return (
    <View>
      {!!photos[index] && <Image source={{ uri: photos[index] }} style={{ width: "100%", height: Math.min(height * 0.55, 440), borderRadius: 20 }} resizeMode="contain" />}
      {photos.length > 1 && (
        <View style={styles.photoNav}>
          {step(index - 1, "chevron-left", "Previous photo")}
          <Text style={{ color: colors.textSecondary }}>{index + 1} / {photos.length}</Text>
          {step(index + 1, "chevron-right", "Next photo")}
        </View>
      )}
    </View>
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
  title: { flex: 1, fontSize: 22, fontFamily: "BricolageGrotesque_700Bold", letterSpacing: -0.4 },
  close: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center" },
  scroll: { flexGrow: 0, flexShrink: 1 },
  body: { padding: 18 },
  photoNav: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 18, marginTop: 12 },
});
