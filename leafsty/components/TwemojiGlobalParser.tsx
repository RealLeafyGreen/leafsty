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
    let raf = 0;
    const scheduleParse = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(parseBodyTwemoji);
    };

    scheduleParse();

    const observer = new MutationObserver((mutations) => {
      for (const m of mutations) {
        if (m.type === "childList" && m.addedNodes.length > 0) {
          scheduleParse();
          break;
        }
        if (m.type === "characterData") {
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
      cancelAnimationFrame(raf);
      observer.disconnect();
    };
  }, []);

  return (
    <>
      <style jsx global>{`
        img.leafsty-twemoji {
          display: inline-block !important;
          width: 1.2em !important;
          height: 1.2em !important;
          margin: 0 0.06em !important;
          vertical-align: -0.22em !important;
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
