"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Sparkles, PartyPopper, X } from "lucide-react";

interface CountdownState {
  mode: "hidden" | "countdown" | "celebrating";
  targetYear: number;
  hours: string;
  minutes: string;
  seconds: string;
  tzLabel: string;
}

function getLocalNewYearState(): CountdownState {
  const now = new Date();
  const month = now.getMonth(); // 0 = Jan, 11 = Dec
  const date = now.getDate();
  const year = now.getFullYear();

  let tzLabel = "";
  try {
    tzLabel =
      Intl.DateTimeFormat(undefined, { timeZoneName: "short" })
        .formatToParts(now)
        .find((p) => p.type === "timeZoneName")?.value || "";
  } catch {}

  // Active all day on Dec 31 in the user's local timezone
  if (month === 11 && date === 31) {
    const nextYear = year + 1;
    const midnight = new Date(nextYear, 0, 1, 0, 0, 0, 0);
    const diffMs = Math.max(0, midnight.getTime() - now.getTime());
    const totalSec = Math.floor(diffMs / 1000);
    const hrs = Math.floor(totalSec / 3600);
    const mins = Math.floor((totalSec % 3600) / 60);
    const secs = totalSec % 60;

    return {
      mode: "countdown",
      targetYear: nextYear,
      hours: String(hrs).padStart(2, "0"),
      minutes: String(mins).padStart(2, "0"),
      seconds: String(secs).padStart(2, "0"),
      tzLabel,
    };
  }

  // Celebratory mode on Jan 1 in the user's local timezone
  if (month === 0 && date === 1) {
    return {
      mode: "celebrating",
      targetYear: year,
      hours: "00",
      minutes: "00",
      seconds: "00",
      tzLabel,
    };
  }

  return {
    mode: "hidden",
    targetYear: year + 1,
    hours: "00",
    minutes: "00",
    seconds: "00",
    tzLabel,
  };
}

export default function NewYearCountdownPill() {
  const [state, setState] = useState<CountdownState>(() =>
    getLocalNewYearState()
  );
  const [showMidnightModal, setShowMidnightModal] = useState(false);
  const [dismissedCelebration, setDismissedCelebration] = useState(false);

  useEffect(() => {
    const tick = () => {
      setState((prev) => {
        const next = getLocalNewYearState();
        // Automatically pop celebration banner when crossing midnight from Dec 31 -> Jan 1
        if (prev.mode === "countdown" && next.mode === "celebrating") {
          setShowMidnightModal(true);
        }
        return next;
      });
    };

    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, []);

  const confettiPieces = useMemo(
    () =>
      Array.from({ length: 28 }, (_, i) => ({
        id: i,
        left: `${(i * 37) % 100}%`,
        delay: `${(i % 7) * 0.18}s`,
        duration: `${2.2 + (i % 5) * 0.35}s`,
        color:
          i % 4 === 0
            ? "bg-emerald-400"
            : i % 4 === 1
            ? "bg-amber-300"
            : i % 4 === 2
            ? "bg-teal-300"
            : "bg-white",
      })),
    []
  );

  if (state.mode === "hidden") return null;

  return (
    <>
      {state.mode === "countdown" && (
        <div
          title={`Countdown to ${state.targetYear} in your local timezone (${state.tzLabel || "Local"})`}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-gradient-to-r from-emerald-500/20 via-amber-400/20 to-emerald-500/20 border border-amber-300/40 text-[11px] font-extrabold text-amber-100 shadow-sm shrink-0 select-none"
        >
          <Sparkles className="w-3.5 h-3.5 text-amber-300 shrink-0" />
          <span className="hidden sm:inline text-emerald-200">
            {state.targetYear} in
          </span>
          <span className="font-mono tracking-tight text-white">
            {state.hours}:{state.minutes}:{state.seconds}
          </span>
        </div>
      )}

      {state.mode === "celebrating" && !dismissedCelebration && (
        <button
          type="button"
          onClick={() => setShowMidnightModal(true)}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-gradient-to-r from-amber-400 to-emerald-400 text-emerald-950 text-[11px] font-black shadow-md cursor-pointer shrink-0 select-none"
        >
          <PartyPopper className="w-3.5 h-3.5 shrink-0" />
          <span>Happy {state.targetYear}!</span>
        </button>
      )}

      {showMidnightModal && (
        <div
          onClick={() => {
            setShowMidnightModal(false);
            setDismissedCelebration(true);
          }}
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4 overflow-hidden"
        >
          <style jsx global>{`
            @keyframes leafstyConfettiFall {
              0% {
                transform: translateY(-20vh) rotate(0deg);
                opacity: 1;
              }
              100% {
                transform: translateY(105vh) rotate(540deg);
                opacity: 0;
              }
            }
          `}</style>

          <div className="pointer-events-none absolute inset-0 overflow-hidden">
            {confettiPieces.map((p) => (
              <span
                key={p.id}
                style={{
                  left: p.left,
                  animation: `leafstyConfettiFall ${p.duration} linear ${p.delay} infinite`,
                }}
                className={`absolute top-0 w-2 h-3 rounded-xs ${p.color}`}
              />
            ))}
          </div>

          <div
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-sm rounded-3xl bg-[#081914] border border-amber-300/45 p-6 text-center text-emerald-50 shadow-2xl space-y-3"
          >
            <button
              type="button"
              onClick={() => {
                setShowMidnightModal(false);
                setDismissedCelebration(true);
              }}
              aria-label="Close"
              className="absolute top-3.5 right-3.5 w-8 h-8 rounded-full bg-[#0d261e] hover:bg-emerald-500/20 text-emerald-200 flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="w-14 h-14 mx-auto rounded-2xl bg-amber-400/20 border border-amber-300/40 text-amber-300 flex items-center justify-center">
              <PartyPopper className="w-7 h-7" />
            </div>

            <div className="text-[11px] font-extrabold uppercase tracking-widest text-amber-300">
              Midnight Reached ({state.tzLabel || "Local Time"})
            </div>
            <h2 className="text-2xl font-black text-white">
              Happy New Year {state.targetYear}!
            </h2>
            <p className="text-xs text-emerald-200/80 leading-relaxed">
              Wishing you and all your friends on Leafsty an incredible{" "}
              {state.targetYear}!
            </p>
            <button
              type="button"
              onClick={() => {
                setShowMidnightModal(false);
                setDismissedCelebration(true);
              }}
              className="mt-2 w-full py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-emerald-950 text-xs font-black cursor-pointer"
            >
              Let&apos;s Celebrate!
            </button>
          </div>
        </div>
      )}
    </>
  );
}
