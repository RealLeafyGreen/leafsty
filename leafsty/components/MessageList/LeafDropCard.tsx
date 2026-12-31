"use client";

import React, { useEffect, useState } from "react";
import { useChatContext } from "stream-chat-react";
import { Gift, Sparkles, CheckCircle2, Loader2 } from "lucide-react";

interface LeafDropCardProps {
  dropId: string;
  amount: number;
  senderName: string;
  createdAt?: number;
  activeChannel?: any;
}

export default function LeafDropCard({
  dropId,
  amount,
  senderName,
  createdAt,
  activeChannel,
}: LeafDropCardProps) {
  const { client } = useChatContext() as any;
  const currentUserId = String(client?.userID || client?.user?.id || "").toLowerCase();
  const [claimedBy, setClaimedBy] = useState<string | null>(null);
  const [claimSpeedSec, setClaimSpeedSec] = useState<string | null>(null);
  const [claiming, setClaiming] = useState(false);

  useEffect(() => {
    if (!activeChannel?.on || !dropId) return;
    const onEvent = (e: any) => {
      if (e?.type === "leafsty_drop_claimed" && String(e?.dropId) === dropId) {
        setClaimedBy(String(e.claimedBy || "Someone"));
        if (e.speedSec) setClaimSpeedSec(String(e.speedSec));
      }
    };
    activeChannel.on("leafsty_drop_claimed", onEvent);
    return () => {
      activeChannel.off?.("leafsty_drop_claimed", onEvent);
    };
  }, [activeChannel, dropId]);

  const handleClaim = async () => {
    if (claiming || claimedBy || !currentUserId || !dropId) return;
    setClaiming(true);
    try {
      const res = await fetch("/api/leafs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "claim-drop",
          userId: currentUserId,
          dropId,
        }),
      });
      const data = await res.json().catch(() => ({}));
      const winner = String(data?.drop?.claimedBy || currentUserId);
      const started = Number(data?.drop?.createdAt || createdAt || Date.now());
      const finished = Number(data?.drop?.claimedAt || Date.now());
      const speed = Math.max(0.1, (finished - started) / 1000).toFixed(1);

      setClaimedBy(winner);
      setClaimSpeedSec(speed);

      if (data?.ok) {
        window.dispatchEvent(new Event("leafsty:leafs-updated"));
      }

      await activeChannel
        ?.sendEvent?.({
          type: "leafsty_drop_claimed" as any,
          dropId,
          claimedBy: winner,
          speedSec: speed,
        })
        .catch(() => {});
    } finally {
      setClaiming(false);
    }
  };

  const isClaimed = Boolean(claimedBy);
  const wonByMe = claimedBy?.toLowerCase() === currentUserId;

  return (
    <div
      className={`my-1 w-72 max-w-full rounded-2xl border p-3.5 transition-all shadow-xl ${
        isClaimed
          ? "bg-[#061410]/80 border-emerald-500/20 opacity-90"
          : "bg-gradient-to-br from-[#0b291f] via-[#081f17] to-[#05140f] border-emerald-400/50 shadow-emerald-950/50"
      }`}
    >
      <div className="flex items-center gap-2.5">
        <div
          className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
            isClaimed
              ? "bg-emerald-500/10 text-emerald-400/60"
              : "bg-emerald-500/25 border border-emerald-400/40 text-emerald-300"
          }`}
        >
          <Gift className="w-5 h-5" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wider text-emerald-400">
            <Sparkles className="w-3 h-3" />
            <span>Leaf Drop</span>
          </div>
          <div className="text-sm font-black text-white truncate">
            {amount.toLocaleString()} Leafs
          </div>
          <div className="text-[11px] text-emerald-300/70 truncate">
            Dropped by @{senderName}
          </div>
        </div>
      </div>

      <div className="mt-3">
        {isClaimed ? (
          <div className="w-full py-2 px-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-xs font-bold text-emerald-200 flex items-center justify-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <span className="truncate">
              {wonByMe ? "You claimed this" : `Claimed by @${claimedBy}`}
              {claimSpeedSec ? ` in ${claimSpeedSec}s` : ""}
            </span>
          </div>
        ) : (
          <button
            type="button"
            onClick={handleClaim}
            disabled={claiming}
            className="w-full py-2 px-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 active:scale-[0.98] disabled:opacity-50 text-emerald-950 text-xs font-black shadow-lg shadow-emerald-500/20 flex items-center justify-center gap-1.5 transition cursor-pointer"
          >
            {claiming ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <>
                <Gift className="w-3.5 h-3.5" />
                <span>Claim {amount.toLocaleString()} Leafs</span>
              </>
            )}
          </button>
        )}
      </div>
    </div>
  );
}