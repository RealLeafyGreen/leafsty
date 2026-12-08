"use client";

import React, { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { ShieldCheck, Users, Hash, ArrowRight, AlertCircle } from "lucide-react";

export default function ServerInvitePage() {
  const params = useParams();
  const router = useRouter();
  const code = decodeURIComponent(String(params?.code || "")).trim();

  const [loading, setLoading] = useState(true);
  const [joining, setJoining] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [serverInfo, setServerInfo] = useState<{
    name: string;
    image?: string;
    channelCount: number;
    memberCount: number;
  } | null>(null);

  const [currentUser, setCurrentUser] = useState<any>(null);

  useEffect(() => {
    try {
      const raw = JSON.parse(localStorage.getItem("leafsty_user") || "null");
      if (raw?.id) setCurrentUser(raw);
    } catch {}
  }, []);

  useEffect(() => {
    if (!code) return;
    setLoading(true);
    fetch("/api/invite", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "lookup", code }),
    })
      .then(async (r) => {
        const d = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(d?.error || "Invalid invite");
        setServerInfo(d.server);
      })
      .catch((err) => setError(err?.message || "Invite not found"))
      .finally(() => setLoading(false));
  }, [code]);

  const handleAcceptInvite = async () => {
    if (!currentUser?.id) {
      // Save pending invite so user joins right after signing in
      try {
        localStorage.setItem("leafsty_pending_invite", code);
      } catch {}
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
          action: "join",
          code,
          userId: String(currentUser.id).toLowerCase(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || "Could not join server");

      try {
        localStorage.setItem("leafsty_auto_select_server", data.serverName);
      } catch {}
      router.push("/");
    } catch (err: any) {
      setError(err?.message || "Failed to join server");
    } finally {
      setJoining(false);
    }
  };

  return (
    <div className="min-h-screen w-screen bg-[#071410] text-emerald-50 flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-3xl bg-[#081914] border border-emerald-500/25 p-7 shadow-2xl text-center space-y-5">
        {loading ? (
          <div className="py-8 flex flex-col items-center gap-3">
            <div className="w-8 h-8 rounded-full border-2 border-emerald-400 border-t-transparent animate-spin" />
            <p className="text-xs font-bold text-emerald-300">
              Checking server invite...
            </p>
          </div>
        ) : error ? (
          <div className="py-4 space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-red-500/15 border border-red-500/30 text-red-400 flex items-center justify-center mx-auto">
              <AlertCircle className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-lg font-extrabold text-white">
                Invite Invalid or Expired
              </h1>
              <p className="text-xs text-red-300/85 mt-1">{error}</p>
            </div>
            <button
              type="button"
              onClick={() => router.push("/")}
              className="w-full py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold cursor-pointer"
            >
              Return to Leafsty
            </button>
          </div>
        ) : (
          serverInfo && (
            <>
              <div className="flex flex-col items-center gap-3">
                <div className="w-16 h-16 rounded-2xl bg-emerald-600 text-white font-black text-2xl flex items-center justify-center overflow-hidden shadow-lg border border-emerald-400/30">
                  {serverInfo.image ? (
                    <img
                      src={serverInfo.image}
                      alt={serverInfo.name}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    serverInfo.name.charAt(0).toUpperCase()
                  )}
                </div>

                <div>
                  <div className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-400">
                    You&apos;ve been invited to join
                  </div>
                  <h1 className="text-xl font-extrabold text-white mt-0.5">
                    {serverInfo.name}
                  </h1>
                </div>

                <div className="flex items-center justify-center gap-4 text-xs text-emerald-200/80">
                  <span className="flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5 text-emerald-400" />
                    <span>{serverInfo.memberCount} Members</span>
                  </span>
                  <span className="flex items-center gap-1.5">
                    <Hash className="w-3.5 h-3.5 text-emerald-400" />
                    <span>{serverInfo.channelCount} Channels</span>
                  </span>
                </div>

                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-400/25 text-[11px] font-bold text-emerald-300">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>End-to-End Encrypted Space</span>
                </div>
              </div>

              <button
                type="button"
                onClick={handleAcceptInvite}
                disabled={joining}
                className="w-full py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-sm font-extrabold flex items-center justify-center gap-2 cursor-pointer shadow-lg"
              >
                <span>
                  {joining
                    ? "Joining Server..."
                    : currentUser?.id
                    ? `Accept Invite as @${currentUser.id}`
                    : "Sign In to Accept Invite"}
                </span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </>
          )
        )}
      </div>
    </div>
  );
}
