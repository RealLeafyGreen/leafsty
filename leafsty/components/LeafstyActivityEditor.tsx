"use client";

import React, { useState } from "react";
import {
  Gamepad2,
  Headphones,
  Tv,
  Radio,
  Code2,
  Sparkles,
  X,
} from "lucide-react";

export type ActivityKind =
  | "playing"
  | "listening"
  | "watching"
  | "streaming"
  | "coding"
  | "custom";

export interface LeafstyActivity {
  type: ActivityKind;
  title: string;
  details?: string;
  startedAt: number;
}

export const ACTIVITY_META: Record<
  ActivityKind,
  { verb: string; badge: string; accent: string }
> = {
  playing: {
    verb: "Playing",
    badge: "🎮 Playing",
    accent: "text-emerald-400 bg-emerald-500/15 border-emerald-400/30",
  },
  listening: {
    verb: "Listening to",
    badge: "🎧 Listening",
    accent: "text-green-400 bg-green-500/15 border-green-400/30",
  },
  watching: {
    verb: "Watching",
    badge: "📺 Watching",
    accent: "text-sky-400 bg-sky-500/15 border-sky-400/30",
  },
  streaming: {
    verb: "Streaming",
    badge: "🟣 Streaming",
    accent: "text-purple-400 bg-purple-500/15 border-purple-400/30",
  },
  coding: {
    verb: "Coding",
    badge: "💻 Coding",
    accent: "text-amber-400 bg-amber-500/15 border-amber-400/30",
  },
  custom: {
    verb: "Doing",
    badge: "✨ Activity",
    accent: "text-teal-400 bg-teal-500/15 border-teal-400/30",
  },
};

export function formatElapsed(startedAt?: number): string {
  if (!startedAt) return "";
  const diffSec = Math.max(0, Math.floor((Date.now() - startedAt) / 1000));
  const hrs = Math.floor(diffSec / 3600);
  const mins = Math.floor((diffSec % 3600) / 60);
  const secs = diffSec % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return hrs > 0
    ? `${pad(hrs)}:${pad(mins)}:${pad(secs)} elapsed`
    : `${pad(mins)}:${pad(secs)} elapsed`;
}

export default function LeafstyActivityEditor({
  initial,
  onSave,
  onClose,
}: {
  initial?: LeafstyActivity | null;
  onSave: (activity: LeafstyActivity | null) => Promise<void> | void;
  onClose: () => void;
}) {
  const [type, setType] = useState<ActivityKind>(initial?.type || "playing");
  const [title, setTitle] = useState(initial?.title || "");
  const [details, setDetails] = useState(initial?.details || "");
  const [saving, setSaving] = useState(false);

  const presets: Array<{ type: ActivityKind; title: string; details: string }> = [
    { type: "playing", title: "SNAC", details: "Leafsty Arcade • High Score Run" },
    { type: "playing", title: "Geometry Dash", details: "Practicing Extreme Demon" },
    { type: "listening", title: "Lo-Fi Beats", details: "Chilling in Leafsty" },
    { type: "coding", title: "Leafsty App", details: "Shipping new features" },
  ];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || saving) return;
    setSaving(true);
    try {
      await onSave({
        type,
        title: title.trim(),
        details: details.trim(),
        startedAt:
          initial?.title === title.trim() && initial?.type === type
            ? initial.startedAt
            : Date.now(),
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm rounded-2xl bg-[#081914] border border-emerald-500/30 p-5 text-emerald-50 shadow-2xl space-y-4"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Gamepad2 className="w-4 h-4 text-emerald-400" />
            <h3 className="text-sm font-extrabold">Set Live Activity</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-emerald-300/70 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="grid grid-cols-3 gap-1.5">
            {(
              [
                { id: "playing", label: "Playing", icon: Gamepad2 },
                { id: "listening", label: "Listening", icon: Headphones },
                { id: "watching", label: "Watching", icon: Tv },
                { id: "streaming", label: "Streaming", icon: Radio },
                { id: "coding", label: "Coding", icon: Code2 },
                { id: "custom", label: "Custom", icon: Sparkles },
              ] as const
            ).map((opt) => {
              const Icon = opt.icon;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setType(opt.id)}
                  className={`py-1.5 px-2 rounded-xl border text-[11px] font-bold flex items-center justify-center gap-1 transition cursor-pointer ${
                    type === opt.id
                      ? "bg-emerald-600 border-emerald-400 text-white"
                      : "bg-[#0d261e] border-emerald-500/20 text-emerald-200/80 hover:border-emerald-400/50"
                  }`}
                >
                  <Icon className="w-3 h-3" />
                  <span>{opt.label}</span>
                </button>
              );
            })}
          </div>

          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-emerald-300/70 mb-1">
              {ACTIVITY_META[type].verb} what?
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Geometry Dash, Spotify, YouTube..."
              autoFocus
              className="w-full px-3 py-2 rounded-xl bg-[#0d261e] border border-emerald-500/25 text-xs text-emerald-50 placeholder:text-emerald-300/40 focus:outline-none focus:border-emerald-400"
            />
          </div>

          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-emerald-300/70 mb-1">
              Details (optional)
            </label>
            <input
              type="text"
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              placeholder="e.g. Grinding levels • Ranked"
              className="w-full px-3 py-2 rounded-xl bg-[#0d261e] border border-emerald-500/25 text-xs text-emerald-50 placeholder:text-emerald-300/40 focus:outline-none focus:border-emerald-400"
            />
          </div>

          <div className="flex flex-wrap gap-1.5">
            {presets.map((p) => (
              <button
                key={p.title}
                type="button"
                onClick={() => {
                  setType(p.type);
                  setTitle(p.title);
                  setDetails(p.details);
                }}
                className="px-2 py-0.5 rounded-full bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/25 text-[10px] font-bold text-emerald-200 cursor-pointer"
              >
                {ACTIVITY_META[p.type].verb} {p.title}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 pt-1">
            <button
              type="submit"
              disabled={!title.trim() || saving}
              className="flex-1 py-2 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-45 text-white font-extrabold text-xs transition cursor-pointer"
            >
              {saving ? "Saving..." : "Save Activity"}
            </button>
            {initial?.title && (
              <button
                type="button"
                disabled={saving}
                onClick={async () => {
                  setSaving(true);
                  try {
                    await onSave(null);
                    onClose();
                  } finally {
                    setSaving(false);
                  }
                }}
                className="py-2 px-3 rounded-xl bg-red-500/20 hover:bg-red-500/30 border border-red-400/30 text-red-200 font-bold text-xs cursor-pointer"
              >
                Clear
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
