"use client";

import React, { useEffect, useRef, useState } from "react";
import { Square, Volume2, VolumeX } from "lucide-react";

const ASCII_RAMP = " .:-=+*#%@";
const COLS = 74;
const ROWS = 28;

function renderFallbackFrame(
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

  const cx = w / 2;
  const cy = h / 2;

  if (scene === 0) {
    const dropY = cy + Math.sin(st * Math.PI * 2) * 3;
    const scaleX = Math.cos(t * 3.5);
    ctx.save();
    ctx.translate(cx, dropY);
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
    ctx.translate(cx, cy);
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
    ctx.arc(cx + 14, cy - 3, 9.5, 0, Math.PI * 2);
    ctx.fill();
    const flyX = ((st * 1.4 - 0.2) * w) | 0;
    const bobY = cy + 2 + Math.sin(t * 7) * 2;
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
    ctx.arc(cx, cy, 11.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(t * 2) * 7.5, cy + Math.sin(t * 2) * 7.5);
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(t * 8) * 10, cy + Math.sin(t * 8) * 10);
    ctx.stroke();
    for (let i = 0; i < 8; i++) {
      const a = t * 3 + (i * Math.PI) / 4;
      ctx.save();
      ctx.translate(cx + Math.cos(a) * 18, cy + Math.sin(a) * 11);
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
    ctx.arc(cx, cy - 1, 11, 0, Math.PI * 2);
    ctx.fill();
    const flap = Math.sin(t * 9) * 3;
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.quadraticCurveTo(cx - 13, cy - 10 + flap, cx - 24, cy - 3 + flap);
    ctx.lineTo(cx - 16, cy + 4);
    ctx.lineTo(cx - 8, cy + 2);
    ctx.lineTo(cx - 3, cy + 6);
    ctx.lineTo(cx, cy + 3);
    ctx.lineTo(cx + 3, cy + 6);
    ctx.lineTo(cx + 8, cy + 2);
    ctx.lineTo(cx + 16, cy + 4);
    ctx.lineTo(cx + 24, cy - 3 + flap);
    ctx.quadraticCurveTo(cx + 13, cy - 10 + flap, cx, cy);
    ctx.fill();
  }
}

export default function BadApplePlayer({ onStop }: { onStop: () => void }) {
  const [asciiFrame, setAsciiFrame] = useState("");
  const [elapsed, setElapsed] = useState(0);
  const [usingVideo, setUsingVideo] = useState(false);
  const [muted, setMuted] = useState(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const startRef = useRef<number>(Date.now());

  useEffect(() => {
    const canvas = document.createElement("canvas");
    canvas.width = COLS;
    canvas.height = ROWS;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return;

    const video = document.createElement("video");
    video.src = "/badapple.mp4";
    video.crossOrigin = "anonymous";
    video.playsInline = true;
    video.loop = true;
    video.muted = false;
    videoRef.current = video;

    let videoReady = false;

    const handleCanPlay = () => {
      videoReady = true;
      setUsingVideo(true);
      video.play().catch(() => {
        video.muted = true;
        setMuted(true);
        video.play().catch(() => {});
      });
    };

    const handleVideoError = () => {
      videoReady = false;
      setUsingVideo(false);
    };

    video.addEventListener("canplay", handleCanPlay);
    video.addEventListener("error", handleVideoError);
    video.load();

    const tick = () => {
      if (videoReady && !video.paused && !video.ended && video.readyState >= 2) {
        setElapsed(video.currentTime);
        ctx.drawImage(video, 0, 0, COLS, ROWS);
      } else {
        const t = (Date.now() - startRef.current) / 1000;
        setElapsed(t);
        renderFallbackFrame(ctx, COLS, ROWS, t);
      }

      const imgData = ctx.getImageData(0, 0, COLS, ROWS).data;
      const lines: string[] = [];
      for (let y = 0; y < ROWS; y++) {
        let row = "";
        for (let x = 0; x < COLS; x++) {
          const idx = (y * COLS + x) * 4;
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
        lines.push(row);
      }
      setAsciiFrame(lines.join("\n"));
    };

    tick();
    const interval = setInterval(tick, 1000 / 24);

    const onKey = (e: KeyboardEvent) => {
      if (
        e.key === "Escape" ||
        ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "c")
      ) {
        e.preventDefault();
        onStop();
      }
    };
    window.addEventListener("keydown", onKey);

    return () => {
      clearInterval(interval);
      window.removeEventListener("keydown", onKey);
      video.removeEventListener("canplay", handleCanPlay);
      video.removeEventListener("error", handleVideoError);
      video.pause();
      video.src = "";
      videoRef.current = null;
    };
  }, [onStop]);

  const toggleMute = () => {
    const v = videoRef.current;
    if (!v) return;
    v.muted = !v.muted;
    setMuted(v.muted);
  };

  return (
    <div className="my-2 rounded-xl bg-[#030d0a] border border-emerald-500/35 p-3 font-mono select-none">
      <div className="flex items-center justify-between gap-2 text-[11px] text-emerald-300 mb-2">
        <span className="font-extrabold truncate">
          🍎 Bad Apple!! —{" "}
          {usingVideo ? "PV Video -> ASCII" : "Touhou ASCII Synth"} (
          {elapsed.toFixed(1)}s · 24 FPS)
        </span>
        <div className="flex items-center gap-1.5 shrink-0">
          {usingVideo && (
            <button
              type="button"
              onClick={toggleMute}
              title={muted ? "Unmute Audio" : "Mute Audio"}
              className="px-2 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-200 font-bold inline-flex items-center gap-1 cursor-pointer"
            >
              {muted ? (
                <VolumeX className="w-3 h-3 text-red-300" />
              ) : (
                <Volume2 className="w-3 h-3 text-emerald-300" />
              )}
              <span>{muted ? "Muted" : "Audio"}</span>
            </button>
          )}
          <button
            type="button"
            onClick={onStop}
            className="px-2.5 py-1 rounded-lg bg-red-500/20 hover:bg-red-500/35 border border-red-500/30 text-red-300 font-bold inline-flex items-center gap-1 cursor-pointer"
          >
            <Square className="w-3 h-3 fill-current" />
            <span>Stop (Esc)</span>
          </button>
        </div>
      </div>
      <pre className="text-[8.5px] sm:text-[10.5px] leading-[1.05] text-emerald-300 overflow-x-auto whitespace-pre">
        {asciiFrame}
      </pre>
    </div>
  );
}
