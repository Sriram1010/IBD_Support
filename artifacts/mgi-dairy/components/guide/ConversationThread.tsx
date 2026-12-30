import React, { useState } from "react";
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import Animated, { FadeInDown } from "react-native-reanimated";
import type { AiMealAssistantResult } from "@workspace/api-client-react";

import Colors from "@/constants/colors";
import { AiConversationMessage, useConversationThread } from "@/hooks/useConversations";

type Palette = typeof Colors.light;

function time(iso: string) {
  const d = new Date(iso);
  return d.toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
}

export function ConversationThread({ conversationId, colors, renderResult, onLatestQuestion, onRetry, retryingId }: {
  conversationId: string;
  colors: Palette;
  renderResult: (r: AiMealAssistantResult) => React.ReactNode;
  onLatestQuestion: (y: number) => void;
  onRetry: (m: AiConversationMessage) => void;
  retryingId: string | null;
}) {
  const t = useConversationThread(conversationId);
  const [openId, setOpenId] = useState<string | null>(null);
  const latestQuestionId = [...t.messages].reverse().find((m) => m.role === "USER")?.id;
  const latestAnswerId = [...t.messages].reverse().find((m) => m.role !== "USER" && m.metadata?.result)?.id;

  if (t.isLoading) {
    return (
      <View style={st.wrap} accessibilityLabel="Loading conversation">
        {[0.7, 0.85, 0.55].map((w, i) => (
          <View key={i} style={[st.skel, { width: `${w * 100}%`, alignSelf: i % 2 ? "flex-start" : "flex-end", backgroundColor: colors.inputBg }]} />
        ))}
      </View>
    );
  }
  if (t.isError) {
    return (
      <View style={[st.notice, { backgroundColor: colors.destructive + "12", borderColor: colors.destructive + "33" }]}>
        <Feather name="cloud-off" size={18} color={colors.destructive} />
        <Text style={[st.noticeText, { color: colors.text }]}>Could not load this conversation.</Text>
        <TouchableOpacity onPress={() => t.refetch()} accessibilityRole="button" style={st.smallBtn}><Text style={[st.smallBtnText, { color: colors.leaf }]}>Retry</Text></TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={st.wrap}>
      <View style={st.titleRow}>
        <Feather name="message-circle" size={14} color={colors.teal} />
        <Text style={[st.title, { color: colors.textSecondary }]} numberOfLines={1}>{t.conversation?.title || "This conversation"}</Text>
        {t.conversation?.status === "ARCHIVED" && <View style={[st.tag, { backgroundColor: colors.inputBg }]}><Text style={[st.tagText, { color: colors.textSecondary }]}>ARCHIVED</Text></View>}
      </View>
      {t.hasNextPage && (
        <TouchableOpacity testID="thread-load-earlier" onPress={() => t.fetchNextPage()} disabled={t.isFetchingNextPage} style={[st.earlier, { borderColor: colors.border }]}>
          {t.isFetchingNextPage ? <ActivityIndicator size="small" color={colors.teal} /> : <><Feather name="chevrons-up" size={14} color={colors.teal} /><Text style={[st.earlierText, { color: colors.teal }]}>Load earlier messages</Text></>}
        </TouchableOpacity>
      )}
      {t.messages.map((m) => {
        if (m.role === "USER") {
          const stale = m.status === "PENDING" && Date.now() - new Date(m.createdAt).getTime() > 5 * 60 * 1000;
          const failed = m.status === "FAILED" || stale;
          const req = m.metadata?.request;
          return (
            <Animated.View entering={FadeInDown.duration(240)} testID={`thread-message-${m.id}`} key={m.id} style={st.userCol} onLayout={m.id === latestQuestionId ? (e) => onLatestQuestion(e.nativeEvent.layout.y) : undefined}>
              <View style={[st.userBubble, { backgroundColor: failed ? colors.destructive + "12" : colors.leafLight, borderColor: failed ? colors.destructive + "50" : "transparent" }]}>
                {req?.imageAttached && <View style={st.photoTag}><Feather name="image" size={12} color={colors.teal} /><Text style={[st.photoTagText, { color: colors.teal }]}>Photo not saved</Text></View>}
                <Text style={[st.userText, { color: colors.text }]}>{m.content || req?.prompt || (req?.imageAttached ? "Photo check" : "Question")}</Text>
              </View>
              <Text style={[st.meta, { color: colors.textSecondary }]}>{time(m.createdAt)}{m.status === "PENDING" ? " · sending" : ""}</Text>
              {failed && (
                <View style={st.failRow}>
                  <Text style={[st.failText, { color: colors.destructive }]} numberOfLines={2}>{stale ? "Interrupted before an answer arrived" : m.error || "Not answered"}</Text>
                  <TouchableOpacity testID={`thread-retry-${m.id}`} accessibilityRole="button" accessibilityLabel="Retry this question" disabled={retryingId === m.id} onPress={() => onRetry(m)} style={[st.retry, { backgroundColor: colors.purple }]}>
                    {retryingId === m.id ? <ActivityIndicator size="small" color={colors.background} /> : <><Feather name={req?.imageAttached ? "image" : "rotate-cw"} size={13} color={colors.background} /><Text style={[st.retryText, { color: colors.background }]}>{req?.imageAttached ? "Reattach & retry" : "Retry"}</Text></>}
                  </TouchableOpacity>
                </View>
              )}
            </Animated.View>
          );
        }
        const r = m.metadata?.result;
        const care = r?.guidanceAction === "seek_care";
        if (r && (m.id === latestAnswerId || m.id === openId)) return <React.Fragment key={m.id}>{renderResult(r)}</React.Fragment>;
        return (
          <View key={m.id} style={st.aiRow}>
            <View style={[st.avatar, { backgroundColor: care ? colors.destructive + "20" : colors.leafLight }]}><Feather name={care ? "alert-triangle" : "heart"} size={13} color={care ? colors.destructive : colors.leaf} /></View>
            <View style={[st.aiBubble, { backgroundColor: colors.card, borderColor: care ? colors.destructive : colors.borderLight }]}>
              {r ? (
                <>
                  <Text style={[st.aiHead, { color: care ? colors.destructive : colors.text }]}>{r.headline}</Text>
                  <Text style={[st.aiBody, { color: colors.textSecondary }]} numberOfLines={3}>{r.overview}</Text>
                  <TouchableOpacity testID={`thread-open-${m.id}`} accessibilityRole="button" onPress={() => setOpenId(m.id)} style={st.open}>
                    <Text style={[st.openText, { color: colors.leaf }]}>Open full answer</Text><Feather name="arrow-right" size={14} color={colors.leaf} />
                  </TouchableOpacity>
                </>
              ) : (
                <Text style={[st.aiBody, { color: m.status === "FAILED" ? colors.destructive : colors.text }]}>{m.content || m.error || "No answer saved."}</Text>
              )}
            </View>
          </View>
        );
      })}
    </View>
  );
}

const st = StyleSheet.create({
  wrap: { gap: 10, marginTop: 6 },
  skel: { height: 54, borderRadius: 18 },
  notice: { flexDirection: "row", alignItems: "center", gap: 10, borderWidth: 1, borderRadius: 16, padding: 13 },
  noticeText: { flex: 1, fontSize: 13 },
  smallBtn: { minHeight: 36, justifyContent: "center", paddingHorizontal: 8 },
  smallBtnText: { fontWeight: "700", fontSize: 13 },
  titleRow: { flexDirection: "row", alignItems: "center", gap: 7 },
  title: { flex: 1, fontSize: 11, fontWeight: "800", letterSpacing: 1, textTransform: "uppercase" },
  tag: { paddingHorizontal: 7, paddingVertical: 3, borderRadius: 6 },
  tagText: { fontSize: 9, fontWeight: "800", letterSpacing: 0.6 },
  earlier: { flexDirection: "row", alignSelf: "center", alignItems: "center", gap: 6, minHeight: 36, paddingHorizontal: 14, borderRadius: 18, borderWidth: 1 },
  earlierText: { fontSize: 12, fontWeight: "700" },
  userCol: { alignItems: "flex-end" },
  userBubble: { maxWidth: "86%", borderRadius: 18, borderTopRightRadius: 6, paddingHorizontal: 14, paddingVertical: 11, borderWidth: 1 },
  userText: { fontSize: 14, lineHeight: 20 },
  photoTag: { flexDirection: "row", alignItems: "center", gap: 5, marginBottom: 5 },
  photoTagText: { fontSize: 11, fontWeight: "700" },
  meta: { fontSize: 10, marginTop: 4, marginRight: 4 },
  failRow: { flexDirection: "row", alignItems: "center", gap: 10, marginTop: 6, maxWidth: "92%" },
  failText: { flexShrink: 1, fontSize: 12 },
  retry: { flexDirection: "row", alignItems: "center", gap: 6, minHeight: 36, paddingHorizontal: 12, borderRadius: 12 },
  retryText: { fontSize: 12, fontWeight: "700" },
  aiRow: { flexDirection: "row", gap: 9, alignItems: "flex-start" },
  avatar: { width: 28, height: 28, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  aiBubble: { flex: 1, borderWidth: 1, borderRadius: 18, borderTopLeftRadius: 6, padding: 14 },
  aiHead: { fontSize: 15, fontWeight: "800", letterSpacing: -0.3, marginBottom: 4 },
  aiBody: { fontSize: 13, lineHeight: 19 },
  open: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 10, minHeight: 32 },
  openText: { fontSize: 13, fontWeight: "700" },
});
