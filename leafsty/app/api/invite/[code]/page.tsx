"use client";

import React, { useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { Users, Check, ArrowRight, Loader2 } from "lucide-react";

function formatInviteTitle(rawCode: string): string {
  const cleaned = decodeURIComponent(rawCode || "")
    .replace(/^srv-/i, "")
    .replace(/-[a-z0-9]{4,6}$/i, "")
    .replace(/[-_]+/g, " ")
    .trim();
  if (!cleaned) return "Leafsty Server";
  return cleaned.replace(/\b\w/g, (c) => c.toUpperCase());
}

export default function ServerInvitePage() {
  const params = useParams();
  const router = useRouter();
  const rawCode = decodeURIComponent(String(params?.code || "")).trim();

  const serverName = useMemo(() => formatInviteTitle(rawCode), [rawCode]);
  const [joining, setJoining] = useState(false);
  const [joined, setJoined] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleJoin = async () => {
    if (!rawCode || joining) return;

    let userId = "";
    try {
      const saved = JSON.parse(localStorage.getItem("leafsty_user") || "null");
      userId = String(saved?.id || saved?.userId || "").trim().toLowerCase();
    } catch {}

    if (!userId) {
      localStorage.setItem("leafsty_pending_invite", rawCode);
      router.push("/");
      return;
    }

    setJoining(true);
    setError(null);
    try {
      const res = await fetch("/api/invite", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          serverName,
          inviteCode: rawCode,
          userId,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data?.error || "Could not join server.");
        return;
      }

      // Ensure the joined server appears immediately in the user's server rail
      try {
        const slug = serverName.toLowerCase().replace(/[^a-z0-9_-]+/g, "-");
        const existing = JSON.parse(
          localStorage.getItem("leafsty_servers") || "[]"
        );
        const list = Array.isArray(existing) ? existing : [];
        if (
          !list.some(
            (s: any) =>
              String(s?.id || "").toLowerCase() === slug ||
              String(s?.name || "").toLowerCase() === serverName.toLowerCase()
          )
        ) {
          list.push({
            id: slug,
            name: serverName,
            ownerId: "",
            members: [userId],
            channels: [
              {
                id: data?.channelId || `srv-${slug}-general`,
                name: "general",
                kind: "text",
              },
            ],
          });
          localStorage.setItem("leafsty_servers", JSON.stringify(list));
        }
        localStorage.setItem("leafsty_active_server_id", slug);
      } catch {}

      setJoined(true);
      window.setTimeout(() => router.push("/"), 600);
    } finally {
      setJoining(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#04120e] text-emerald-50 flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-3xl bg-[#081914] border border-emerald-500/30 p-6 text-center shadow-2xl space-y-4">
        <div className="w-16 h-16 mx-auto rounded-2xl bg-emerald-600/25 border border-emerald-400/40 text-emerald-200 flex items-center justify-center text-2xl font-black">
          {serverName.charAt(0).toUpperCase()}
        </div>

        <div>
          <div className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-400">
            You&apos;ve been invited to join
          </div>
          <h1 className="text-xl font-black text-white mt-0.5">{serverName}</h1>
          <div className="text-[11px] font-mono text-emerald-300/60 mt-1">
            Invite: {rawCode}
          </div>
        </div>

        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#0d261e] border border-emerald-500/20 text-[11px] font-bold text-emerald-200">
          <Users className="w-3.5 h-3.5 text-emerald-400" />
          <span>Leafsty Community Server</span>
        </div>

        {error && (
          <div className="text-xs font-bold text-red-300 bg-red-500/15 border border-red-500/30 px-3 py-2 rounded-xl">
            {error}
          </div>
        )}

        <button
          type="button"
          disabled={joining || joined}
          onClick={handleJoin}
          className="w-full py-3 px-4 rounded-2xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-60 text-emerald-950 text-xs font-black flex items-center justify-center gap-2 shadow-lg cursor-pointer"
        >
          {joined ? (
            <>
              <Check className="w-4 h-4" />
              <span>Joined! Opening Server...</span>
            </>
          ) : joining ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <>
              <span>Accept Invite &amp; Join</span>
              <ArrowRight className="w-4 h-4" />
            </>
          )}
        </button>
      </div>
    </div>
  );
}