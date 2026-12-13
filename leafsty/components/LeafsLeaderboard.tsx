"use client";

import React, { useEffect, useState } from "react";
import { Trophy, RefreshCw } from "lucide-react";

export default function LeafsLeaderboard({
  currentUserId,
}: {
  currentUserId: string;
}) {
  const [leaderboard, setLeaderboard] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const loadLeaderboard = async () => {
    if (!currentUserId) return;
    setLoading(true);
    try {
      const res = await fetch("/api/leafs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "leaderboard",
          userId: currentUserId,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (Array.isArray(data?.leaderboard)) {
        setLeaderboard(data.leaderboard);
      }
    } catch {
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLeaderboard();
    const onSync = () => loadLeaderboard();
    window.addEventListener("leafsty:leafs-updated", onSync);
    return () => window.removeEventListener("leafsty:leafs-updated", onSync);
  }, [currentUserId]);

  return (
    <div className="space-y-3 text-emerald-50">
      <div className="flex items-center justify-between p-3.5 rounded-2xl bg-[#0d261e] border border-emerald-500/25">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-amber-500/20 border border-amber-400/35 text-amber-300 flex items-center justify-center">
            <Trophy className="w-5 h-5" />
          </div>
          <div>
            <div className="text-sm font-extrabold text-white">
              Leafs-terboard
            </div>
            <div className="text-[11px] text-emerald-300/70">
              Top Leaf collectors across Leafsty
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={loadLeaderboard}
          title="Refresh Leaderboard"
          className="p-2 rounded-xl bg-[#061410] hover:bg-emerald-500/20 border border-emerald-500/25 text-emerald-200 cursor-pointer"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
        </button>
      </div>

      {loading && leaderboard.length === 0 ? (
        <div className="py-8 text-center text-xs text-emerald-300/70">
          Loading leaderboard...
        </div>
      ) : leaderboard.length === 0 ? (
        <div className="py-8 text-center text-xs text-emerald-300/70">
          No users ranked yet.
        </div>
      ) : (
        <div className="space-y-2">
          {leaderboard.map((entry, idx) => {
            const isMe =
              String(entry.id || "").toLowerCase() ===
              currentUserId.toLowerCase();

            return (
              <div
                key={entry.id}
                className={`flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-2xl border ${
                  isMe
                    ? "bg-emerald-500/15 border-emerald-400/45"
                    : "bg-[#0d261e] border-emerald-500/15"
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className={`w-6 text-center text-xs font-black ${
                      idx === 0
                        ? "text-amber-400"
                        : idx === 1
                        ? "text-zinc-300"
                        : idx === 2
                        ? "text-amber-600"
                        : "text-emerald-400/70"
                    }`}
                  >
                    #{idx + 1}
                  </span>

                  <div className="w-8 h-8 rounded-full bg-emerald-600 text-white font-extrabold text-xs flex items-center justify-center overflow-hidden shrink-0">
                    {entry.image ? (
                      <img
                        src={entry.image}
                        alt={entry.name}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      String(entry.name || "U").charAt(0).toUpperCase()
                    )}
                  </div>

                  <div className="min-w-0">
                    <div className="text-xs font-extrabold text-white truncate">
                      {entry.name} {isMe && "(You)"}
                    </div>
                    <div className="text-[10px] text-emerald-300/65 truncate">
                      @{entry.id}
                    </div>
                  </div>
                </div>

                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#061410] border border-emerald-500/20 text-xs font-black text-emerald-200 shrink-0">
                  <img
                    src="/leafstyToken.png"
                    alt="Leafs"
                    className="w-3.5 h-3.5 object-contain"
                  />
                  <span>{Number(entry.leafs || 0).toLocaleString()}</span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
