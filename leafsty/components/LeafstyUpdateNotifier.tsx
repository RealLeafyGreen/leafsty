"use client";

import React, { useEffect, useRef, useState } from "react";
import { Sparkles, RefreshCw, Check } from "lucide-react";

const SNOOZE_KEY = "leafsty_update_snooze_until";

export default function LeafstyUpdateNotifier() {
  const [updateReady, setUpdateReady] = useState(false);
  const [upToDateNotice, setUpToDateNotice] = useState(false);
  const initialBuildRef = useRef<string | null>(null);

  const triggerReload = async () => {
    try {
      localStorage.removeItem(SNOOZE_KEY);
      if ("serviceWorker" in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations();
        for (const reg of regs) {
          await reg.update().catch(() => {});
          if (reg.waiting) {
            reg.waiting.postMessage({ type: "SKIP_WAITING" });
          }
        }
      }
      if ("caches" in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
      }
    } catch {}

    const currentOrigin = window.location.origin;
    const nextUrl = new URL(window.location.pathname, currentOrigin);
    nextUrl.searchParams.set("_refresh", Date.now().toString());
    window.location.replace(nextUrl.toString());
  };

  const handleUpdateLater = () => {
    try {
      localStorage.setItem(SNOOZE_KEY, String(Date.now() + 60 * 60 * 1000));
    } catch {}
    setUpdateReady(false);
  };

  useEffect(() => {
    let active = true;

    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      if (url.searchParams.has("_refresh")) {
        url.searchParams.delete("_refresh");
        window.history.replaceState({}, "", url.pathname + url.search + url.hash);
      }
    }

    const checkVersion = async (manual = false) => {
      if (typeof navigator !== "undefined" && !navigator.onLine) return;
      try {
        const res = await fetch(`/api/version?t=${Date.now()}`, {
          cache: "no-store",
        });
        if (!res.ok) return;
        const data = await res.json().catch(() => ({}));
        const latestId = String(data?.buildId || "");
        if (!latestId || latestId === "dev") return;

        if (!initialBuildRef.current) {
          initialBuildRef.current = latestId;
          if (manual && active) {
            setUpToDateNotice(true);
            setTimeout(() => setUpToDateNotice(false), 3000);
          }
        } else if (initialBuildRef.current !== latestId && active) {
          if (!manual) {
            const snoozedUntil = Number(localStorage.getItem(SNOOZE_KEY) || 0);
            if (Date.now() < snoozedUntil) return;
          }
          setUpdateReady(true);
        } else if (manual && active) {
          setUpToDateNotice(true);
          setTimeout(() => setUpToDateNotice(false), 3000);
        }
      } catch {}
    };

    checkVersion(false);
    const interval = setInterval(() => checkVersion(false), 60_000);
    const onFocus = () => checkVersion(false);
    const onManualCheck = () => {
      try {
        localStorage.removeItem(SNOOZE_KEY);
      } catch {}
      checkVersion(true);
    };

    window.addEventListener("focus", onFocus);
    window.addEventListener("leafsty:check-updates", onManualCheck);

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.getRegistration().then((reg) => {
        if (!reg) return;
        reg.addEventListener("updatefound", () => {
          const newWorker = reg.installing;
          newWorker?.addEventListener("statechange", () => {
            if (
              newWorker.state === "installed" &&
              navigator.serviceWorker.controller &&
              active
            ) {
              const snoozedUntil = Number(localStorage.getItem(SNOOZE_KEY) || 0);
              if (Date.now() >= snoozedUntil) {
                setUpdateReady(true);
              }
            }
          });
        });
      });
    }

    return () => {
      active = false;
      clearInterval(interval);
      window.removeEventListener("focus", onFocus);
      window.removeEventListener("leafsty:check-updates", onManualCheck);
    };
  }, []);

  if (upToDateNotice && !updateReady) {
    return (
      <div className="fixed bottom-5 left-5 z-50 rounded-2xl bg-[#081914]/95 border border-emerald-400/40 px-4 py-3 shadow-2xl text-xs font-extrabold text-emerald-100 flex items-center gap-2">
        <Check className="w-4 h-4 text-emerald-400 shrink-0" />
        <span>You&apos;re on the latest version of Leafsty!</span>
      </div>
    );
  }

  if (!updateReady) return null;

  return (
    <div
      onClick={handleUpdateLater}
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4 cursor-pointer"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm rounded-3xl bg-[#081914] border border-emerald-400/40 p-6 text-emerald-50 shadow-2xl text-center space-y-4 cursor-default"
      >
        <div className="w-12 h-12 rounded-2xl bg-emerald-500/20 border border-emerald-400/35 text-emerald-300 flex items-center justify-center mx-auto">
          <Sparkles className="w-6 h-6" />
        </div>

        <div className="space-y-1">
          <h3 className="text-base font-extrabold text-white">
            New Leafsty Update Available!
          </h3>
          <p className="text-xs text-emerald-300/75">
            A fresh Netlify build of Leafsty was just deployed. Refresh now to load the latest features and fixes.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleUpdateLater}
            className="flex-1 py-2.5 px-3 rounded-xl bg-[#0d261e] hover:bg-white/10 border border-emerald-500/25 text-xs font-bold text-emerald-200 transition cursor-pointer"
          >
            Update Later
          </button>
          <button
            type="button"
            onClick={triggerReload}
            className="flex-1 py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 transition cursor-pointer shadow-lg"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Update Now</span>
          </button>
        </div>
      </div>
    </div>
  );
}