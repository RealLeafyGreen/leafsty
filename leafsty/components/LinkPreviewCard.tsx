"use client";

import React, { useEffect, useState } from "react";
import { ExternalLink } from "lucide-react";

const URL_REGEX = /https?:\/\/[^\s<>"')]+/i;

export function extractFirstUrl(text?: string): string | null {
  if (!text) return null;
  const match = text.match(URL_REGEX);
  return match?.at(0) || null;
}

interface UnfurlData {
  url: string;
  title?: string;
  description?: string;
  siteName?: string;
  image?: string;
}

export default function LinkPreviewCard({ url }: { url: string }) {
  const [data, setData] = useState<UnfurlData | null>(null);
  const [imgFailed, setImgFailed] = useState(false);

    useEffect(() => {
    setData(null);
    setImgFailed(false);

    let active = true;
    const encoded = encodeURIComponent(url);
    const microlinkUrl =
      "https://" + ["api", "microlink", "io"].join(".") + "/?url=" + encoded;

    (async () => {
      try {
        const localRes = await fetch("/api/unfurl?url=" + encoded);
        if (localRes.ok) {
          const json = await localRes.json();
          if (active && json && !json.error && (json.title || json.description || json.image)) {
            setData(json);
            return;
          }
        }
      } catch {}

      try {
        const fallbackRes = await fetch(microlinkUrl);
        if (!fallbackRes.ok) return;
        const json = await fallbackRes.json();
        const d = json?.data;
        if (active && d && (d.title || d.description || d.image?.url)) {
          setData({
            url: d.url || url,
            title: d.title,
            description: d.description,
            siteName: d.publisher,
            image: d.image?.url,
          });
        }
      } catch {}
    })();

    return () => {
      active = false;
    };
  }, [url]);


  if (!data) return null;

  return (
    <a
      href={data.url || url}
      target="_blank"
      rel="noopener noreferrer"
      className="mt-2 block max-w-[420px] w-full rounded-2xl overflow-hidden bg-[#061410] border border-emerald-500/25 border-l-4 border-l-emerald-500 hover:border-emerald-400/50 transition shadow-lg group"
    >
      <div className="px-3.5 pt-2.5 pb-2.5">
        <div className="flex items-center justify-between gap-2 text-[11px] font-bold text-emerald-400/80 mb-0.5">
          <span className="truncate">{data.siteName || "Website"}</span>
          <ExternalLink className="w-3.5 h-3.5 text-emerald-300/60 group-hover:text-emerald-200 shrink-0 transition" />
        </div>

        {data.title && (
          <div className="text-xs sm:text-sm font-extrabold text-emerald-50 group-hover:text-emerald-300 transition line-clamp-2">
            {data.title}
          </div>
        )}

        {data.description && (
          <p className="mt-1 text-xs text-emerald-100/70 line-clamp-2 leading-relaxed">
            {data.description}
          </p>
        )}
      </div>

      {data.image && !imgFailed && (
        <div className="w-full max-h-52 bg-black/50 overflow-hidden border-t border-emerald-500/15">
          <img
            src={data.image}
            alt={data.title || "Link preview"}
            loading="lazy"
            onError={() => setImgFailed(true)}
            className="w-full max-h-52 object-cover group-hover:scale-[1.02] transition-transform duration-300"
          />
        </div>
      )}
    </a>
  );
}
