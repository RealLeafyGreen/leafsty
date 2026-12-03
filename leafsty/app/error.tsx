"use client";

import React from "react";

export default function GlobalRouteError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="min-h-screen w-screen flex flex-col items-center justify-center bg-[#071410] text-emerald-50 p-6 select-text">
      <div className="w-full max-w-lg rounded-3xl bg-[#0b211a] border border-red-500/35 p-6 shadow-2xl space-y-4">
        <div className="text-xs font-extrabold uppercase tracking-wider text-red-400">
          Leafsty Runtime Error
        </div>
        <h2 className="text-lg font-extrabold text-white">
          {error?.message || "Unexpected client-side exception"}
        </h2>
        {error?.stack && (
          <pre className="p-3 rounded-xl bg-[#04120e] border border-emerald-500/20 text-[11px] font-mono text-emerald-200 overflow-x-auto whitespace-pre-wrap max-h-56">
            {error.stack.split("\n").slice(0, 6).join("\n")}
          </pre>
        )}
        <div className="flex items-center gap-3 pt-1">
          <button
            type="button"
            onClick={() => reset()}
            className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold cursor-pointer"
          >
            Try Again
          </button>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="px-4 py-2 rounded-xl bg-[#0d261e] border border-emerald-500/25 text-emerald-200 text-xs font-bold cursor-pointer"
          >
            Reload App
          </button>
        </div>
      </div>
    </div>
  );
}
