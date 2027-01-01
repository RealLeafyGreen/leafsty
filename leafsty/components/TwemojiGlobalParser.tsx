"use client";

import { useEffect } from "react";
import { emojiToTwemojiUrl } from "./Twemoji";

const EMOJI_SPLIT_RE =
  /(\p{Regional_Indicator}{2}|[0-9#*]\uFE0F?\u20E3|(?:\p{Extended_Pictographic}|[\u{1FA70}-\u{1FAFF}])(?:\uFE0F|\p{Emoji_Modifier})?(?:\u200D(?:\p{Extended_Pictographic}|[\u{1FA70}-\u{1FAFF}])(?:\uFE0F|\p{Emoji_Modifier})?)*)/gu;

  function replaceTextNodeWithTwemoji(node: Text) {
    const parent = node.parentElement;
    if (!parent) return;
    const tag = parent.tagName;
    if (
      tag === "INPUT" ||
      tag === "TEXTAREA" ||
      tag === "SCRIPT" ||
      tag === "STYLE" ||
      tag === "CODE" ||
      tag === "PRE" ||
      parent.isContentEditable
    ) {
      return;
    }
  
    const text = node.nodeValue || "";
    if (!text || !EMOJI_SPLIT_RE.test(text)) return;
    EMOJI_SPLIT_RE.lastIndex = 0;
  
    const parts = text.split(EMOJI_SPLIT_RE);
    if (parts.length <= 1) return;
  
    // Check if the parent element contains ONLY 1–3 emojis and whitespace (Jumbomoji!)
    const fullParentText = (parent.textContent || "").trim();
    const nonEmptyParts = parts.filter((p) => p && p.trim().length > 0);
    const allPartsAreEmoji =
      nonEmptyParts.length >= 1 &&
      nonEmptyParts.length <= 3 &&
      nonEmptyParts.every((p) => {
        const isEm = EMOJI_SPLIT_RE.test(p);
        EMOJI_SPLIT_RE.lastIndex = 0;
        return isEm;
      });
    const isJumbo =
      allPartsAreEmoji &&
      fullParentText === text.trim() &&
      !parent.closest("button, a, h1, h2, h3, label, [data-no-jumbo]");
  
    const frag = document.createDocumentFragment();
    for (const part of parts) {
      if (!part) continue;
      if (EMOJI_SPLIT_RE.test(part)) {
        EMOJI_SPLIT_RE.lastIndex = 0;
        const img = document.createElement("img");
        img.src = emojiToTwemojiUrl(part);
        img.alt = part;
        img.draggable = false;
        img.loading = "lazy";
        img.className = isJumbo
          ? "leafsty-twemoji leafsty-twemoji-jumbo"
          : "leafsty-twemoji";
        img.onerror = () => {
          const fallback = document.createTextNode(part);
          img.replaceWith(fallback);
        };
        frag.appendChild(img);
      } else {
        frag.appendChild(document.createTextNode(part));
      }
    }
  
    parent.replaceChild(frag, node);
  }  

function walkAndParse(root: Node) {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const textNodes: Text[] = [];
  let curr = walker.nextNode();
  while (curr) {
    textNodes.push(curr as Text);
    curr = walker.nextNode();
  }
  for (const tn of textNodes) {
    replaceTextNodeWithTwemoji(tn);
  }
}

export default function TwemojiGlobalParser() {
  useEffect(() => {
    let timer: number | undefined;
    const scheduleParse = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => walkAndParse(document.body), 50);
    };

    scheduleParse();

    const observer = new MutationObserver((mutations) => {
      for (const m of mutations) {
        if (m.type === "childList" && m.addedNodes.length > 0) {
          const hasNew = Array.from(m.addedNodes).some(
            (n) =>
              !(
                n instanceof HTMLImageElement &&
                n.classList.contains("leafsty-twemoji")
              )
          );
          if (hasNew) {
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
    <style jsx global>{`
      img.leafsty-twemoji {
        display: inline-block !important;
        width: 1.3em !important;
        height: 1.3em !important;
        margin: 0 0.06em !important;
        vertical-align: -0.25em !important;
        pointer-events: none;
        user-select: none;
      }
      img.leafsty-twemoji-jumbo {
        width: 2.75rem !important;
        height: 2.75rem !important;
        margin: 0.15rem 0.2rem 0.15rem 0 !important;
        vertical-align: middle !important;
      }
    `}</style>
  );
}
