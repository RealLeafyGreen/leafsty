"use client";

import React, { useEffect, useState } from "react";
import { Gift, Send, Sparkles, X } from "lucide-react";

export default function LeafsWalletButton({
  currentUserId,
}: {
  currentUserId: string;
}) {
  const [leafs, setLeafs] = useState<number>(100);
  const [canClaimDaily, setCanClaimDaily] = useState<boolean>(false);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [tipUser, setTipUser] = useState("");
  const [tipAmount, setTipAmount] = useState("25");

  const refreshBalance = async () => {
    if (!currentUserId) return;
    try {
      const res = await fetch("/api/leafs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "balance", userId: currentUserId }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && typeof data?.leafs === "number") {
        setLeafs(data.leafs);
        setCanClaimDaily(Boolean(data.canClaimDaily));
      }
    } catch {}
  };

  useEffect(() => {
    refreshBalance();
    const onSync = () => refreshBalance();
    window.addEventListener("leafsty:leafs-updated", onSync);
    return () => window.removeEventListener("leafsty:leafs-updated", onSync);
  }, [currentUserId]);

  const handleClaimDaily = async () => {
    if (busy || !currentUserId) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/leafs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "daily", userId: currentUserId }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || "Could not claim daily Leafs");
      setLeafs(data.leafs);
      setCanClaimDaily(false);
      setNotice(`+${data.added || 150} Leafs claimed!`);
    } catch (err: any) {
      setError(err?.message || "Could not claim daily Leafs");
    } finally {
      setBusy(false);
    }
  };

  const handleSendTip = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy || !currentUserId || !tipUser.trim()) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/leafs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "tip",
          userId: currentUserId,
          targetUserId: tipUser.trim(),
          amount: Number(tipAmount || 0),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || "Tip failed");
      setLeafs(data.leafs);
      setTipUser("");
      setNotice(`Sent ${data.amount} Leafs to @${data.targetUserId}!`);
    } catch (err: any) {
      setError(err?.message || "Tip failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => {
          setOpen((v) => !v);
          setError(null);
          setNotice(null);
        }}
        title="Leafs"
        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/35 text-xs font-extrabold text-emerald-100 cursor-pointer transition"
      >
        <img
          src="/leafstyToken.png"
          alt="Leafs"
          className="w-4 h-4 object-contain"
        />
        <span>{leafs.toLocaleString()}</span>
        {canClaimDaily && (
          <span className="w-2 h-2 rounded-full bg-amber-400 animate-ping" />
        )}
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-72 sm:w-80 rounded-2xl bg-[#081914] border border-emerald-500/35 shadow-2xl p-4 text-emerald-50 z-50 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <img
                src="/leafstyToken.png"
                alt="Leafs"
                className="w-7 h-7 object-contain"
              />
              <div>
                <div className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-400">
                  Leafsty Wallet
                </div>
                <div className="text-base font-black text-white">
                  {leafs.toLocaleString()} Leafs
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="p-1 rounded-lg text-emerald-300/60 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {notice && (
            <div className="px-3 py-1.5 rounded-xl bg-emerald-500/20 border border-emerald-400/40 text-xs font-bold text-emerald-200 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span>{notice}</span>
            </div>
          )}

          {error && (
            <div className="px-3 py-1.5 rounded-xl bg-red-500/15 border border-red-500/30 text-xs text-red-300">
              {error}
            </div>
          )}

          <button
            type="button"
            onClick={handleClaimDaily}
            disabled={busy || !canClaimDaily}
            className="w-full py-2 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-45 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Gift className="w-3.5 h-3.5" />
            <span>
              {canClaimDaily
                ? "Claim Daily +150 Leafs"
                : "Daily Leafs Claimed"}
            </span>
          </button>

          <form
            onSubmit={handleSendTip}
            className="pt-2 border-t border-emerald-500/15 space-y-2"
          >
            <div className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-400/80">
              Gift Leafs to a Friend
            </div>
            <div className="flex gap-1.5">
              <input
                type="text"
                value={tipUser}
                onChange={(e) => setTipUser(e.target.value)}
                placeholder="@username"
                className="flex-1 min-w-0 px-2.5 py-1.5 rounded-xl bg-[#0d261e] border border-emerald-500/25 text-xs text-white focus:outline-none focus:border-emerald-400"
              />
              <input
                type="number"
                min={1}
                value={tipAmount}
                onChange={(e) => setTipAmount(e.target.value)}
                className="w-20 px-2.5 py-1.5 rounded-xl bg-[#0d261e] border border-emerald-500/25 text-xs text-white focus:outline-none focus:border-emerald-400"
              />
            </div>
            <button
              type="submit"
              disabled={busy || !tipUser.trim()}
              className="w-full py-1.5 px-3 rounded-xl bg-[#0d261e] hover:bg-emerald-500/20 border border-emerald-400/30 text-emerald-200 text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-45"
            >
              <Send className="w-3 h-3" />
              <span>Send Leafs</span>
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
