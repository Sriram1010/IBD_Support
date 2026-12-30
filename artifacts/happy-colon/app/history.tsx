import React, { useEffect, useMemo, useState } from "react";
import { withZoom } from "@/components/FloatingCard";
import { ActivityIndicator, Alert, FlatList, Platform, RefreshControl, StyleSheet, Text, TouchableOpacity, useColorScheme, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "@clerk/expo";

import Colors from "@/constants/colors";
import { useGuideSession } from "@/context/GuideSessionContext";
import { AiConversation, errorMessage, useConversationList, useDeleteConversation, useSetConversationStatus } from "@/hooks/useConversations";

function relDate(iso: string) {
  const d = new Date(iso);
  const days = Math.floor((Date.now() - d.getTime()) / 86400000);
  if (days < 1) return d.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
  if (days < 7) return d.toLocaleDateString(undefined, { weekday: "short" });
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

function HistoryScreen() {
  const colors = Colors[useColorScheme() === "dark" ? "dark" : "light"];
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { isSignedIn } = useAuth();
  const { activeConversationId, openConversation, newConversation } = useGuideSession();
  const [filter, setFilter] = useState<"ACTIVE" | "ARCHIVED">("ACTIVE");
  const [actionId, setActionId] = useState<string | null>(null);
  const list = useConversationList();
  const setStatus = useSetConversationStatus();
  const del = useDeleteConversation();

  const all = useMemo(() => list.data?.pages.flatMap((p) => p.conversations) ?? [], [list.data]);
  const items = all.filter((c) => c.status === filter);
  // The API pages across both statuses; keep pulling pages until the selected tab has enough rows or the list ends.
  const { hasNextPage, isFetchingNextPage, isError, fetchNextPage } = list;
  useEffect(() => {
    if (items.length < 12 && hasNextPage && !isFetchingNextPage && !isError) void fetchNextPage();
  }, [items.length, hasNextPage, isFetchingNextPage, isError, fetchNextPage, filter]);
  const filling = items.length === 0 && (hasNextPage || isFetchingNextPage);

  const topPad = Platform.OS === "web" ? 67 + insets.top : insets.top + 6;

  const close = () => (router.canGoBack() ? router.back() : router.replace("/"));

  const confirmDelete = (c: AiConversation) => {
    const erase = () => del.mutate(c.id, {
      onSuccess: () => { setActionId(null); if (activeConversationId === c.id) newConversation(); },
      onError: (e) => Alert.alert("Could not delete", errorMessage(e, "Please try again.")),
    });
    const warning = `"${c.title || "Untitled"}" and every message in it will be erased from the cloud. This cannot be undone.`;
    if (Platform.OS === "web") {
      if (window.confirm(`Delete permanently?\n${warning}`)) erase();
      return;
    }
    Alert.alert("Delete permanently?", warning, [
      { text: "Cancel", style: "cancel" },
      { text: "Delete", style: "destructive", onPress: erase },
    ]);
  };

  const actions = (c: AiConversation) =>
    Alert.alert(c.title || "Conversation", undefined, [
      { text: "Cancel", style: "cancel" },
      { text: c.status === "ACTIVE" ? "Archive" : "Unarchive", onPress: () => setStatus.mutate({ id: c.id, status: c.status === "ACTIVE" ? "ARCHIVED" : "ACTIVE" }, { onError: (e) => Alert.alert("Could not update", errorMessage(e, "Please try again.")) }) },
      { text: "Delete permanently", style: "destructive", onPress: () => confirmDelete(c) },
    ]);

  const header = (
    <View style={[s.header, { paddingTop: topPad }]}>
      <View style={s.headRow}>
        <View style={{ flex: 1 }}>
          <Text style={[s.eyebrow, { color: colors.teal }]}>GUIDE HISTORY</Text>
          <Text style={[s.title, { color: colors.text }]}>Past conversations</Text>
        </View>
        <TouchableOpacity testID="history-close" accessibilityRole="button" accessibilityLabel="Close history" onPress={close} style={s.iconBtn}><Feather name="x" size={22} color={colors.text} /></TouchableOpacity>
      </View>
      {isSignedIn && (
        <>
          <TouchableOpacity testID="history-new" accessibilityRole="button" onPress={() => { newConversation(); close(); }} style={[s.newBtn, { backgroundColor: colors.purple }]}>
            <Feather name="plus" size={17} color={colors.background} /><Text style={[s.newText, { color: colors.background }]}>New conversation</Text>
          </TouchableOpacity>
          <View style={[s.seg, { backgroundColor: colors.inputBg }]}>
            {(["ACTIVE", "ARCHIVED"] as const).map((f) => (
              <TouchableOpacity key={f} accessibilityRole="tab" accessibilityState={{ selected: filter === f }} onPress={() => setFilter(f)} style={[s.segBtn, filter === f && { backgroundColor: colors.card }]}>
                <Text style={[s.segText, { color: filter === f ? colors.text : colors.textSecondary }]}>{f === "ACTIVE" ? "Active" : "Archived"}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </>
      )}
    </View>
  );

  const Empty = ({ icon, title, body, cta }: { icon: React.ComponentProps<typeof Feather>["name"]; title: string; body: string; cta?: { label: string; onPress: () => void } }) => (
    <View style={s.empty}>
      <View style={[s.emptyIcon, { backgroundColor: colors.leafLight }]}><Feather name={icon} size={24} color={colors.leaf} /></View>
      <Text style={[s.emptyTitle, { color: colors.text }]}>{title}</Text>
      <Text style={[s.emptyBody, { color: colors.textSecondary }]}>{body}</Text>
      {cta && <TouchableOpacity onPress={cta.onPress} style={[s.emptyCta, { borderColor: colors.leaf }]}><Text style={[s.emptyCtaText, { color: colors.leaf }]}>{cta.label}</Text></TouchableOpacity>}
    </View>
  );

  if (!isSignedIn) {
    return (
      <View style={[s.root, { backgroundColor: colors.background }]}>
        {header}
        <Empty icon="lock" title="Sign in to see history" body="Saved Guide conversations live in your account. Your Diary is still here without one." cta={{ label: "Sign in", onPress: () => router.push("/sign-in") }} />
      </View>
    );
  }

  return (
    <View style={[s.root, { backgroundColor: colors.background }]}>
      <FlatList
        data={items}
        keyExtractor={(c) => c.id}
        ListHeaderComponent={header}
        contentContainerStyle={{ paddingBottom: insets.bottom + 34 }}
        refreshControl={<RefreshControl refreshing={list.isRefetching && !list.isFetchingNextPage} onRefresh={() => { void list.refetch(); }} tintColor={colors.teal} />}
        onEndReachedThreshold={0.4}
        onEndReached={() => { if (list.hasNextPage && !list.isFetchingNextPage) list.fetchNextPage(); }}
        ListEmptyComponent={
          list.isLoading || (filling && !list.isError) ? (
            <View style={{ paddingHorizontal: 20, gap: 10 }}>{[0, 1, 2, 3].map((i) => <View key={i} style={[s.skel, { backgroundColor: colors.inputBg }]} />)}</View>
          ) : list.isError ? (
            <Empty icon="cloud-off" title="History did not load" body={errorMessage(list.error, "Check your connection and try again.")} cta={{ label: "Try again", onPress: () => list.refetch() }} />
          ) : filter === "ACTIVE" ? (
            <Empty icon="message-circle" title="No conversations yet" body="Questions you ask the Guide will gather here, ready to pick back up." cta={{ label: "Ask the Guide", onPress: () => { newConversation(); close(); } }} />
          ) : (
            <Empty icon="archive" title="Nothing archived" body="Archive a conversation to tuck it away without deleting it." />
          )
        }
        ListFooterComponent={
          list.hasNextPage ? (
            <TouchableOpacity testID="history-load-more" onPress={() => list.fetchNextPage()} disabled={list.isFetchingNextPage} style={[s.more, { borderColor: colors.border }]}>
              {list.isFetchingNextPage ? <ActivityIndicator color={colors.teal} /> : <Text style={[s.moreText, { color: colors.teal }]}>Load more</Text>}
            </TouchableOpacity>
          ) : undefined
        }
        renderItem={({ item: c }) => {
          const active = c.id === activeConversationId;
          return (
            <View style={[s.row, { borderBottomColor: colors.borderLight }]}>
              <TouchableOpacity testID={`history-open-${c.id}`} accessibilityRole="button" accessibilityLabel={`Open ${c.title || "conversation"}`} style={s.rowMain} onPress={() => { openConversation(c.id); close(); }}>
                <View style={[s.dot, { backgroundColor: active ? colors.leaf : c.status === "ARCHIVED" ? colors.border : colors.leafLight }]} />
                <View style={{ flex: 1 }}>
                  <Text style={[s.rowTitle, { color: colors.text }]} numberOfLines={2}>{c.title || "Untitled conversation"}</Text>
                  <Text style={[s.rowMeta, { color: colors.textSecondary }]}>{active ? "Open now · " : ""}{relDate(c.updatedAt)}</Text>
                </View>
              </TouchableOpacity>
              {Platform.OS === "web" && actionId === c.id && (
                <View>
                  <TouchableOpacity accessibilityRole="button" onPress={() => { setStatus.mutate({ id: c.id, status: c.status === "ACTIVE" ? "ARCHIVED" : "ACTIVE" }); setActionId(null); }} style={s.iconBtn}>
                    <Text style={{ color: colors.text }}>{c.status === "ACTIVE" ? "Archive" : "Unarchive"}</Text>
                  </TouchableOpacity>
                  <TouchableOpacity testID={`history-delete-${c.id}`} accessibilityRole="button" accessibilityLabel="Delete permanently" onPress={() => confirmDelete(c)} style={s.iconBtn}>
                    <Feather name="trash-2" size={20} color={colors.destructive} />
                  </TouchableOpacity>
                </View>
              )}
              <TouchableOpacity testID={`history-actions-${c.id}`} accessibilityRole="button" accessibilityLabel="Conversation actions" onPress={() => Platform.OS === "web" ? setActionId(actionId === c.id ? null : c.id) : actions(c)} style={s.iconBtn}>
                <Feather name="more-horizontal" size={20} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>
          );
        }}
      />
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1 },
  header: { paddingHorizontal: 20, paddingBottom: 12, gap: 14 },
  headRow: { flexDirection: "row", alignItems: "flex-start" },
  eyebrow: { fontSize: 10, fontWeight: "800", letterSpacing: 1.8, marginTop: 8 },
  title: { fontSize: 27, fontFamily: "BricolageGrotesque_700Bold", letterSpacing: -1, marginTop: 4 },
  iconBtn: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  newBtn: { flexDirection: "row", gap: 8, alignItems: "center", justifyContent: "center", minHeight: 48, borderRadius: 15 },
  newText: { fontSize: 15, fontWeight: "700" },
  seg: { flexDirection: "row", borderRadius: 13, padding: 3 },
  segBtn: { flex: 1, minHeight: 38, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  segText: { fontSize: 13, fontWeight: "700" },
  row: { flexDirection: "row", alignItems: "center", paddingLeft: 20, paddingRight: 8, borderBottomWidth: StyleSheet.hairlineWidth },
  rowMain: { flex: 1, flexDirection: "row", alignItems: "center", gap: 13, paddingVertical: 15 },
  dot: { width: 9, height: 9, borderRadius: 5 },
  rowTitle: { fontSize: 15, fontWeight: "700", lineHeight: 20 },
  rowMeta: { fontSize: 12, marginTop: 3 },
  skel: { height: 58, borderRadius: 14 },
  empty: { alignItems: "center", paddingHorizontal: 34, paddingTop: 50, gap: 10 },
  emptyIcon: { width: 56, height: 56, borderRadius: 20, alignItems: "center", justifyContent: "center", marginBottom: 6, transform: [{ rotate: "-6deg" }] },
  emptyTitle: { fontSize: 18, fontWeight: "800", letterSpacing: -0.4 },
  emptyBody: { fontSize: 14, lineHeight: 20, textAlign: "center" },
  emptyCta: { marginTop: 8, minHeight: 42, paddingHorizontal: 18, borderRadius: 14, borderWidth: 1.5, justifyContent: "center" },
  emptyCtaText: { fontSize: 14, fontWeight: "700" },
  more: { margin: 20, minHeight: 46, borderRadius: 14, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  moreText: { fontSize: 14, fontWeight: "700" },
});

export default withZoom(HistoryScreen);
