"use client";

import React, { useEffect, useState } from "react";
import { Play, ExternalLink } from "lucide-react";

const YT_REGEX =
  /(?:https?:\/\/)?(?:www\.|m\.)?(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|v\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/i;

export function extractYouTubeId(text?: string): string | null {
  if (!text) return null;
  const match = text.match(YT_REGEX);
  return match?.at(1) || null;
}

export function extractYouTubeUrl(text?: string): string | null {
  if (!text) return null;
  const match = text.match(
    /https?:\/\/(?:www\.|m\.)?(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|v\/)|youtu\.be\/)[a-zA-Z0-9_-]{11}[^\s)"]*/i
  );
  return match?.at(0) || null;
}
export default function YouTubeEmbedCard({
  videoId,
  originalUrl,
}: {
  videoId: string;
  originalUrl?: string;
}) {
  const [playing, setPlaying] = useState(false);
  const [meta, setMeta] = useState<{ title?: string; author?: string }>({});

  const ytHost = ["www", "youtube", "com"].join(".");
  const imgHost = ["i", "ytimg", "com"].join(".");
  const noembedHost = ["noembed", "com"].join(".");

  const defaultThumb =
    "https://" + imgHost + "/vi/" + videoId + "/hqdefault.jpg";
  const defaultWatch = "https://" + ytHost + "/watch?v=" + videoId;

  const [thumbUrl, setThumbUrl] = useState(defaultThumb);
  const watchUrl = originalUrl || defaultWatch;

  useEffect(() => {
    setPlaying(false);
    setThumbUrl(defaultThumb);

    let active = true;
    const apiUrl =
      "https://" +
      noembedHost +
      "/embed?url=" +
      encodeURIComponent(defaultWatch);

    fetch(apiUrl)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!active || !data || data.error) return;
        setMeta({
          title: data.title,
          author: data.author_name,
        });
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [videoId, defaultThumb, defaultWatch, noembedHost]);
  return (
    <div className="mt-2 max-w-[420px] w-full rounded-2xl overflow-hidden bg-[#061410] border border-emerald-500/25 border-l-4 border-l-emerald-500 shadow-lg">
      {/* Header Metadata */}
      <div className="px-3.5 pt-2.5 pb-2">
        <div className="flex items-center justify-between gap-2 text-[11px] font-bold text-emerald-400/80 mb-0.5">
          <span>{meta.author || "YouTube"}</span>
          <a
            href={watchUrl}
            target="_blank"
            rel="noopener noreferrer"
            title="Open original link"
            className="text-emerald-300/60 hover:text-emerald-200 transition"
          >
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
        <a
          href={watchUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="block text-xs sm:text-sm font-extrabold text-emerald-50 hover:text-emerald-300 transition line-clamp-2"
        >
          {meta.title || watchUrl}
        </a>
      </div>

      {/* Thumbnail Preview OR Cropped Inline Player */}
      <div className="relative aspect-video w-full bg-black overflow-hidden">
        {!playing ? (
          <button
            type="button"
            onClick={() => setPlaying(true)}
            aria-label="Play video preview"
            className="group relative w-full h-full block cursor-pointer focus:outline-none"
          >
            <img
              src={thumbUrl}
              alt={meta.title || "Video thumbnail"}
              className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-black/20 to-transparent group-hover:bg-black/30 transition" />

            <div className="absolute inset-0 flex items-center justify-center">
              <div className="w-14 h-14 rounded-full bg-emerald-500/90 group-hover:bg-emerald-400 text-[#04100c] flex items-center justify-center shadow-2xl ring-4 ring-black/40 transition-transform duration-200 group-hover:scale-110">
                <Play className="w-6 h-6 fill-current ml-0.5" />
              </div>
            </div>
          </button>
        ) : (
          <iframe
            src={
              "https://" +
              ["www", "youtube-nocookie", "com"].join(".") +
              "/embed/" +
              videoId +
              "?autoplay=1&controls=0&rel=0&iv_load_policy=3&playsinline=1&disablekb=1"
            }
            title={meta.title || "Video player"}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
            className="absolute left-0 -top-[60px] w-full h-[calc(100%+120px)] border-0"
          />
        )}
      </div>
    </div>
  );
}
