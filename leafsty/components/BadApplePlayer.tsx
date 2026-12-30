"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  Play,
  Pause,
  Square,
  Volume2,
  VolumeX,
  Sparkles,
  Contrast,
} from "lucide-react";

const ASCII_RAMP = " .:-=+*#%@";
const ASCII_COLS = 64;
const ASCII_ROWS = 24;

const BRAILLE_CHAR_COLS = 64;
const BRAILLE_CHAR_ROWS = 24;
const BRAILLE_PX_W = BRAILLE_CHAR_COLS * 2;
const BRAILLE_PX_H = BRAILLE_CHAR_ROWS * 4;

const BRAILLE_MAP = [
  [0x01, 0x08],
  [0x02, 0x10],
  [0x04, 0x20],
  [0x40, 0x80],
];

function formatTime(sec: number) {
  if (!Number.isFinite(sec) || sec < 0) return "0:00";
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s < 10 ? "0" : ""}${s}`;
}

function renderSynthFrame(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  t: number
) {
  const scene = Math.floor(t / 4) % 5;
  const st = (t % 4) / 4;
  const inverted = scene % 2 === 1;

  ctx.fillStyle = inverted ? "#ffffff" : "#000000";
  ctx.fillRect(0, 0, w, h);

  const fg = inverted ? "#000000" : "#ffffff";
  const bg = inverted ? "#ffffff" : "#000000";
  ctx.fillStyle = fg;
  ctx.strokeStyle = fg;

  const scale = w / 64;

  ctx.save();
  ctx.scale(scale, scale);
  const vw = w / scale;
  const vh = h / scale;
  const vcx = vw / 2;
  const vcy = vh / 2;

  if (scene === 0) {
    const dropY = vcy + Math.sin(st * Math.PI * 2) * 3;
    const scaleX = Math.cos(t * 3.5);
    ctx.save();
    ctx.translate(vcx, dropY);
    ctx.scale(Math.max(0.22, Math.abs(scaleX)), 1);
    ctx.beginPath();
    ctx.arc(-5, 1, 9, 0, Math.PI * 2);
    ctx.arc(5, 1, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, -6);
    ctx.quadraticCurveTo(1, -12, 4, -13);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(5, -11, 4.5, 2.2, -0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  } else if (scene === 1) {
    const r = 11;
    ctx.save();
    ctx.translate(vcx, vcy);
    ctx.rotate(t * 4.2);
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.arc(0, 0, r - 0.8, -Math.PI / 2, Math.PI / 2);
    ctx.fill();
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.arc(0, -r / 2, r / 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.arc(0, r / 2, r / 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, -r / 2, 1.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.arc(0, r / 2, 1.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  } else if (scene === 2) {
    ctx.beginPath();
    ctx.arc(vcx + 12, vcy - 3, 9.5, 0, Math.PI * 2);
    ctx.fill();
    const flyX = ((st * 1.4 - 0.2) * vw) | 0;
    const bobY = vcy + 2 + Math.sin(t * 7) * 2;
    ctx.save();
    ctx.translate(flyX, bobY);
    ctx.rotate(-0.18);
    ctx.fillStyle = bg;
    ctx.fillRect(-16, 3, 30, 1.6);
    ctx.beginPath();
    ctx.moveTo(-16, 3.8);
    ctx.lineTo(-23, 0);
    ctx.lineTo(-22, 7.5);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(0, -5, 9, 2.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-5, -5);
    ctx.lineTo(1, -14);
    ctx.lineTo(6, -11);
    ctx.lineTo(4, -5);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-2, -3);
    ctx.lineTo(-8, 6);
    ctx.lineTo(5, 6);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  } else if (scene === 3) {
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(vcx, vcy, 11.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(vcx, vcy);
    ctx.lineTo(vcx + Math.cos(t * 2) * 7.5, vcy + Math.sin(t * 2) * 7.5);
    ctx.moveTo(vcx, vcy);
    ctx.lineTo(vcx + Math.cos(t * 8) * 10, vcy + Math.sin(t * 8) * 10);
    ctx.stroke();
    for (let i = 0; i < 8; i++) {
      const a = t * 3 + (i * Math.PI) / 4;
      ctx.save();
      ctx.translate(vcx + Math.cos(a) * 16, vcy + Math.sin(a) * 11);
      ctx.rotate(a + Math.PI / 2);
      ctx.beginPath();
      ctx.moveTo(0, -3.2);
      ctx.lineTo(1.6, 2.2);
      ctx.lineTo(-1.6, 2.2);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  } else {
    ctx.beginPath();
    ctx.arc(vcx, vcy - 1, 11, 0, Math.PI * 2);
    ctx.fill();
    const flap = Math.sin(t * 9) * 3;
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.moveTo(vcx, vcy);
    ctx.quadraticCurveTo(vcx - 13, vcy - 10 + flap, vcx - 22, vcy - 3 + flap);
    ctx.lineTo(vcx - 15, vcy + 4);
    ctx.lineTo(vcx - 8, vcy + 2);
    ctx.lineTo(vcx - 3, vcy + 6);
    ctx.lineTo(vcx, vcy + 3);
    ctx.lineTo(vcx + 3, vcy + 6);
    ctx.lineTo(vcx + 8, vcy + 2);
    ctx.lineTo(vcx + 15, vcy + 4);
    ctx.lineTo(vcx + 22, vcy - 3 + flap);
    ctx.quadraticCurveTo(vcx + 13, vcy - 10 + flap, vcx, vcy);
    ctx.fill();
  }
  ctx.restore();
}
export default function BadApplePlayer({ onStop }: { onStop: () => void }) {
  const [elapsed, setElapsed] = useState(0);
  const [duration, setDuration] = useState(0);
  const [usingVideo, setUsingVideo] = useState(false);
  const [paused, setPaused] = useState(false);
  const [muted, setMuted] = useState(false);
  const [hdBraille, setHdBraille] = useState(true);
  const [monochrome, setMonochrome] = useState(false);

  const preRef = useRef<HTMLPreElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const startRef = useRef<number>(Date.now());
  const pausedAtRef = useRef<number>(0);
  const hdRef = useRef(hdBraille);
  const pausedRef = useRef(paused);
  const onStopRef = useRef(onStop);

  useEffect(() => {
    onStopRef.current = onStop;
  }, [onStop]);

  useEffect(() => {
    hdRef.current = hdBraille;
  }, [hdBraille]);

  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);

  useEffect(() => {
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return;

    const video = document.createElement("video");
    video.src = "/badapple.mp4";
    video.crossOrigin = "anonymous";
    video.playsInline = true;
    video.loop = true;
    video.preload = "auto";
    video.muted = false;
    videoRef.current = video;

    let videoReady = false;
    let rafId = 0;
    let lastRenderMs = 0;
    let lastUiSyncMs = 0;

    const handleLoadedMeta = () => {
      if (Number.isFinite(video.duration)) setDuration(video.duration);
    };

    const handleCanPlay = () => {
      videoReady = true;
      setUsingVideo(true);
      if (!pausedRef.current) {
        video.play().catch(() => {
          video.muted = true;
          setMuted(true);
          video.play().catch(() => {});
        });
      }
    };

    const handleVideoError = () => {
      videoReady = false;
      setUsingVideo(false);
    };

    video.addEventListener("loadedmetadata", handleLoadedMeta);
    video.addEventListener("canplay", handleCanPlay);
    video.addEventListener("error", handleVideoError);
    video.load();

    const renderLoop = (now: number) => {
      rafId = requestAnimationFrame(renderLoop);
      if (now - lastRenderMs < 1000 / 30) return;
      lastRenderMs = now;

      if (pausedRef.current) return;

      const isHd = hdRef.current;
      const w = isHd ? BRAILLE_PX_W : ASCII_COLS;
      const h = isHd ? BRAILLE_PX_H : ASCII_ROWS;
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }

      let currentSec = 0;
      if (videoReady && video.readyState >= 2) {
        currentSec = video.currentTime;
        const vw = video.videoWidth || w;
        const vh = video.videoHeight || h;
        const targetRatio = 4 / 3;
        const srcRatio = vw / vh;

        let sx = 0;
        let sy = 0;
        let sw = vw;
        let sh = vh;

        if (srcRatio > targetRatio) {
          sw = Math.round(vh * targetRatio);
          sx = Math.round((vw - sw) / 2);
        } else if (srcRatio < targetRatio) {
          sh = Math.round(vw / targetRatio);
          sy = Math.round((vh - sh) / 2);
        }

        ctx.drawImage(video, sx, sy, sw, sh, 0, 0, w, h);
      } else {
        currentSec = (Date.now() - startRef.current) / 1000;
        renderSynthFrame(ctx, w, h, currentSec);
      }

      if (now - lastUiSyncMs >= 250) {
        lastUiSyncMs = now;
        setElapsed(currentSec);
      }

      const imgData = ctx.getImageData(0, 0, w, h).data;
      let nextFrame = "";

      if (isHd) {
        const rows: string[] = new Array(BRAILLE_CHAR_ROWS);
        for (let cy = 0; cy < BRAILLE_CHAR_ROWS; cy++) {
          let row = "";
          for (let cx = 0; cx < BRAILLE_CHAR_COLS; cx++) {
            let mask = 0;
            for (let dy = 0; dy < 4; dy++) {
              for (let dx = 0; dx < 2; dx++) {
                const px = cx * 2 + dx;
                const py = cy * 4 + dy;
                const idx = (py * w + px) * 4;
                const lum =
                  0.299 * imgData[idx] +
                  0.587 * imgData[idx + 1] +
                  0.114 * imgData[idx + 2];
                if (lum > 122) {
                  mask |= BRAILLE_MAP[dy][dx];
                }
              }
            }
            row += String.fromCharCode(0x2800 + mask);
          }
          rows[cy] = row;
        }
        nextFrame = rows.join("\n");
      } else {
        const rows: string[] = new Array(h);
        for (let y = 0; y < h; y++) {
          let row = "";
          for (let x = 0; x < w; x++) {
            const idx = (y * w + x) * 4;
            const lum =
              (0.299 * imgData[idx] +
                0.587 * imgData[idx + 1] +
                0.114 * imgData[idx + 2]) /
              255;
            const charIdx = Math.min(
              ASCII_RAMP.length - 1,
              Math.floor(lum * ASCII_RAMP.length)
            );
            row += ASCII_RAMP[charIdx];
          }
          rows[y] = row;
        }
        nextFrame = rows.join("\n");
      }

      if (preRef.current) {
        preRef.current.textContent = nextFrame;
      }
    };

    rafId = requestAnimationFrame(renderLoop);

    const onKey = (e: KeyboardEvent) => {
      if (
        e.key === "Escape" ||
        ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "c")
      ) {
        e.preventDefault();
        onStopRef.current();
      }
    };
    window.addEventListener("keydown", onKey);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("keydown", onKey);
      video.removeEventListener("loadedmetadata", handleLoadedMeta);
      video.removeEventListener("canplay", handleCanPlay);
      video.removeEventListener("error", handleVideoError);
      video.pause();
      video.removeAttribute("src");
      video.load();
      videoRef.current = null;
    };
  }, []);
  const togglePlayPause = () => {
    const v = videoRef.current;
    setPaused((prev) => {
      const next = !prev;
      if (v && usingVideo) {
        if (next) v.pause();
        else v.play().catch(() => {});
      } else if (next) {
        pausedAtRef.current = Date.now();
      } else if (pausedAtRef.current > 0) {
        startRef.current += Date.now() - pausedAtRef.current;
        pausedAtRef.current = 0;
      }
      return next;
    });
  };

  const toggleMute = () => {
    const v = videoRef.current;
    if (!v) return;
    v.muted = !v.muted;
    setMuted(v.muted);
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const nextTime = Number(e.target.value);
    setElapsed(nextTime);
    if (videoRef.current && usingVideo) {
      videoRef.current.currentTime = nextTime;
    }
  };

  return (
    <div
      className={`my-1 rounded-2xl border p-2.5 font-mono select-none shadow-2xl transition-colors ${
        monochrome
          ? "bg-black border-white/25 text-white"
          : "bg-[#030d0a] border-emerald-500/35 text-emerald-300"
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] mb-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="inline-block w-2 h-2 rounded-full bg-emerald-400 shrink-0" />
          <span className="font-extrabold truncate">
            Bad Apple!! — {usingVideo ? "PV Stream" : "Touhou Synth"} ·{" "}
            {formatTime(elapsed)}
            {usingVideo && duration > 0 ? ` / ${formatTime(duration)}` : ""}
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={togglePlayPause}
            title={paused ? "Resume" : "Pause"}
            className="px-2 py-1 rounded-lg bg-white/5 hover:bg-white/15 border border-current/25 font-bold inline-flex items-center gap-1 cursor-pointer"
          >
            {paused ? <Play className="w-3 h-3" /> : <Pause className="w-3 h-3" />}
            <span>{paused ? "Play" : "Pause"}</span>
          </button>

          <button
            type="button"
            onClick={() => setHdBraille((v) => !v)}
            title="Switch between 2x4 Braille HD and Classic ASCII"
            className="px-2 py-1 rounded-lg bg-white/5 hover:bg-white/15 border border-current/25 font-bold inline-flex items-center gap-1 cursor-pointer"
          >
            <Sparkles className="w-3 h-3" />
            <span>{hdBraille ? "Braille HD" : "ASCII"}</span>
          </button>

          <button
            type="button"
            onClick={() => setMonochrome((v) => !v)}
            title="Toggle Pure B&W / Emerald CRT"
            className="px-2 py-1 rounded-lg bg-white/5 hover:bg-white/15 border border-current/25 font-bold inline-flex items-center gap-1 cursor-pointer"
          >
            <Contrast className="w-3 h-3" />
            <span>{monochrome ? "B&W" : "Emerald"}</span>
          </button>

          {usingVideo && (
            <button
              type="button"
              onClick={toggleMute}
              title={muted ? "Unmute" : "Mute"}
              className="px-2 py-1 rounded-lg bg-white/5 hover:bg-white/15 border border-current/25 font-bold inline-flex items-center gap-1 cursor-pointer"
            >
              {muted ? (
                <VolumeX className="w-3 h-3 text-red-400" />
              ) : (
                <Volume2 className="w-3 h-3" />
              )}
            </button>
          )}

          <button
            type="button"
            onClick={onStop}
            className="px-2.5 py-1 rounded-lg bg-red-500/20 hover:bg-red-500/35 border border-red-500/35 text-red-300 font-bold inline-flex items-center gap-1 cursor-pointer"
          >
            <Square className="w-3 h-3 fill-current" />
            <span>Stop</span>
          </button>
        </div>
      </div>

      <div className="flex justify-center overflow-x-auto py-1">
        <pre
          ref={preRef}
          className={`text-[9px] sm:text-[11px] leading-[1.0] tracking-[0.02em] whitespace-pre ${
            monochrome
              ? "text-white drop-shadow-[0_0_6px_rgba(255,255,255,0.25)]"
              : "text-emerald-300 drop-shadow-[0_0_8px_rgba(16,185,129,0.3)]"
          }`}
        />
      </div>

      {usingVideo && duration > 0 && (
        <div className="mt-2 flex items-center gap-2 text-[10px] opacity-80">
          <span>{formatTime(elapsed)}</span>
          <input
            type="range"
            min={0}
            max={duration}
            step={0.1}
            value={elapsed}
            onChange={handleSeek}
            className="flex-1 h-1 accent-emerald-400 cursor-pointer"
          />
          <span>{formatTime(duration)}</span>
        </div>
      )}
    </div>
  );
}