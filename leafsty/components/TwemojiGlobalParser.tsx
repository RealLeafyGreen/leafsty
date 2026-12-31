"use client";

import { useEffect } from "react";
import Script from "next/script";

declare global {
  interface Window {
    twemoji?: {
      parse: (
        root: HTMLElement,
        options?: {
          folder?: string;
          ext?: string;
          base?: string;
          className?: string;
          callback?: (icon: string, options: any) => string | false;
        }
      ) => void;
    };
  }
}

function parseBodyTwemoji() {
  if (typeof window === "undefined" || !window.twemoji?.parse) return;
  try {
    window.twemoji.parse(document.body, {
      base: "https://jsdelivr.net",
      folder: "svg",
      ext: ".svg",
      className: "leafsty-twemoji",
    });
  } catch {}
}

export default function TwemojiGlobalParser() {
  useEffect(() => {
    let timer: number | undefined;
    const scheduleParse = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(parseBodyTwemoji, 60);
    };

    scheduleParse();

    const observer = new MutationObserver((mutations) => {
      for (const m of mutations) {
        if (m.type === "childList" && m.addedNodes.length > 0) {
          const hasNonImg = Array.from(m.addedNodes).some(
            (n) =>
              !(n instanceof HTMLImageElement && n.classList.contains("leafsty-twemoji"))
          );
          if (hasNonImg) {
            scheduleParse();
            break;
          }
        } else if (m.type === "characterData") {
          scheduleParse();
          break;
        }
      }
    });

    observer.observe(document.body, {
      childList: true,
      subtree: true,
      characterData: true,
    });

    return () => {
      window.clearTimeout(timer);
      observer.disconnect();
    };
  }, []);

  return (
    <>
      <style jsx global>{`
        img.leafsty-twemoji {
          display: inline-block !important;
          width: 1.25em !important;
          height: 1.25em !important;
          margin: 0 0.06em !important;
          vertical-align: -0.24em !important;
          pointer-events: none;
          user-select: none;
        }
      `}</style>
      <Script
        src="https://jsdelivr.net"
        strategy="afterInteractive"
        onLoad={parseBodyTwemoji}
      />
    </>
  );
}
