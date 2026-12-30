import React, { useState } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import Colors from "@/constants/colors";
import { CLOUD_HISTORY_CONSENT_VERSION } from "@/context/GuideSessionContext";

type Palette = typeof Colors.light;

export function HistoryConsentSheet({ visible, colors, onAccept, onClose }: { visible: boolean; colors: Palette; onAccept: () => Promise<void>; onClose: () => void }) {
  const insets = useSafeAreaInsets();
  const [busy, setBusy] = useState(false);
  const Row = ({ icon, color, text }: { icon: React.ComponentProps<typeof Feather>["name"]; color: string; text: string }) => (
    <View style={s.row}><Feather name={icon} size={15} color={color} style={{ marginTop: 2 }} /><Text style={[s.rowText, { color: colors.textSecondary }]}>{text}</Text></View>
  );
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={s.backdrop} onPress={onClose} accessibilityLabel="Close" />
      <View style={[s.sheet, { backgroundColor: colors.background, paddingBottom: insets.bottom + 18 }]}>
        <View style={[s.grab, { backgroundColor: colors.border }]} />
        <ScrollView contentContainerStyle={{ gap: 14 }}>
          <Text style={[s.eyebrow, { color: colors.teal }]}>CLOUD HISTORY · V{CLOUD_HISTORY_CONSENT_VERSION}</Text>
          <Text style={[s.title, { color: colors.text }]}>Save this conversation to your account?</Text>
          <Text style={[s.body, { color: colors.textSecondary }]}>This is separate from your Gemini consent. Asking the Guide now saves the thread so you can return to it.</Text>
          <View style={[s.box, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Row icon="cloud" color={colors.leaf} text="Everything you type in a question, plus answers and short summaries are stored in the cloud until you delete them." />
            <Row icon="repeat" color={colors.leaf} text="Relevant earlier messages from the same conversation are sent to Gemini as context." />
            <Row icon="image" color={colors.purple} text="Photos are never stored on our servers. Retrying a photo question means reattaching it." />
            <Row icon="lock" color={colors.purple} text="Diary symptom and feedback notes are not uploaded automatically. Anything you type into a Guide question is sent and stored, so leave out details you would rather keep local." />
            <Row icon="trash-2" color={colors.destructive} text="Archive or permanently delete any conversation from History." />
          </View>
          <TouchableOpacity testID="history-consent-accept" accessibilityRole="button" disabled={busy}
            onPress={async () => { setBusy(true); try { await onAccept(); } finally { setBusy(false); } }}
            style={[s.primary, { backgroundColor: colors.purple, opacity: busy ? 0.6 : 1 }]}>
            <Text style={[s.primaryText, { color: colors.background }]}>Save my conversations</Text>
          </TouchableOpacity>
          <TouchableOpacity accessibilityRole="button" onPress={onClose} style={s.ghost}><Text style={[s.ghostText, { color: colors.textSecondary }]}>Not now</Text></TouchableOpacity>
        </ScrollView>
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: "rgba(41,45,38,0.35)" },
  sheet: { maxHeight: "88%", borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingHorizontal: 22, paddingTop: 10 },
  grab: { width: 40, height: 4, borderRadius: 2, alignSelf: "center", marginBottom: 16 },
  eyebrow: { fontSize: 10, fontWeight: "800", letterSpacing: 1.6 },
  title: { fontSize: 22, lineHeight: 27, fontFamily: "BricolageGrotesque_700Bold", letterSpacing: -0.7 },
  body: { fontSize: 14, lineHeight: 20 },
  box: { borderWidth: 1, borderRadius: 20, padding: 16, gap: 12 },
  row: { flexDirection: "row", gap: 10 },
  rowText: { flex: 1, fontSize: 13, lineHeight: 19 },
  primary: { minHeight: 52, borderRadius: 16, alignItems: "center", justifyContent: "center" },
  primaryText: { fontSize: 15, fontWeight: "700" },
  ghost: { minHeight: 44, alignItems: "center", justifyContent: "center" },
  ghostText: { fontSize: 14, fontWeight: "600" },
});
