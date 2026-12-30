import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useAuth } from "@clerk/expo";
import { useQueryClient } from "@tanstack/react-query";
import { setAuthTokenGetter } from "@workspace/api-client-react";

import { CONVERSATIONS_ROOT } from "@/hooks/useConversations";

/** Bump when the cloud-history disclosure changes; older acceptances no longer count. */
export const CLOUD_HISTORY_CONSENT_VERSION = 1;
const consentKey = (userId: string) => `hc_cloud_history_consent_v${CLOUD_HISTORY_CONSENT_VERSION}_${userId}`;

interface GuideSessionValue {
  activeConversationId: string | null;
  openConversation: (id: string) => void;
  newConversation: () => void;
  /** Incremented whenever local Guide UI state must be discarded (owner change, new conversation). */
  resetToken: number;
  historyConsent: boolean;
  historyConsentLoaded: boolean;
  grantHistoryConsent: () => Promise<void>;
  revokeHistoryConsent: () => Promise<void>;
}

const Ctx = createContext<GuideSessionValue | undefined>(undefined);

export function GuideSessionProvider({ children }: { children: React.ReactNode }) {
  const { getToken, userId, isLoaded } = useAuth();
  const queryClient = useQueryClient();
  const [activeConversationId, setActive] = useState<string | null>(null);
  const [resetToken, setResetToken] = useState(0);
  const [historyConsent, setHistoryConsent] = useState(false);
  const [historyConsentLoaded, setHistoryConsentLoaded] = useState(false);
  const prevOwner = useRef<string | null | undefined>(undefined);

  const getTokenRef = useRef(getToken);
  getTokenRef.current = getToken;
  useEffect(() => {
    setAuthTokenGetter(() => getTokenRef.current());
    return () => setAuthTokenGetter(null);
  }, []);

  // Owner change (sign-in, sign-out, account switch): drop every trace of the previous owner's history.
  useEffect(() => {
    if (!isLoaded) return;
    const owner = userId ?? null;
    if (prevOwner.current !== undefined && prevOwner.current !== owner) {
      queryClient.removeQueries({ queryKey: CONVERSATIONS_ROOT });
      setActive(null);
      setResetToken((t) => t + 1);
    }
    prevOwner.current = owner;
    setHistoryConsent(false);
    setHistoryConsentLoaded(false);
    if (!owner) { setHistoryConsentLoaded(true); return; }
    let cancelled = false;
    AsyncStorage.getItem(consentKey(owner))
      .then((v) => { if (!cancelled) setHistoryConsent(!!v); })
      .catch(() => undefined)
      .finally(() => { if (!cancelled) setHistoryConsentLoaded(true); });
    return () => { cancelled = true; };
  }, [userId, isLoaded, queryClient]);

  const openConversation = useCallback((id: string) => { setActive(id); setResetToken((t) => t + 1); }, []);
  const newConversation = useCallback(() => { setActive(null); setResetToken((t) => t + 1); }, []);

  const grantHistoryConsent = useCallback(async () => {
    if (!userId) throw new Error("Not signed in");
    await AsyncStorage.setItem(consentKey(userId), JSON.stringify({ version: CLOUD_HISTORY_CONSENT_VERSION, acceptedAt: new Date().toISOString() }));
    setHistoryConsent(true);
  }, [userId]);

  const revokeHistoryConsent = useCallback(async () => {
    if (!userId) return;
    await AsyncStorage.removeItem(consentKey(userId));
    setHistoryConsent(false);
  }, [userId]);

  return (
    <Ctx.Provider value={{ activeConversationId, openConversation, newConversation, resetToken, historyConsent, historyConsentLoaded, grantHistoryConsent, revokeHistoryConsent }}>
      {/* Drop screen-local answers in the same render as an account change, before paint. */}
      <React.Fragment key={userId ?? "signed-out"}>{children}</React.Fragment>
    </Ctx.Provider>
  );
}

export function useGuideSession() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useGuideSession must be used inside GuideSessionProvider");
  return v;
}
