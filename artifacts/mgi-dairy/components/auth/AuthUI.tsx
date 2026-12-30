import React, { useEffect, useState } from "react";
import { ActivityIndicator, Platform, Pressable, StyleSheet, Text, TextInput, TextInputProps, TouchableOpacity, useColorScheme, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import * as AuthSession from "expo-auth-session";
import { useSSO } from "@clerk/expo";

import Colors from "@/constants/colors";
import { KeyboardAwareScrollViewCompat } from "@/components/KeyboardAwareScrollViewCompat";

WebBrowser.maybeCompleteAuthSession();

export function useAuthColors() {
  return Colors[useColorScheme() === "dark" ? "dark" : "light"];
}

export function goHome(router: ReturnType<typeof useRouter>, decorated?: string) {
  if (decorated && decorated.startsWith("http") && Platform.OS === "web") {
    const destination = new URL(decorated);
    if (destination.origin === window.location.origin) {
      // Preserve the running app (and let account-scoped providers clear their state).
      if (router.canDismiss()) router.dismissAll();
      router.replace(`${destination.pathname}${destination.search}${destination.hash}` as Parameters<typeof router.replace>[0]);
      return;
    }
    window.location.href = decorated;
    return;
  }
  if (router.canDismiss()) router.dismissAll();
  router.replace("/");
}

export function AuthScreen({ eyebrow, title, subtitle, children }: { eyebrow: string; title: string; subtitle: string; children: React.ReactNode }) {
  const colors = useAuthColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const topPad = Platform.OS === "web" ? 67 + insets.top : insets.top + 8;
  return (
    <View style={[s.root, { backgroundColor: colors.background }]}>
      <KeyboardAwareScrollViewCompat
        keyboardShouldPersistTaps="handled"
        bottomOffset={60}
        contentContainerStyle={[s.scroll, { paddingTop: topPad, paddingBottom: insets.bottom + (Platform.OS === "web" ? 34 : 24) }]}
      >
        <TouchableOpacity testID="auth-close" accessibilityRole="button" accessibilityLabel="Close" onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))} style={s.close}>
          <Feather name="x" size={22} color={colors.text} />
        </TouchableOpacity>
        <View style={[s.mark, { backgroundColor: colors.leafLight }]}>
          <View style={[s.markInner, { borderColor: colors.leaf }]} />
          <Feather name="feather" size={20} color={colors.leaf} style={{ position: "absolute" }} />
        </View>
        <Text style={[s.eyebrow, { color: colors.teal }]}>{eyebrow}</Text>
        <Text style={[s.title, { color: colors.text }]}>{title}</Text>
        <Text style={[s.subtitle, { color: colors.textSecondary }]}>{subtitle}</Text>
        <View style={{ gap: 14, marginTop: 26 }}>{children}</View>
      </KeyboardAwareScrollViewCompat>
    </View>
  );
}

export function AuthField({ label, error, ...props }: TextInputProps & { label: string; error?: string | null }) {
  const colors = useAuthColors();
  const [focused, setFocused] = useState(false);
  return (
    <View>
      <Text style={[s.label, { color: colors.textSecondary }]}>{label}</Text>
      <TextInput
        {...props}
        accessibilityLabel={label}
        placeholderTextColor={colors.placeholder}
        onFocus={(e) => { setFocused(true); props.onFocus?.(e); }}
        onBlur={(e) => { setFocused(false); props.onBlur?.(e); }}
        style={[s.input, { backgroundColor: colors.inputBg, color: colors.text, borderColor: error ? colors.destructive : focused ? colors.leaf : colors.border }]}
      />
      {!!error && <Text style={[s.error, { color: colors.destructive }]}>{error}</Text>}
    </View>
  );
}

export function AuthButton({ label, onPress, disabled, loading, variant = "primary", testID }: { label: string; onPress: () => void; disabled?: boolean; loading?: boolean; variant?: "primary" | "ghost"; testID?: string }) {
  const colors = useAuthColors();
  const primary = variant === "primary";
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled || !!loading }}
      disabled={disabled || loading}
      onPress={onPress}
      style={({ pressed }) => [s.btn, primary ? { backgroundColor: colors.purple } : { backgroundColor: "transparent" }, (disabled || loading) && { opacity: 0.45 }, pressed && { opacity: 0.8 }]}
    >
      {loading ? <ActivityIndicator color={primary ? colors.background : colors.teal} /> : (
        <Text style={[s.btnText, { color: primary ? colors.background : colors.teal }]}>{label}</Text>
      )}
    </Pressable>
  );
}

export function FormError({ message }: { message?: string | null }) {
  const colors = useAuthColors();
  if (!message) return null;
  return (
    <View accessibilityLiveRegion="polite" style={[s.formError, { backgroundColor: colors.destructive + "14", borderColor: colors.destructive + "40" }]}>
      <Feather name="alert-circle" size={16} color={colors.destructive} />
      <Text style={[s.formErrorText, { color: colors.destructive }]}>{message}</Text>
    </View>
  );
}

export function Divider() {
  const colors = useAuthColors();
  return (
    <View style={s.divider}>
      <View style={[s.line, { backgroundColor: colors.border }]} />
      <Text style={[s.dividerText, { color: colors.textSecondary }]}>or</Text>
      <View style={[s.line, { backgroundColor: colors.border }]} />
    </View>
  );
}

export function clerkMessage(err: unknown, fallback = "Something went wrong. Please try again."): string {
  const e = err as { longMessage?: string; message?: string; errors?: { longMessage?: string; message?: string }[] } | null;
  return e?.errors?.[0]?.longMessage || e?.errors?.[0]?.message || e?.longMessage || e?.message || fallback;
}

export function GoogleButton({ onError }: { onError: (msg: string) => void }) {
  const colors = useAuthColors();
  const router = useRouter();
  const { startSSOFlow } = useSSO();
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (Platform.OS !== "android") return;
    void WebBrowser.warmUpAsync();
    return () => { void WebBrowser.coolDownAsync(); };
  }, []);

  const onPress = async () => {
    setBusy(true);
    try {
      const { createdSessionId, setActive, signUp } = await startSSOFlow({
        strategy: "oauth_google",
        redirectUrl: AuthSession.makeRedirectUri(),
      });
      if (createdSessionId) {
        await setActive!({
          session: createdSessionId,
          navigate: async ({ session, decorateUrl }) => {
            if (session?.currentTask) return;
            goHome(router, decorateUrl("/"));
          },
        });
      } else if (signUp?.status === "missing_requirements") {
        router.push("/continue");
      } else {
        onError("Google sign-in was not completed.");
      }
    } catch (err) {
      onError(clerkMessage(err, "Google sign-in failed. Please try again."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Pressable testID="auth-google" accessibilityRole="button" accessibilityLabel="Continue with Google" onPress={onPress} disabled={busy}
      style={({ pressed }) => [s.google, { backgroundColor: colors.card, borderColor: colors.border }, pressed && { opacity: 0.8 }]}>
      {busy ? <ActivityIndicator color={colors.teal} /> : (
        <>
          <View style={[s.gMark, { backgroundColor: colors.leafLight }]}><Text style={[s.gText, { color: colors.leaf }]}>G</Text></View>
          <Text style={[s.googleText, { color: colors.text }]}>Continue with Google</Text>
        </>
      )}
    </Pressable>
  );
}

export function AuthLink({ prompt, label, onPress }: { prompt: string; label: string; onPress: () => void }) {
  const colors = useAuthColors();
  return (
    <View style={s.linkRow}>
      <Text style={[s.linkPrompt, { color: colors.textSecondary }]}>{prompt} </Text>
      <TouchableOpacity accessibilityRole="link" onPress={onPress} hitSlop={10}><Text style={[s.link, { color: colors.leaf }]}>{label}</Text></TouchableOpacity>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1 },
  scroll: { paddingHorizontal: 24, flexGrow: 1 },
  close: { width: 44, height: 44, alignItems: "center", justifyContent: "center", alignSelf: "flex-end", marginRight: -10 },
  mark: { width: 52, height: 52, borderRadius: 18, alignItems: "center", justifyContent: "center", marginTop: 6, marginBottom: 22, transform: [{ rotate: "-8deg" }] },
  markInner: { position: "absolute", width: 36, height: 36, borderRadius: 13, borderWidth: 1.5, opacity: 0.35 },
  eyebrow: { fontSize: 10, fontWeight: "800", letterSpacing: 1.8 },
  title: { fontSize: 30, lineHeight: 35, fontFamily: "BricolageGrotesque_700Bold", letterSpacing: -1.2, marginTop: 8 },
  subtitle: { fontSize: 14, lineHeight: 21, marginTop: 10, maxWidth: 330 },
  label: { fontSize: 10, fontWeight: "800", letterSpacing: 1.2, marginBottom: 8, textTransform: "uppercase" },
  input: { borderWidth: 1, borderRadius: 15, minHeight: 50, paddingHorizontal: 15, fontSize: 15 },
  error: { fontSize: 12, marginTop: 6 },
  btn: { minHeight: 52, borderRadius: 16, alignItems: "center", justifyContent: "center", paddingHorizontal: 18 },
  btnText: { fontSize: 15, fontWeight: "700" },
  formError: { flexDirection: "row", gap: 9, alignItems: "flex-start", padding: 13, borderRadius: 14, borderWidth: 1 },
  formErrorText: { flex: 1, fontSize: 13, lineHeight: 18 },
  divider: { flexDirection: "row", alignItems: "center", gap: 12, marginVertical: 2 },
  line: { flex: 1, height: StyleSheet.hairlineWidth },
  dividerText: { fontSize: 12, fontWeight: "600" },
  google: { minHeight: 52, borderRadius: 16, borderWidth: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 11 },
  gMark: { width: 26, height: 26, borderRadius: 9, alignItems: "center", justifyContent: "center" },
  gText: { fontSize: 14, fontWeight: "800" },
  googleText: { fontSize: 15, fontWeight: "700" },
  linkRow: { flexDirection: "row", justifyContent: "center", flexWrap: "wrap", marginTop: 8 },
  linkPrompt: { fontSize: 14 },
  link: { fontSize: 14, fontWeight: "700" },
});
