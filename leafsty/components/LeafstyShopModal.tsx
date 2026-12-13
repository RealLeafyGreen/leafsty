"use client";

import React, { useEffect } from "react";
import { Store, X, Sparkles } from "lucide-react";
import CreatorMarketplace from "./CreatorMarketplace";

interface LeafstyShopModalProps {
  isOpen: boolean;
  currentUserId: string;
  onClose: () => void;
}

export default function LeafstyShopModal({
  isOpen,
  currentUserId,
  onClose,
}: LeafstyShopModalProps) {
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-4xl max-h-[88vh] rounded-3xl bg-[#081914] border border-emerald-500/30 shadow-2xl overflow-hidden text-emerald-50 flex flex-col"
      >
        <div className="px-5 py-4 bg-gradient-to-r from-[#061812] via-[#0b2920] to-[#061812] border-b border-emerald-500/20 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-emerald-500/20 border border-emerald-400/35 text-emerald-300 flex items-center justify-center shrink-0 shadow-md">
              <Store className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="text-base font-extrabold text-white truncate">
                  Leafsty Creator Store
                </h2>
                <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/15 border border-amber-400/30 text-[10px] font-extrabold text-amber-200">
                  <Sparkles className="w-3 h-3" />
                  <span>Cosmetics &amp; Packs</span>
                </span>
              </div>
              <p className="text-xs text-emerald-300/75 truncate">
                Unlock custom stickers, avatar frames &amp; banners with Leafs
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            title="Close Store"
            className="w-8 h-8 rounded-full bg-[#0d261e] hover:bg-emerald-500/20 border border-emerald-500/25 flex items-center justify-center text-emerald-200 hover:text-white transition cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 sm:p-6">
          <CreatorMarketplace currentUserId={currentUserId} />
        </div>
      </div>
    </div>
  );
}
