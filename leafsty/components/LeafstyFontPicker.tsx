"use client";

import React, { useRef, useState } from "react";
import { Type, Upload, Check, Loader2 } from "lucide-react";
import { uploadFileToVercelBlob } from "@/lib/blobUpload";
import {
  BUILTIN_LEAFSTY_FONTS,
  LeafstyFontOption,
  applyLeafstyFont,
  getActiveFont,
  getSavedCustomFonts,
  saveCustomFontOption,
} from "@/lib/customFonts";

export default function LeafstyFontPicker() {
  const [activeFont, setActiveFont] = useState<LeafstyFontOption>(() =>
    getActiveFont()
  );
  const [customFonts, setCustomFonts] = useState<LeafstyFontOption[]>(() =>
    getSavedCustomFonts()
  );
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const handleSelect = (font: LeafstyFontOption) => {
    setActiveFont(font);
    applyLeafstyFont(font);
  };

  const handleUploadFont = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    if (!/\.(ttf|otf|woff|woff2)$/i.test(file.name)) {
      setError("Upload a .ttf, .otf, .woff, or .woff2 font file.");
      return;
    }

    setUploading(true);
    setError(null);
    try {
      const url = await uploadFileToVercelBlob(file);
      const cleanName = file.name.replace(/\.[^.]+$/, "").slice(0, 28);
      const id = `custom_${Date.now()}`;
      const newFont: LeafstyFontOption = {
        id,
        name: cleanName || "Custom Font",
        family: `LeafstyCustom_${id}`,
        url,
        isCustom: true,
      };
      saveCustomFontOption(newFont);
      setCustomFonts(getSavedCustomFonts());
      handleSelect(newFont);
    } catch (err: any) {
      setError(err?.message || "Font upload failed");
    } finally {
      setUploading(false);
    }
  };

  const allFonts = [...customFonts, ...BUILTIN_LEAFSTY_FONTS];

  return (
    <div className="rounded-2xl bg-[#081914] border border-emerald-500/25 p-4 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-extrabold text-white">
          <Type className="w-4 h-4 text-emerald-400" />
          <span>Custom App Font</span>
        </div>

        <input
          ref={fileRef}
          type="file"
          accept=".ttf,.otf,.woff,.woff2,font/ttf,font/otf,font/woff,font/woff2"
          onChange={handleUploadFont}
          className="hidden"
        />
        <button
          type="button"
          disabled={uploading}
          onClick={() => fileRef.current?.click()}
          className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-[11px] font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
        >
          {uploading ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <Upload className="w-3.5 h-3.5" />
          )}
          <span>Upload .TTF / .WOFF2</span>
        </button>
      </div>

      {error && (
        <div className="text-[11px] font-bold text-red-300 bg-red-500/15 border border-red-500/30 px-3 py-1.5 rounded-xl">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {allFonts.map((f) => {
          const selected = activeFont.id === f.id;
          return (
            <button
              key={f.id}
              type="button"
              onClick={() => handleSelect(f)}
              className={`p-2.5 rounded-xl border text-left transition flex items-center justify-between gap-2 cursor-pointer ${
                selected
                  ? "bg-emerald-500/20 border-emerald-400 text-white"
                  : "bg-[#0d261e] border-emerald-500/20 text-emerald-200 hover:border-emerald-400/50"
              }`}
            >
              <div className="min-w-0">
                <div className="text-xs font-extrabold truncate">{f.name}</div>
                <div className="text-[10px] text-emerald-300/65 truncate">
                  The quick green leaf jumps! 🌿
                </div>
              </div>
              {selected && (
                <Check className="w-4 h-4 text-emerald-400 shrink-0" />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}