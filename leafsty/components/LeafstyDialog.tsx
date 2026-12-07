"use client";

import React, { useEffect, useState } from "react";
import { AlertTriangle, ShieldAlert, X } from "lucide-react";

interface DialogRequest {
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
  alertOnly?: boolean;
  resolve: (confirmed: boolean) => void;
}

type DialogListener = (req: DialogRequest) => void;
const listeners = new Set<DialogListener>();

export function leafstyConfirm(options: {
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
}): Promise<boolean> {
  return new Promise((resolve) => {
    if (listeners.size === 0) {
      resolve(await leafstyConfirm({ title: "Confirm Action", danger: true, message: $1 })(options.message));
      return;
    }
    const req: DialogRequest = { ...options, resolve };
    listeners.forEach((fn) => fn(req));
  });
}

export function leafstyAlert(options: {
  title: string;
  message: string;
  confirmLabel?: string;
}): Promise<void> {
  return new Promise((resolve) => {
    if (listeners.size === 0) {
      window.alert(options.message);
      resolve();
      return;
    }
    const req: DialogRequest = {
      ...options,
      alertOnly: true,
      resolve: () => resolve(),
    };
    listeners.forEach((fn) => fn(req));
  });
}

export default function LeafstyDialogHost() {
  const [active, setActive] = useState<DialogRequest | null>(null);

  useEffect(() => {
    const handler: DialogListener = (req) => setActive(req);
    listeners.add(handler);

    const origAlert = window.alert;
    window.alert = (msg?: any) => {
      leafstyAlert({
        title: "Leafsty Notice",
        message: String(msg ?? ""),
      });
    };

    return () => {
      listeners.delete(handler);
      window.alert = origAlert;
    };
  }, []);

  useEffect(() => {
    if (!active) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        active.resolve(false);
        setActive(null);
      }
      if (e.key === "Enter") {
        e.preventDefault();
        active.resolve(true);
        setActive(null);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [active]);

  if (!active) return null;

  const closeWith = (val: boolean) => {
    active.resolve(val);
    setActive(null);
  };

  return (
    <div
      onClick={() => closeWith(false)}
      className="fixed inset-0 z-[100] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 animate-fadeIn"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm rounded-3xl bg-[#081914] border border-emerald-500/30 p-5 text-emerald-50 shadow-2xl space-y-4"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div
              className={`w-9 h-9 rounded-2xl flex items-center justify-center shrink-0 ${
                active.danger
                  ? "bg-red-500/15 border border-red-500/30 text-red-400"
                  : "bg-emerald-500/15 border border-emerald-400/30 text-emerald-300"
              }`}
            >
              {active.danger ? (
                <ShieldAlert className="w-4 h-4" />
              ) : (
                <AlertTriangle className="w-4 h-4" />
              )}
            </div>
            <h3 className="text-sm font-extrabold text-white">
              {active.title}
            </h3>
          </div>
          <button
            type="button"
            onClick={() => closeWith(false)}
            className="p-1 rounded-lg text-emerald-300/70 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-xs text-emerald-200/80 leading-relaxed">
          {active.message}
        </p>

        <div className="flex items-center justify-end gap-2 pt-1">
          {!active.alertOnly && (
            <button
              type="button"
              onClick={() => closeWith(false)}
              className="px-4 py-2 rounded-xl bg-[#0d261e] hover:bg-emerald-500/15 border border-emerald-500/25 text-xs font-bold text-emerald-200 cursor-pointer"
            >
              {active.cancelLabel || "Cancel"}
            </button>
          )}
          <button
            type="button"
            onClick={() => closeWith(true)}
            className={`px-4 py-2 rounded-xl text-xs font-extrabold text-white cursor-pointer ${
              active.danger
                ? "bg-red-600 hover:bg-red-500"
                : "bg-emerald-600 hover:bg-emerald-500"
            }`}
          >
            {active.confirmLabel || (active.alertOnly ? "OK" : "Confirm")}
          </button>
        </div>
      </div>
    </div>
  );
}
