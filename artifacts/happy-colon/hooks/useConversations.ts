import { useInfiniteQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@clerk/expo";
import type { AiMealAssistantResult } from "@workspace/api-client-react";
// customFetch is not re-exported from the package index; import the shared
// module directly so base URL + bearer token getter configuration is reused.
import { customFetch, ApiError } from "../../../lib/api-client-react/src/custom-fetch";

export type ConversationStatus = "ACTIVE" | "ARCHIVED";

export interface AiConversation {
  id: string;
  title: string;
  status: ConversationStatus;
  createdAt: string;
  updatedAt: string;
}

export interface SavedRequestOptions {
  prompt: string;
  mode: string;
  mealType: string;
  preferences: string;
  gutState: string;
  gutStateOther?: string;
  mealTypeOther?: string;
  imageAttached: boolean;
}

export interface AiConversationMessage {
  id: string;
  conversationId: string;
  role: "USER" | "ASSISTANT";
  content: string;
  sequence: number;
  createdAt: string;
  modelName: string | null;
  status: "PENDING" | "COMPLETED" | "FAILED";
  clientRequestId: string | null;
  error: string | null;
  metadata: { result?: AiMealAssistantResult; request?: SavedRequestOptions } | null;
}

interface ListPage { conversations: AiConversation[]; nextCursor: string | null }
interface ThreadPage { conversation: AiConversation; messages: AiConversationMessage[]; nextBeforeSequence: number | null }

export const CONVERSATIONS_ROOT = ["ai-conversations"] as const;
export const listKey = (owner: string | null | undefined) => [...CONVERSATIONS_ROOT, "list", owner ?? "anon"] as const;
export const threadKey = (owner: string | null | undefined, id: string | null) => [...CONVERSATIONS_ROOT, "thread", owner ?? "anon", id ?? "none"] as const;

export function errorMessage(e: unknown, fallback: string): string {
  if (e instanceof ApiError) {
    const d = e.data as { error?: unknown } | null;
    if (d && typeof d.error === "string" && d.error.trim()) return d.error;
    if (e.status === 401) return "Please sign in again.";
  }
  return fallback;
}

export function apiErrorData(e: unknown): { error?: string; conversationId?: string; userMessageId?: string } | null {
  if (e instanceof ApiError && e.data && typeof e.data === "object") return e.data as never;
  return null;
}

export function useConversationList() {
  const { isSignedIn, userId } = useAuth();
  return useInfiniteQuery({
    queryKey: listKey(userId),
    enabled: !!isSignedIn,
    initialPageParam: null as string | null,
    queryFn: ({ pageParam }) =>
      customFetch<ListPage>(
        `/api/ai/conversations?limit=20${pageParam ? `&cursor=${encodeURIComponent(pageParam)}` : ""}`,
        { responseType: "json" },
      ),
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });
}

export function useConversationThread(id: string | null) {
  const { isSignedIn, userId } = useAuth();
  const query = useInfiniteQuery({
    queryKey: threadKey(userId, id),
    enabled: !!isSignedIn && !!id,
    initialPageParam: null as number | null,
    queryFn: ({ pageParam }) =>
      customFetch<ThreadPage>(
        `/api/ai/conversations/${encodeURIComponent(id!)}?limit=100${pageParam != null ? `&beforeSequence=${pageParam}` : ""}`,
        { responseType: "json" },
      ),
    getNextPageParam: (last) => last.nextBeforeSequence ?? undefined,
  });
  const pages = query.data?.pages ?? [];
  const messages = pages
    .flatMap((p) => p.messages)
    .filter((m, i, arr) => arr.findIndex((x) => x.id === m.id) === i)
    .sort((a, b) => a.sequence - b.sequence);
  return { ...query, conversation: pages[0]?.conversation ?? null, messages };
}

export function useSetConversationStatus() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, status }: { id: string; status: ConversationStatus }) =>
      customFetch<{ conversation: AiConversation }>(`/api/ai/conversations/${encodeURIComponent(id)}`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
        headers: { "content-type": "application/json" },
        responseType: "json",
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: CONVERSATIONS_ROOT }),
  });
}

export function useDeleteConversation() {
  const qc = useQueryClient();
  const { userId } = useAuth();
  return useMutation({
    mutationFn: (id: string) =>
      customFetch<null>(`/api/ai/conversations/${encodeURIComponent(id)}`, { method: "DELETE" }),
    onSuccess: (_d, id) => {
      qc.removeQueries({ queryKey: threadKey(userId, id) });
      qc.invalidateQueries({ queryKey: listKey(userId) });
    },
  });
}
