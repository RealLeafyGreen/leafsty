"use client";

import React, { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { Users, Hash, CheckCircle2, AlertCircle, ArrowRight } from "lucide-react";

export default function InvitePage() {
  const params = useParams();
  const router = useRouter();
  const rawCode = Array.isArray(params?.code)
    ? params.code[0]
    : String(params?.code || "");

  const [loading, setLoading] = useState(true);
  const [joining, setJoining] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [serverInfo, setServerInfo] = useState<{
    name: string;
    image?: string;
    channelCount: number;
    memberCount: number;
  } | null>(null);

  useEffect(() => {
    if (!rawCode) {
      setError("Invalid invite link.");
      setLoading(false);
      return;
    }

    let cancelled = false;
    (async () => {
      try {
        setLoading(true);
        setError(null);
        const res = await fetch("/api/invite", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "lookup", code: rawCode }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(
            data?.error || "Invite link is invalid or expired."
          );
        }
        if (!cancelled) setServerInfo(data.server);
      } catch (err: any) {
        if (!cancelled) {
          setError(err?.message || "Could not load invite.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [rawCode]);

  const handleAcceptInvite = async () => {
    if (!rawCode || joining) return;
    let userId = "";
    try {
      const saved = JSON.parse(localStorage.getItem("leafsty_user") || "{}");
      userId = String(saved?.id || saved?.userId || "").trim().toLowerCase();
    } catch {}

    if (!userId) {
      setError("Please sign in to Leafsty first, then reopen this invite link.");
      return;
    }

    setJoining(true);
    setError(null);
    try {
      const res = await fetch("/api/invite", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "join", code: rawCode, userId }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data?.error || "Could not join server.");
      }

      const srvName = String(data.serverName || serverInfo?.name || rawCode);
      const srvKey = srvName.toLowerCase();

      try {
        const leftMap = JSON.parse(
          localStorage.getItem("leafsty_left_servers") || "{}"
        );
        if (leftMap[srvKey]) {
          delete leftMap[srvKey];
          localStorage.setItem("leafsty_left_servers", JSON.stringify(leftMap));
        }

        const existing = JSON.parse(
          localStorage.getItem("leafsty_servers_v1") || "[]"
        );
        const list = Array.isArray(existing) ? existing : [];
        if (
          !list.some(
            (s: any) =>
              String(s?.id || s?.name || "").trim().toLowerCase() === srvKey
          )
        ) {
          list.push({
            id: srvName,
            name: srvName,
            image: serverInfo?.image || "",
          });
          localStorage.setItem("leafsty_servers_v1", JSON.stringify(list));
        }
      } catch {}

      router.push("/");
    } catch (err: any) {
      setError(err?.message || "Failed to join server.");
    } finally {
      setJoining(false);
    }
  };
  
  return (
    <div className="min-h-dvh w-screen bg-[#071410] text-emerald-50 flex items-center justify-center p-4 select-none">
      <div className="w-full max-w-md rounded-3xl bg-[#081914] border border-emerald-500/30 shadow-2xl p-6 text-center space-y-5">
        {loading ? (
          <div className="py-8 text-sm font-bold text-emerald-300/75">
            Verifying server invite...
          </div>
        ) : error ? (
          <div className="space-y-4 py-4">
            <div className="w-12 h-12 rounded-2xl bg-red-500/15 border border-red-500/30 text-red-400 flex items-center justify-center mx-auto">
              <AlertCircle className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-lg font-extrabold text-white">
                Invite Unavailable
              </h1>
              <p className="text-xs text-red-300 mt-1">{error}</p>
            </div>
            <button
              type="button"
              onClick={() => router.push("/")}
              className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold cursor-pointer"
            >
              Back to Leafsty
            </button>
          </div>
        ) : (
          serverInfo && (
            <>
              <div className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-400">
                You&apos;ve been invited to join
              </div>

              {serverInfo.image ? (
                <img
                  src={serverInfo.image}
                  alt={serverInfo.name}
                  className="w-20 h-20 rounded-3xl object-cover border-2 border-emerald-500/40 mx-auto shadow-lg"
                />
              ) : (
                <div className="w-20 h-20 rounded-3xl bg-emerald-600 flex items-center justify-center text-3xl font-black text-white mx-auto shadow-lg">
                  {serverInfo.name.charAt(0).toUpperCase()}
                </div>
              )}

              <div>
                <h1 className="text-xl font-black text-white">
                  {serverInfo.name}
                </h1>
                <div className="mt-2 flex items-center justify-center gap-4 text-xs text-emerald-300/80 font-bold">
                  <span className="inline-flex items-center gap-1">
                    <Users className="w-3.5 h-3.5 text-emerald-400" />
                    {serverInfo.memberCount}{" "}
                    {serverInfo.memberCount === 1 ? "Member" : "Members"}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Hash className="w-3.5 h-3.5 text-emerald-400" />
                    {serverInfo.channelCount}{" "}
                    {serverInfo.channelCount === 1 ? "Channel" : "Channels"}
                  </span>
                </div>
              </div>

              <div className="pt-2 flex flex-col gap-2">
                <button
                  type="button"
                  disabled={joining}
                  onClick={handleAcceptInvite}
                  className="w-full py-3 px-5 rounded-2xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-sm font-extrabold inline-flex items-center justify-center gap-2 transition cursor-pointer shadow-lg"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{joining ? "Joining Server..." : "Accept Invite"}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={() => router.push("/")}
                  className="w-full py-2 text-xs font-bold text-emerald-300/70 hover:text-white cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </>
          )
        )}
      </div>
    </div>
  );
}
