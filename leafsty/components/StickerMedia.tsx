"use client";

import React from "react";

export function isAnimatedVideoSticker(url?: string): boolean {
  if (!url) return false;
  return /\.(mp4|webm|mov)(\?|#|$)/i.test(url) || url.startsWith("data:video/");
}

export default function StickerMedia({
  url,
  alt = "Sticker",
  className = "w-24 h-24 object-contain",
}: {
  url: string;
  alt?: string;
  className?: string;
}) {
  if (isAnimatedVideoSticker(url)) {
    return (
      <video
        src={url}
        aria-label={alt}
        autoPlay
        loop
        muted
        playsInline
        className={`${className} pointer-events-none select-none`}
      />
    );
  }

  return <img src={url} alt={alt} className={`${className} select-none`} />;
}