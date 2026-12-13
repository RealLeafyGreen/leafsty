"use client";

import React from "react";

interface AvatarWithFrameProps {
  name: string;
  image?: string;
  frameUrl?: string;
  sizeClass?: string;
  textClass?: string;
  ringClass?: string;
}

export default function AvatarWithFrame({
  name,
  image,
  frameUrl,
  sizeClass = "w-9 h-9",
  textClass = "text-xs",
  ringClass = "",
}: AvatarWithFrameProps) {
  const initial = String(name || "L").charAt(0).toUpperCase();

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
    </div>
  );
}
