"use client";

import React, { useEffect, useState } from "react";
import { Gift, Send, Trophy, X, Sparkles } from "lucide-react";
import LeafTokenIcon from "./LeafTokenIcon";

interface LeafsWalletButtonProps {
  currentUserId: string;
}

function getLocalDateKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export default function LeafsWalletButton({
  currentUserId,
}: LeafsWalletButtonProps) {
  const [open, setOpen] = useState(false);
  const [leafs, setLeafs] = useState<number>(100);
  const [canClaimDaily, setCanClaimDaily] = useState<boolean>(false);
  const [claiming, setClaiming] = useState(false);

  const [tipTarget, setTipTarget] = useState("");
  const [tipAmount, setTipAmount] = useState("25");
  const [tipping, setTipping] = useState(false);

  const [leaderboard, setLeaderboard] = useState<any[]>([]);
  const [statusMsg, setStatusMsg] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);

  const loadWallet = async () => {
    if (!currentUserId) return;
    try {
      const [balRes, lbRes] = await Promise.all([
        fetch("/api/leafs", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "balance",
            userId: currentUserId,
            localDate: getLocalDateKey(),
          }),
        }),
        fetch("/api/leafs", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "leaderboard",
            userId: currentUserId,
          }),
        }),
      ]);

      const balData = await balRes.json().catch(() => ({}));
      if (balRes.ok && typeof balData.leafs === "number") {
        setLeafs(balData.leafs);
        setCanClaimDaily(Boolean(balData.canClaimDaily));
      }

      const lbData = await lbRes.json().catch(() => ({}));
      if (lbRes.ok && Array.isArray(lbData.leaderboard)) {
        setLeaderboard(lbData.leaderboard);
      }
    } catch {}
  };

  useEffect(() => {
    loadWallet();
    const onSync = () => loadWallet();
    window.addEventListener("leafsty:leafs-updated", onSync);
    return () => window.removeEventListener("leafsty:leafs-updated", onSync);
  }, [currentUserId]);

  useEffect(() => {
    if (open) {
      setStatusMsg(null);
      loadWallet();
    }
  }, [open]);

  useEffect(() => {
    const now = new Date();
    const nextMidnight = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() + 1,
      0,
      0,
      1
    );
    const msUntilMidnight = nextMidnight.getTime() - now.getTime();
    const timer = setTimeout(() => {
      loadWallet();
    }, msUntilMidnight);
    return () => clearTimeout(timer);
  }, [currentUserId, canClaimDaily]);

  const handleClaimDaily = async () => {
    if (!currentUserId || claiming || !canClaimDaily) return;
    setClaiming(true);
    setStatusMsg(null);
    try {
      const res = await fetch("/api/leafs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "daily",
          userId: currentUserId,
          localDate: getLocalDateKey(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || "Already claimed today");
      setLeafs(Number(data.leafs ?? leafs));
      setCanClaimDaily(false);
      setStatusMsg({
        type: "ok",
        text: `+${data.added || 150} Daily Leafs claimed!`,
      });
      window.dispatchEvent(new Event("leafsty:leafs-updated"));
    } catch (err: any) {
      setStatusMsg({
        type: "err",
        text: err?.message || "Could not claim daily Leafs",
      });
    } finally {
      setClaiming(false);
    }
  };

  const handleSendTip = async (e: React.FormEvent) => {
    e.preventDefault();
    const target = tipTarget.trim().replace(/^@+/, "").toLowerCase();
    const amt = Math.floor(Number(tipAmount || 0));
    if (!target || amt < 1 || tipping) return;

    setTipping(true);
    setStatusMsg(null);
    try {
      const res = await fetch("/api/leafs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "tip",
          userId: currentUserId,
          targetUserId: target,
          amount: amt,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || "Tip failed");
      setLeafs(Number(data.leafs ?? leafs));
      setTipTarget("");
      setStatusMsg({
        type: "ok",
        text: `Sent ${amt} Leafs to @${target}!`,
      });
      window.dispatchEvent(new Event("leafsty:leafs-updated"));
      loadWallet();
    } catch (err: any) {
      setStatusMsg({
        type: "err",
        text: err?.message || "Could not send Leafs",
      });
    } finally {
      setTipping(false);
    }
  };
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        title="Leafs Wallet, Daily Reward & Tipping"
        className="px-2.5 py-1.5 rounded-xl bg-[#0d261e] hover:bg-emerald-500/20 border border-emerald-500/25 text-emerald-200 hover:text-white text-xs font-extrabold inline-flex items-center gap-1.5 transition cursor-pointer"
      >
        <LeafTokenIcon className="w-4 h-4" />
        <span>{leafs.toLocaleString()}</span>
      </button>

      {open && (
        <div
          onClick={() => setOpen(false)}
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4 select-none"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm max-h-[86vh] overflow-y-auto rounded-3xl bg-[#081914] border border-emerald-500/30 shadow-2xl p-5 text-emerald-50 space-y-4"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-emerald-500/15 border border-emerald-400/30 text-emerald-300 flex items-center justify-center">
                  <LeafTokenIcon className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-extrabold text-white">
                    Leafs Wallet
                  </h3>
                  <p className="text-[11px] text-emerald-300/70">
                    Balance: {leafs.toLocaleString()} Leafs
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="w-8 h-8 rounded-full bg-[#0d261e] border border-emerald-500/25 flex items-center justify-center text-emerald-200 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {statusMsg && (
              <div
                className={`px-3 py-2 rounded-xl text-xs font-bold border ${
                  statusMsg.type === "ok"
                    ? "bg-emerald-500/15 border-emerald-400/35 text-emerald-200"
                    : "bg-red-500/15 border-red-500/30 text-red-300"
                }`}
              >
                {statusMsg.text}
              </div>
            )}

            <div className="p-3.5 rounded-2xl bg-[#061410] border border-emerald-500/20 flex items-center justify-between gap-3">
              <div>
                <div className="text-xs font-extrabold text-white flex items-center gap-1.5">
                  <Gift className="w-3.5 h-3.5 text-amber-400" />
                  <span>Daily Leaf Harvest</span>
                </div>
                <div className="text-[11px] text-emerald-300/65 mt-0.5">
                  Claim +150 free Leafs · Resets at 12:00 AM
                </div>
              </div>
              <button
                type="button"
                disabled={!canClaimDaily || claiming}
                onClick={handleClaimDaily}
                className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-45 text-white text-xs font-extrabold cursor-pointer shrink-0"
              >
                {claiming
                  ? "Claiming..."
                  : canClaimDaily
                  ? "Claim +150"
                  : "Claimed"}
              </button>
            </div>

            <form
              onSubmit={handleSendTip}
              className="p-3.5 rounded-2xl bg-[#061410] border border-emerald-500/20 space-y-2.5"
            >
              <div className="text-xs font-extrabold text-white flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
                <span>Gift Leafs to a Friend</span>
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={tipTarget}
                  onChange={(e) => setTipTarget(e.target.value)}
                  placeholder="@username"
                  className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-[#0d261e] border border-emerald-500/25 text-xs text-white placeholder:text-emerald-300/40 focus:outline-none focus:border-emerald-400"
                />
                <input
                  type="number"
                  min={1}
                  max={50000}
                  value={tipAmount}
                  onChange={(e) => setTipAmount(e.target.value)}
                  className="w-20 px-2.5 py-2 rounded-xl bg-[#0d261e] border border-emerald-500/25 text-xs text-white focus:outline-none focus:border-emerald-400"
                />
              </div>
              <button
                type="submit"
                disabled={tipping || !tipTarget.trim()}
                className="w-full py-2 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-45 text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{tipping ? "Sending..." : "Send Leafs"}</span>
              </button>
            </form>

            {leaderboard.length > 0 && (
              <div className="p-3.5 rounded-2xl bg-[#061410] border border-emerald-500/20 space-y-2">
                <div className="text-[11px] font-extrabold uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
                  <Trophy className="w-3.5 h-3.5" />
                  <span>Top Leaf Collectors</span>
                </div>
                <div className="space-y-1.5">
                  {leaderboard.slice(0, 5).map((entry: any, idx: number) => (
                    <div
                      key={entry.id || idx}
                      className="flex items-center justify-between text-xs px-2.5 py-1.5 rounded-xl bg-[#0d261e]"
                    >
                      <span className="font-bold text-emerald-100 truncate">
                        #{idx + 1} {entry.displayName || entry.name || entry.id}
                      </span>
                      <span className="font-extrabold text-emerald-300 inline-flex items-center gap-1 shrink-0">
                        <span>{Number(entry.leafs || 0).toLocaleString()}</span>
                        <LeafTokenIcon className="w-3.5 h-3.5" />
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
