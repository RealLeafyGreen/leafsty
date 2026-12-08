"use client";

import React, { useEffect, useState } from "react";
import { PhoneCall, Video, X } from "lucide-react";

export interface SavedCallSession {
  channelId: string;
  channelType: string;
  roomLabel: string;
  video: boolean;
  peerName?: string;
  peerImage?: string;
  savedAt: number;
}

export const REJOIN_CALL_KEY = "leafsty_rejoin_call_session";

export function saveRejoinCallSession(session: Omit<SavedCallSession, "savedAt">) {
  try {
    localStorage.setItem(
      REJOIN_CALL_KEY,
      JSON.stringify({ ...session, savedAt: Date.now() })
    );
  } catch {}
}

export function clearRejoinCallSession() {
  try {
    localStorage.removeItem(REJOIN_CALL_KEY);
  } catch {}
}

export default function RejoinCallPrompt({
  hasActiveCall,
  onRejoin,
}: {
  hasActiveCall: boolean;
  onRejoin: (session: SavedCallSession) => void;
}) {
  const [pendingSession, setPendingSession] =
    useState<SavedCallSession | null>(null);

  // Check on mount (after page refresh/update) AND when an active call ends
  useEffect(() => {
    if (hasActiveCall) {
      setPendingSession(null);
      return;
    }
    try {
      const raw = localStorage.getItem(REJOIN_CALL_KEY);
      if (!raw) return;
      const parsed: SavedCallSession = JSON.parse(raw);
      // Expire rejoin offer after 3 minutes
      if (parsed?.channelId && Date.now() - Number(parsed.savedAt || 0) < 180_000) {
        setPendingSession(parsed);
      } else {
        clearRejoinCallSession();
      }
    } catch {}
  }, [hasActiveCall]);

  // Warn before page refresh/close while actively in a call
  useEffect(() => {
    if (!hasActiveCall) return;
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [hasActiveCall]);

  if (!pendingSession || hasActiveCall) return null;

  const handleDismiss = () => {
    clearRejoinCallSession();
    setPendingSession(null);
  };

  const handleConfirmRejoin = () => {
    const target = pendingSession;
    setPendingSession(null);
    onRejoin(target);
  };

  return (
    <div className="fixed bottom-5 right-5 z-[95] w-80 sm:w-96 rounded-2xl bg-[#081914]/95 backdrop-blur-md border border-emerald-400/40 shadow-2xl p-4 text-emerald-50 animate-fadeIn">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-emerald-500/20 border border-emerald-400/35 text-emerald-300 flex items-center justify-center shrink-0">
            {pendingSession.video ? (
              <Video className="w-5 h-5" />
            ) : (
              <PhoneCall className="w-5 h-5" />
            )}
          </div>
          <div className="min-w-0">
            <div className="text-xs font-extrabold uppercase tracking-wider text-emerald-400">
              Disconnected from Call
            </div>
            <div className="text-sm font-extrabold text-white truncate">
              {pendingSession.roomLabel}
            </div>
            <p className="text-[11px] text-emerald-200/75 mt-0.5">
              Left by accident or refreshed? Jump right back in.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleDismiss}
          title="Dismiss"
          className="p-1 rounded-lg text-emerald-300/60 hover:text-white cursor-pointer shrink-0"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="mt-3.5 flex items-center gap-2">
        <button
          type="button"
          onClick={handleDismiss}
          className="flex-1 py-2 px-3 rounded-xl bg-[#0d261e] hover:bg-white/10 border border-emerald-500/20 text-xs font-bold text-emerald-200 cursor-pointer"
        >
          Dismiss
        </button>
        <button
          type="button"
          onClick={handleConfirmRejoin}
          className="flex-1 py-2 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer shadow-lg"
        >
          <PhoneCall className="w-3.5 h-3.5" />
          <span>Rejoin Call</span>
        </button>
      </div>
    </div>
  );
}
