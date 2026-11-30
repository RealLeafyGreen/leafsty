"use client";

import React, { useEffect, useRef, useState } from "react";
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

export function isYouTubeShort(text?: string): boolean {
  if (!text) return false;
  return /(?:youtube\.com\/shorts\/)/i.test(text);
}

export default function YouTubeEmbedCard({
  videoId,
  originalUrl,
}: {
  videoId: string;
  originalUrl?: string;
}) {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [playing, setPlaying] = useState(false);
  const [paused, setPaused] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [meta, setMeta] = useState<{ title?: string; author?: string }>({});

  const ytHost = ["www", "youtube", "com"].join(".");
  const imgHost = ["i", "ytimg", "com"].join(".");
  const noembedHost = ["noembed", "com"].join(".");
  const isShort = Boolean(originalUrl && /youtube\.com\/shorts\//i.test(originalUrl));

  const defaultThumb =
    "https://" + imgHost + "/vi/" + videoId + "/hqdefault.jpg";
  const defaultWatch = "https://" + ytHost + "/watch?v=" + videoId;

  const [thumbUrl, setThumbUrl] = useState(defaultThumb);
  const watchUrl = originalUrl || defaultWatch;

  const sendCommand = (func: string, args: unknown[] = []) => {
    iframeRef.current?.contentWindow?.postMessage(
      JSON.stringify({ event: "command", func, args }),
      "*"
    );
  };

  useEffect(() => {
    setPlaying(false);
    setPaused(false);
    setCurrentTime(0);
    setDuration(0);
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
  useEffect(() => {
    if (!playing) return;

    const onMessage = (event: MessageEvent) => {
      if (event.source !== iframeRef.current?.contentWindow) return;
      try {
        const data =
          typeof event.data === "string" ? JSON.parse(event.data) : event.data;
        if (data?.event === "infoDelivery" && data.info) {
          if (typeof data.info.currentTime === "number") {
            setCurrentTime(data.info.currentTime);
          }
          if (typeof data.info.duration === "number" && data.info.duration > 0) {
            setDuration(data.info.duration);
          }
          if (typeof data.info.playerState === "number") {
            setPaused(data.info.playerState === 2);
          }
        }
      } catch {}
    };

    window.addEventListener("message", onMessage);

    const ping = setInterval(() => {
      iframeRef.current?.contentWindow?.postMessage(
        JSON.stringify({ event: "listening", id: 1 }),
        "*"
      );
    }, 500);

    return () => {
      window.removeEventListener("message", onMessage);
      clearInterval(ping);
    };
  }, [playing]);

  const handleSeek = (e: React.MouseEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (!duration) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const targetSec = ratio * duration;
    setCurrentTime(targetSec);
    sendCommand("seekTo", [targetSec, true]);
  };

  const togglePlay = () => {
    if (paused) {
      sendCommand("playVideo");
      setPaused(false);
    } else {
      sendCommand("pauseVideo");
      setPaused(true);
    }
  };

  const formatSec = (sec: number) => {
    const s = Math.floor(sec || 0);
    const mins = Math.floor(s / 60);
    const rem = s % 60;
    return mins + ":" + (rem < 10 ? "0" : "") + rem;
  };



  return (
    <div
      className={
        "mt-2 w-full rounded-2xl overflow-hidden bg-[#061410] border border-emerald-500/25 border-l-4 border-l-emerald-500 shadow-lg " +
        (isShort ? "max-w-[270px]" : "max-w-[420px]")
      }
    >
      <div className="px-3.5 pt-2.5 pb-2">
        <div className="flex items-center justify-between gap-2 text-[11px] font-bold text-emerald-400/80 mb-0.5">
          <span>
            {meta.author || "YouTube"}
            {isShort ? " • Short" : ""}
          </span>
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

      <div
        className={
          "relative w-full bg-black overflow-hidden " +
          (isShort ? "aspect-[9/16]" : "aspect-video")
        }
      >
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
          <div className="group/vid relative w-full h-full bg-black overflow-hidden">
            <iframe
              ref={iframeRef}
              src={
                "https://" +
                ["www", "youtube-nocookie", "com"].join(".") +
                "/embed/" +
                videoId +
                "?autoplay=1&controls=0&rel=0&iv_load_policy=3&playsinline=1&disablekb=1&enablejsapi=1" +
                (isShort ? "&loop=1&playlist=" + videoId : "")
              }
              title={meta.title || "Video player"}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
              className={
                isShort
                  ? "absolute left-0 -top-[90px] w-full h-[calc(100%+180px)] border-0 pointer-events-none"
                  : "absolute left-0 -top-[60px] w-full h-[calc(100%+120px)] border-0 pointer-events-none"
              }
            />
            <div
              onClick={togglePlay}
              className="absolute inset-0 cursor-pointer"
            />
            <div className="absolute bottom-0 inset-x-0 p-2.5 bg-gradient-to-t from-black/90 via-black/60 to-transparent opacity-0 group-hover/vid:opacity-100 transition-opacity">
              <div
                onClick={handleSeek}
                className="w-full h-1.5 hover:h-2.5 bg-emerald-950/90 rounded-full cursor-pointer overflow-hidden transition-all mb-1.5"
              >
                <div
                  style={{
                    width:
                      (duration > 0 ? (currentTime / duration) * 100 : 0) + "%",
                  }}
                  className="h-full bg-emerald-400 rounded-full transition-[width] duration-150"
                />
              </div>
              <div className="flex items-center justify-between text-[11px] font-bold text-emerald-100">
                <button
                  type="button"
                  onClick={togglePlay}
                  className="hover:text-emerald-300 cursor-pointer"
                >
                  {paused ? "Play" : "Pause"}
                </button>
                <span className="font-mono text-[10px] text-emerald-200/80">
                  {formatSec(currentTime)} / {formatSec(duration)}
                </span>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

