"use client";

import React, { useEffect, useRef, useState } from "react";
import { Square } from "lucide-react";

const ASCII_RAMP = " .:-=+*#%@";
const COLS = 68;
const ROWS = 26;

function renderSceneFrame(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  t: number
) {
  const scene = Math.floor(t / 4) % 5;
  const st = (t % 4) / 4;

  // Alternate classic Bad Apple black/white inversion between scenes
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
    // Scene 0: Falling & spinning Apple silhouette
    const dropY = cy + Math.sin(st * Math.PI * 2) * 3;
    const scaleX = Math.cos(t * 3.5);
    ctx.save();
    ctx.translate(cx, dropY);
    ctx.scale(Math.max(0.22, Math.abs(scaleX)), 1);

    // Left & right lobes of apple
    ctx.beginPath();
    ctx.arc(-4.5, 1, 8.5, 0, Math.PI * 2);
    ctx.arc(4.5, 1, 8.5, 0, Math.PI * 2);
    ctx.fill();

    // Stem & leaf
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, -6);
    ctx.quadraticCurveTo(1, -11, 4, -12);
    ctx.stroke();

    ctx.beginPath();
    ctx.ellipse(4.5, -10.5, 4, 2, -0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  } else if (scene === 1) {
    // Scene 1: Rotating Yin-Yang Orb morphing into Reimu silhouette
    const angle = t * 4.2;
    const r = 10.5;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);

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
    // Scene 2: Marisa Kirisame witch hat & broomstick flight across moon
    ctx.beginPath();
    ctx.arc(cx + 12, cy - 3, 9, 0, Math.PI * 2);
    ctx.fill();

    const flyX = ((st * 1.4 - 0.2) * w) | 0;
    const bobY = cy + 2 + Math.sin(t * 7) * 2;

    ctx.save();
    ctx.translate(flyX, bobY);
    ctx.rotate(-0.18);

    // Broomstick
    ctx.fillStyle = bg;
    ctx.fillRect(-16, 3, 30, 1.6);
    ctx.beginPath();
    ctx.moveTo(-16, 3.8);
    ctx.lineTo(-23, 0);
    ctx.lineTo(-22, 7.5);
    ctx.closePath();
    ctx.fill();

    // Witch hat & cape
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
    // Scene 3: Sakuya Izayoi clockwork ring & spinning knives
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(cx, cy, 11, 0, Math.PI * 2);
    ctx.stroke();

    // Clock hands
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(t * 2) * 7, cy + Math.sin(t * 2) * 7);
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(t * 8) * 9.5, cy + Math.sin(t * 8) * 9.5);
    ctx.stroke();

    // Orbiting knives
    for (let i = 0; i < 8; i++) {
      const a = t * 3 + (i * Math.PI) / 4;
      const kx = cx + Math.cos(a) * 16;
      const ky = cy + Math.sin(a) * 10;
      ctx.save();
      ctx.translate(kx, ky);
      ctx.rotate(a + Math.PI / 2);
      ctx.beginPath();
      ctx.moveTo(0, -3);
      ctx.lineTo(1.5, 2);
      ctx.lineTo(-1.5, 2);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  } else {
    // Scene 4: Remilia Scarlet bat-wing silhouette & crimson moon
    ctx.beginPath();
    ctx.arc(cx, cy - 1, 10.5, 0, Math.PI * 2);
    ctx.fill();

    const flap = Math.sin(t * 9) * 3;
    ctx.fillStyle = bg;
    // Left & right bat wings
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.quadraticCurveTo(cx - 12, cy - 10 + flap, cx - 22, cy - 3 + flap);
    ctx.lineTo(cx - 15, cy + 4);
    ctx.lineTo(cx - 8, cy + 2);
    ctx.lineTo(cx - 3, cy + 6);
    ctx.lineTo(cx, cy + 3);
    ctx.lineTo(cx + 3, cy + 6);
    ctx.lineTo(cx + 8, cy + 2);
    ctx.lineTo(cx + 15, cy + 4);
    ctx.lineTo(cx + 22, cy - 3 + flap);
    ctx.quadraticCurveTo(cx + 12, cy - 10 + flap, cx, cy);
    ctx.fill();
  }
}

export default function BadApplePlayer({ onStop }: { onStop: () => void }) {
  const [asciiFrame, setAsciiFrame] = useState("");
  const [elapsed, setElapsed] = useState(0);
  const startRef = useRef<number>(Date.now());

  useEffect(() => {
    const canvas = document.createElement("canvas");
    canvas.width = COLS;
    canvas.height = ROWS;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return;

    const tick = () => {
      const t = (Date.now() - startRef.current) / 1000;
      setElapsed(t);
      renderSceneFrame(ctx, COLS, ROWS, t);

      const imgData = ctx.getImageData(0, 0, COLS, ROWS).data;
      const lines: string[] = [];
      for (let y = 0; y < ROWS; y++) {
        let row = "";
        for (let x = 0; x < COLS; x++) {
          const idx = (y * COLS + x) * 4;
          const lum = imgData[idx] / 255;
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
      if (e.key === "Escape" || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "c")) {
        e.preventDefault();
        onStop();
      }
    };
    window.addEventListener("keydown", onKey);

    return () => {
      clearInterval(interval);
      window.removeEventListener("keydown", onKey);
    };
  }, [onStop]);

  return (
    <div className="my-2 rounded-xl bg-[#030d0a] border border-emerald-500/35 p-3 font-mono select-none">
      <div className="flex items-center justify-between text-[11px] text-emerald-300 mb-2">
        <span className="font-extrabold">
          🍎 Bad Apple!! — Touhou ASCII Render ({elapsed.toFixed(1)}s · 24 FPS)
        </span>
        <button
          type="button"
          onClick={onStop}
          className="px-2.5 py-1 rounded-lg bg-red-500/20 hover:bg-red-500/35 border border-red-500/30 text-red-300 font-bold inline-flex items-center gap-1 cursor-pointer"
        >
          <Square className="w-3 h-3 fill-current" />
          <span>Stop (Esc)</span>
        </button>
      </div>
      <pre className="text-[9px] sm:text-[11px] leading-[1.05] text-emerald-300 overflow-x-auto whitespace-pre">
        {asciiFrame}
      </pre>
    </div>
  );
}
