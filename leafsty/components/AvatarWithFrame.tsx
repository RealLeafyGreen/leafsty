"use client";

import React from "react";

interface AvatarWithFrameProps {
  name: string;
  image?: string;
  frameUrl?: string;
  sizeClass?: string;
  textClass?: string;
  ringClass?: string;
  online?: boolean;
  presenceStatus?: "online" | "idle" | "dnd" | "offline" | string;
}

export default function AvatarWithFrame({
  name,
  image,
  frameUrl,
  sizeClass = "w-9 h-9",
  textClass = "text-xs",
  ringClass = "",
  online,
  presenceStatus,
}: AvatarWithFrameProps) {
  const initial = String(name || "L").charAt(0).toUpperCase();
  const statusLower = String(presenceStatus || "").toLowerCase();
  const showBadge =
    typeof online === "boolean" ||
    ["online", "idle", "dnd", "offline"].includes(statusLower);

  const badgeColor =
    statusLower === "dnd"
      ? "bg-red-500"
      : statusLower === "idle"
      ? "bg-amber-400"
      : statusLower === "online" || online
      ? "bg-emerald-400"
      : "bg-zinc-500";

  return (
    <div className={`relative ${sizeClass} shrink-0 select-none`}>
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
          className="pointer-events-none absolute -inset-[14%] w-[128%] h-[128%] max-w-none object-contain z-10"
        />
      )}

      {showBadge && (
        <span
          className={`absolute bottom-0 right-0 z-20 w-2.5 h-2.5 rounded-full ring-2 ring-[#081914] ${badgeColor}`}
        />
      )}
    </div>
  );
}