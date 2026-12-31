"use client";

import React, { useEffect } from "react";

export type LeafstyPresence = "online" | "idle" | "dnd" | "offline";

export const STATUS_STORAGE_KEY = "leafsty_presence_status";

export const PRESENCE_META: Record<
  LeafstyPresence,
  {
    label: string;
    sub: string;
    glow: string;
  }
> = {
  online: {
    label: "Online",
    sub: "Active & ready to chat",
    glow: "shadow-[0_0_8px_rgba(52,211,153,0.75)]",
  },
  idle: {
    label: "Idle",
    sub: "Away from keyboard",
    glow: "shadow-[0_0_8px_rgba(251,191,36,0.7)]",
  },
  dnd: {
    label: "Do Not Disturb",
    sub: "Mute desktop notifications",
    glow: "shadow-[0_0_8px_rgba(244,63,94,0.75)]",
  },
  offline: {
    label: "Invisible",
    sub: "Appear offline to others",
    glow: "shadow-none",
  },
};

export function getStoredPresence(): LeafstyPresence {
  if (typeof window === "undefined") return "online";
  const raw = localStorage.getItem(STATUS_STORAGE_KEY);
  if (raw === "idle" || raw === "dnd" || raw === "offline" || raw === "online") {
    return raw;
  }
  return "online";
}

export async function setStoredPresence(
  status: LeafstyPresence,
  userId?: string,
  persistLocal = true
) {
  if (typeof window !== "undefined" && persistLocal) {
    localStorage.setItem(STATUS_STORAGE_KEY, status);
    window.dispatchEvent(
      new CustomEvent("leafsty:status-changed", { detail: status })
    );
  }
  if (userId) {
    await fetch("/api/status", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      keepalive: true,
      body: JSON.stringify({ userId, status }),
    }).catch(() => {});
  }
}

export function resolveUserPresence(user: any): LeafstyPresence {
  if (!user) return "offline";
  const c = user.custom || {};
  const explicit = String(
    c.leafstyStatus ||
      c.presenceStatus ||
      user.leafstyStatus ||
      user.presenceStatus ||
      user.presence ||
      ""
  ).toLowerCase();

  if (explicit === "offline") return "offline";
  if (explicit === "idle" || explicit === "dnd" || explicit === "online") {
    return explicit;
  }
  return user.online === true ? "online" : "offline";
}

export function LeafstyStatusDot({
  status = "offline",
  size = "sm",
  ringColor = "#081914",
}: {
  status?: LeafstyPresence | string;
  size?: "xs" | "sm" | "md";
  ringColor?: string;
}) {
  const s: LeafstyPresence =
    status === "online" || status === "idle" || status === "dnd"
      ? status
      : "offline";

  const px = size === "xs" ? 12 : size === "md" ? 16 : 14;

  return (
    <>
      <style jsx global>{`
        @keyframes leafstyStatusPop {
          0% {
            transform: scale(0.55);
            opacity: 0.4;
          }
          70% {
            transform: scale(1.12);
            opacity: 1;
          }
          100% {
            transform: scale(1);
            opacity: 1;
          }
        }
        @keyframes leafstyOnlineBreathe {
          0%,
          100% {
            transform: scale(1);
            box-shadow: 0 0 0 0 rgba(52, 211, 153, 0.55);
          }
          50% {
            transform: scale(1.06);
            box-shadow: 0 0 5px 1px rgba(52, 211, 153, 0.45);
          }
        }
        @keyframes leafstyIdleSway {
          0%,
          100% {
            transform: rotate(-4deg);
          }
          50% {
            transform: rotate(8deg);
          }
        }
        @keyframes leafstyDndPulse {
          0%,
          100% {
            transform: scaleX(1);
          }
          50% {
            transform: scaleX(0.84);
          }
        }
      `}</style>

      <span
        key={s}
        style={{
          width: px,
          height: px,
          minWidth: px,
          minHeight: px,
          backgroundColor: ringColor,
          animation: "leafstyStatusPop 280ms cubic-bezier(0.34, 1.56, 0.64, 1)",
        }}
        className="inline-flex items-center justify-center rounded-full p-[2px] shrink-0 aspect-square leading-none"
      >
        {s === "online" && (
          <span
            style={{ animation: "leafstyOnlineBreathe 2.4s ease-in-out infinite" }}
            className="w-full h-full rounded-full bg-emerald-400 block"
          />
        )}
        {s === "idle" && (
          <svg
            viewBox="0 0 16 16"
            style={{ animation: "leafstyIdleSway 3.2s ease-in-out infinite" }}
            className="w-full h-full block origin-center"
          >
            <path
              d="M11.5 11.2A5.5 5.5 0 0 1 6.3 2.5a5.5 5.5 0 1 0 7.2 7.2 5.4 5.4 0 0 1-2 1.5z"
              fill="#fbbf24"
            />
          </svg>
        )}
        {s === "dnd" && (
          <span className="w-full h-full rounded-full bg-rose-500 flex items-center justify-center">
            <span
              style={{ animation: "leafstyDndPulse 2.2s ease-in-out infinite" }}
              className="w-[62%] h-[22%] rounded-full bg-[#081914] block"
            />
          </span>
        )}
        {s === "offline" && (
          <svg viewBox="0 0 16 16" className="w-full h-full block">
            <circle
              cx="8"
              cy="8"
              r="5.6"
              fill="none"
              stroke="#9ca3af"
              strokeWidth="2.6"
            />
          </svg>
        )}
      </span>
    </>
  );
}

export function LeafstyStatusPicker({
  current,
  onSelect,
  onClose,
}: {
  current: LeafstyPresence;
  onSelect: (next: LeafstyPresence) => void;
  onClose: () => void;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div
      onClick={(e) => e.stopPropagation()}
      className="w-60 rounded-2xl bg-[#061410]/95 backdrop-blur-md border border-emerald-500/35 shadow-2xl p-1.5 text-emerald-50 space-y-0.5 select-none transition-all duration-200 origin-bottom-left animate-[statusPop_200ms_ease-out]"
    >
      <div className="px-2.5 py-1.5 text-[10px] font-extrabold uppercase tracking-wider text-emerald-400/75">
        Set Online Status
      </div>

      {(["online", "idle", "dnd", "offline"] as LeafstyPresence[]).map(
        (key) => {
          const meta = PRESENCE_META[key];
          const active = current === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => {
                onSelect(key);
                onClose();
              }}
              className={`w-full flex items-start gap-2.5 px-2.5 py-2 rounded-xl text-left transition-all duration-150 cursor-pointer active:scale-[0.98] ${
                active
                  ? "bg-emerald-500/20 text-white"
                  : "text-emerald-100/85 hover:bg-emerald-500/15 hover:text-white hover:translate-x-0.5"
              }`}
            >
              <div className="mt-0.5">
                <LeafstyStatusDot status={key} size="sm" ringColor="#061410" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-xs font-extrabold leading-tight">
                  {meta.label}
                </div>
                <div className="text-[10px] text-emerald-300/65 leading-tight mt-0.5">
                  {meta.sub}
                </div>
              </div>
            </button>
          );
        }
      )}
    </div>
  );
}

export function LeafstyAvatarWithStatus({
  name,
  image,
  frameUrl,
  status,
  online,
  presenceStatus,
  sizeClass = "w-9 h-9",
  textClass = "text-xs",
  ringClass = "",
  dotSize = "sm",
  dotRingColor = "#04120e",
  showStatus = true,
}: {
  name: string;
  image?: string;
  frameUrl?: string;
  status?: LeafstyPresence | string;
  online?: boolean;
  presenceStatus?: LeafstyPresence | string;
  sizeClass?: string;
  textClass?: string;
  ringClass?: string;
  dotSize?: "xs" | "sm" | "md";
  dotRingColor?: string;
  showStatus?: boolean;
}) {
  const initial = String(name || "L").charAt(0).toUpperCase();
  const raw = String(status ?? presenceStatus ?? "").toLowerCase();
  const resolvedStatus: LeafstyPresence =
    raw === "online" || raw === "idle" || raw === "dnd" || raw === "offline"
      ? raw
      : online
      ? "online"
      : "offline";

  const shouldRenderDot =
    showStatus &&
    (Boolean(status) ||
      Boolean(presenceStatus) ||
      typeof online === "boolean");
      return (
        <div className={`relative isolate ${sizeClass} shrink-0 select-none`}>
          <div
            className={`w-full h-full rounded-full bg-emerald-600 text-white font-extrabold ${textClass} flex items-center justify-center overflow-hidden ${ringClass}`}
          >
            {image ? (
              <img
                src={image}
                alt={name}
                className="w-full h-full object-cover"
              />
            ) : (
              initial
            )}
          </div>
    
          {frameUrl && (
            <img
              src={frameUrl}
              alt=""
              aria-hidden="true"
              className="pointer-events-none absolute -inset-[14%] w-[128%] h-[128%] max-w-none object-contain z-[1]"
            />
          )}
    
          {shouldRenderDot && (
            <span className="absolute bottom-0 right-0 z-[2] flex items-center justify-center leading-none">
              <LeafstyStatusDot
                status={resolvedStatus}
                size={dotSize}
                ringColor={dotRingColor}
              />
            </span>
          )}
        </div>
      );    
}
