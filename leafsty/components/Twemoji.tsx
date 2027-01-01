"use client";

import React from "react";

const TWEMOJI_BASE = [
  "https:/",
  "cdn.jsdelivr.net",
  "gh",
  "jdecked",
  "twemoji@latest",
  "assets",
  "svg",
].join("/");

export function emojiToTwemojiUrl(emoji: string): string {
  const codePoints: string[] = [];
  for (const symbol of Array.from(emoji)) {
    const cp = symbol.codePointAt(0);
    if (cp !== undefined) {
      codePoints.push(cp.toString(16));
    }
  }
  // Twemoji omits fe0f when not joined with ZWJ (200d)
  const joined = codePoints.includes("200d")
    ? codePoints.join("-")
    : codePoints.filter((cp) => cp !== "fe0f").join("-");
  return `${TWEMOJI_BASE}/${joined}.svg`;
}

export function TwemojiImg({
  emoji,
  className = "inline-block w-[1.15em] h-[1.15em] align-[-0.2em] select-none",
}: {
  emoji: string;
  className?: string;
}) {
  return (
    <img
      src={emojiToTwemojiUrl(emoji)}
      alt={emoji}
      draggable={false}
      loading="lazy"
      onError={(e) => {
        // Fallback to native glyph if an obscure sequence isn't on CDN
        const span = document.createElement("span");
        span.textContent = emoji;
        e.currentTarget.replaceWith(span);
      }}
      className={className}
    />
  );
}

// Matches full Unicode emoji sequences (flags, skin tones, ZWJ families, keycaps, pictographs)
const EMOJI_REGEX =
  /(\p{Regional_Indicator}{2}|[0-9#*]\uFE0F?\u20E3|(?:\p{Extended_Pictographic}|[\u{1FA70}-\u{1FAFF}])(?:\uFE0F|\p{Emoji_Modifier})?(?:\u200D(?:\p{Extended_Pictographic}|[\u{1FA70}-\u{1FAFF}])(?:\uFE0F|\p{Emoji_Modifier})?)*)/gu;

export default function TwemojiText({
  text,
  emojiClassName = "inline-block w-[1.2em] h-[1.2em] mx-[0.05em] align-[-0.22em] select-none",
}: {
  text: string;
  emojiClassName?: string;
}) {
  if (!text) return null;
  const parts = text.split(EMOJI_REGEX);

  return (
    <>
      {parts.map((part, idx) => {
        if (!part) return null;
        if (EMOJI_REGEX.test(part)) {
          EMOJI_REGEX.lastIndex = 0;
          return (
            <TwemojiImg
              key={idx}
              emoji={part}
              className={emojiClassName}
            />
          );
        }
        return <React.Fragment key={idx}>{part}</React.Fragment>;
      })}
    </>
  );
}