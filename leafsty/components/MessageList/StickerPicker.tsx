"use client";

import { useChatContext } from "stream-chat-react";
import React, { useEffect, useRef, useState } from "react";
import { Plus, Search, Sticker, Trash2, X, Star, Loader2 } from "lucide-react";
import { uploadFileToVercelBlob} from "@/lib/blobUpload";

export interface LeafstyStickerItem {
  id: string;
  title: string;
  url: string;
  pack: "Leafy" | "Gaming" | "Klipy" | "Custom";
}

const CUSTOM_STICKERS_KEY = "leafsty_custom_stickers_v1";
const KLIPY_API_KEY = process.env.NEXT_PUBLIC_KLIPY_API_KEY || "";
const KLIPY_BASE =
  process.env.NEXT_PUBLIC_KLIPY_API_BASE || "https://klipy.com";

function svgToDataUrl(svg: string): string {
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

const BUILTIN_STICKERS: LeafstyStickerItem[] = [
  {
    id: "leafy-wave",
    title: "Leafy Wave",
    pack: "Leafy",
    url: svgToDataUrl(
      `<svg xmlns="http://w3.org" viewBox="0 0 160 160"><rect width="160" height="160" rx="36" fill="#0d2b22"/><circle cx="80" cy="74" r="44" fill="#10b981"/><path d="M80 22 C108 22 126 48 122 76 C118 104 94 118 80 118 C66 118 42 104 38 76 C34 48 52 22 80 22Z" fill="#34d399"/><circle cx="65" cy="68" r="6" fill="#04120e"/><circle cx="95" cy="68" r="6" fill="#04120e"/><path d="M66 84 Q80 98 94 84" stroke="#04120e" stroke-width="5" fill="none" stroke-linecap="round"/><text x="80" y="146" font-family="sans-serif" font-weight="900" font-size="18" fill="#a7f3d0" text-anchor="middle">HII! 👋</text></svg>`
    ),
  },
  {
    id: "leafy-gg",
    title: "GGWP",
    pack: "Leafy",
    url: svgToDataUrl(
      `<svg xmlns="http://w3.org" viewBox="0 0 160 160"><rect width="160" height="160" rx="36" fill="#06281e"/><polygon points="80,14 98,54 142,58 108,86 118,128 80,106 42,128 52,86 18,58 62,54" fill="#f59e0b"/><text x="80" y="88" font-family="sans-serif" font-weight="900" font-size="30" fill="#04120e" text-anchor="middle">GG!</text><text x="80" y="148" font-family="sans-serif" font-weight="800" font-size="15" fill="#fde68a" text-anchor="middle">WELL PLAYED</text></svg>`
    ),
  },
  {
    id: "leafy-love",
    title: "Big Love",
    pack: "Leafy",
    url: svgToDataUrl(
      `<svg xmlns="http://w3.org" viewBox="0 0 160 160"><rect width="160" height="160" rx="36" fill="#2a0d1c"/><path d="M80 124 C80 124 26 88 26 52 C26 34 40 22 56 22 C68 22 76 30 80 38 C84 30 92 22 104 22 C120 22 134 34 134 52 C134 88 80 124 80 124Z" fill="#f43f5e"/><text x="80" y="148" font-family="sans-serif" font-weight="900" font-size="17" fill="#fecdd3" text-anchor="middle">SO GOOD ❤️</text></svg>`
    ),
  },
  {
    id: "leafy-cozy",
    title: "Cozy Tea",
    pack: "Leafy",
    url: svgToDataUrl(
      `<svg xmlns="http://w3.org" viewBox="0 0 160 160"><rect width="160" height="160" rx="36" fill="#0c2620"/><rect x="40" y="58" width="72" height="58" rx="16" fill="#34d399"/><path d="M112 70 H126 A12 12 0 0 1 126 102 H112" stroke="#34d399" stroke-width="8" fill="none"/><path d="M60 44 Q54 32 62 22 M80 44 Q74 32 82 22" stroke="#a7f3d0" stroke-width="5" fill="none" stroke-linecap="round"/><text x="80" y="144" font-family="sans-serif" font-weight="900" font-size="16" fill="#a7f3d0" text-anchor="middle">COZY VIBES</text></svg>`
    ),
  },
  {
    id: "gaming-letsgo",
    title: "Let's Go!",
    pack: "Gaming",
    url: svgToDataUrl(
      `<svg xmlns="http://w3.org" viewBox="0 0 160 160"><rect width="160" height="160" rx="36" fill="#171433"/><text x="80" y="76" font-family="sans-serif" font-weight="900" font-size="34" fill="#38bdf8" text-anchor="middle">LET'S</text><text x="80" y="114" font-family="sans-serif" font-weight="900" font-size="38" fill="#fbbf24" text-anchor="middle">GOOO!</text><text x="80" y="146" font-family="sans-serif" font-weight="800" font-size="15" fill="#c7d2fe" text-anchor="middle">🔥 HYPE 🔥</text></svg>`
    ),
  },
  {
    id: "gaming-clutch",
    title: "1v5 Clutch",
    pack: "Gaming",
    url: svgToDataUrl(
      `<svg xmlns="http://w3.org" viewBox="0 0 160 160"><rect width="160" height="160" rx="36" fill="#1f1209"/><circle cx="80" cy="70" r="42" fill="#f97316"/><text x="80" y="82" font-family="sans-serif" font-weight="900" font-size="30" fill="#fff" text-anchor="middle">1v5</text><text x="80" y="142" font-family="sans-serif" font-weight="900" font-size="20" fill="#fdba74" text-anchor="middle">CLUTCH!</text></svg>`
    ),
  },
  {
    id: "gaming-rip",
    title: "RIP",
    pack: "Gaming",
    url: svgToDataUrl(
      `<svg xmlns="http://w3.org" viewBox="0 0 160 160"><rect width="160" height="160" rx="36" fill="#18181b"/><path d="M44 124 V66 A36 36 0 0 1 116 66 V124 Z" fill="#71717a"/><text x="80" y="86" font-family="sans-serif" font-weight="900" font-size="28" fill="#fafafa" text-anchor="middle">R.I.P</text><text x="80" y="148" font-family="sans-serif" font-weight="800" font-size="15" fill="#a1a1aa" text-anchor="middle">OOF 💀</text></svg>`
    ),
  },
  {
    id: "gaming-bigbrain",
    title: "Big Brain",
    pack: "Gaming",
    url: svgToDataUrl(
      `<svg xmlns="http://w3.org" viewBox="0 0 160 160"><rect width="160" height="160" rx="36" fill="#1e1035"/><circle cx="80" cy="68" r="40" fill="#c084fc"/><text x="80" y="78" font-family="sans-serif" font-weight="900" font-size="26" fill="#1e1035" text-anchor="middle">200 IQ</text><text x="80" y="142" font-family="sans-serif" font-weight="900" font-size="18" fill="#e9d5ff" text-anchor="middle">BIG BRAIN 🧠</text></svg>`
    ),
  },
];

function parseKlipyStickers(payload: any): LeafstyStickerItem[] {
  const rawList: any[] =
    payload?.data?.data ||
    payload?.data ||
    payload?.results ||
    payload?.stickers ||
    [];

  if (!Array.isArray(rawList)) return [];

  return rawList
    .map((item: any, idx: number): LeafstyStickerItem | null => {
      const f = item?.file || item?.files || item?.media || {};
      const url =
        f?.hd?.webp?.url ||
        f?.hd?.gif?.url ||
        f?.hd?.png?.url ||
        f?.md?.webp?.url ||
        f?.md?.gif?.url ||
        f?.sm?.webp?.url ||
        f?.sm?.gif?.url ||
        item?.url ||
        item?.image_url ||
        "";

      if (!url) return null;
      return {
        id: String(item?.id || item?.slug || `klipy-sticker-${idx}`),
        title: String(item?.title || item?.slug || "Klipy Sticker"),
        url: String(url),
        pack: "Klipy",
      };
    })
    .filter((x): x is LeafstyStickerItem => Boolean(x));
}

export default function StickerPicker({
  onSelectSticker,
  onClose,
}: {
  onSelectSticker: (sticker: LeafstyStickerItem) => void;
  onClose: () => void;
}) {
  const [tab, setTab] = useState<
    "All" | "Klipy" | "Leafy" | "Gaming" | "Custom"
  >("Klipy");
  const [query, setQuery] = useState("");
  const [klipyStickers, setKlipyStickers] = useState<LeafstyStickerItem[]>([]);
  const [loadingKlipy, setLoadingKlipy] = useState(false);

  const [customStickers, setCustomStickers] = useState<LeafstyStickerItem[]>(
    []
  );
  const [showAddForm, setShowAddForm] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newUrl, setNewUrl] = useState("");
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const { client } = useChatContext() as any;
  const currentUserId = String(client?.userID || client?.user?.id || "").toLowerCase();

  useEffect(() => {
    if (tab !== "Klipy") return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        setLoadingKlipy(true);
        const trimmed = query.trim();
        const searchTerm = trimmed ? `${trimmed} sticker` : "cute sticker";
        const res = await fetch(
          `/api/gifs?q=${encodeURIComponent(searchTerm)}&type=stickers`
        );
        const data = await res.json().catch(() => ({ gifs: [] }));
        const rawList = Array.isArray(data?.gifs)
          ? data.gifs
          : Array.isArray(data?.stickers)
          ? data.stickers
          : [];

        const mapped: LeafstyStickerItem[] = rawList
          .map((item: any, idx: number) => {
            const url = String(
              item?.fullUrl || item?.previewUrl || item?.url || ""
            );
            if (!url) return null;
            return {
              id: String(item?.id || `klipy-st-${idx}`),
              title: String(item?.title || "Klipy Sticker"),
              url,
              pack: "Klipy",
            };
          })
          .filter(Boolean) as LeafstyStickerItem[];

        if (!cancelled) setKlipyStickers(mapped);
      } catch {
        if (!cancelled) setKlipyStickers([]);
      } finally {
        if (!cancelled) setLoadingKlipy(false);
      }
    }, 250);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [tab, query]);

  useEffect(() => {
    let localSaved: LeafstyStickerItem[] = [];
    try {
      const raw = JSON.parse(
        localStorage.getItem(CUSTOM_STICKERS_KEY) || "[]"
      );
      if (Array.isArray(raw)) localSaved = raw;
    } catch {}
    setCustomStickers(localSaved);

    if (!currentUserId) return;
    let cancelled = false;

    (async () => {
      try {
        const [balRes, mktRes] = await Promise.all([
          fetch("/api/leafs", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action: "balance", userId: currentUserId }),
          }).then((r) => r.json()),
          fetch("/api/leafs", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              action: "list-market",
              userId: currentUserId,
            }),
          }).then((r) => r.json()),
        ]);

        if (cancelled) return;
        const ownedSet = new Set<string>(
          Array.isArray(balRes?.ownedMarketIds) ? balRes.ownedMarketIds : []
        );
        const marketItems: any[] = Array.isArray(mktRes?.items)
          ? mktRes.items
          : [];

        const shopStickers: LeafstyStickerItem[] = [];
        for (const it of marketItems) {
          if (it?.status !== "approved") continue;
          const cat = it?.category || "sticker_pack";
          if (cat !== "sticker_pack") continue;
          const isMine =
            ownedSet.has(it.id) ||
            String(it.creatorId || "").toLowerCase() === currentUserId;
          if (!isMine) continue;

          const packList =
            Array.isArray(it.stickers) && it.stickers.length > 0
              ? it.stickers
              : [{ title: it.title, url: it.url }];

          packList.forEach((st: any, idx: number) => {
            if (!st?.url) return;
            shopStickers.push({
              id: `${it.id}-${idx}`,
              title: String(st.title || it.title || "Shop Sticker"),
              url: String(st.url),
              pack: "Custom",
            });
          });
        }

        if (shopStickers.length > 0) {
          const shopIds = new Set(shopStickers.map((s) => s.id));
          const merged = [
            ...shopStickers,
            ...localSaved.filter((s) => !shopIds.has(s.id)),
          ];
          setCustomStickers(merged);
          try {
            localStorage.setItem(CUSTOM_STICKERS_KEY, JSON.stringify(merged));
          } catch {}
        }
      } catch {}
    })();

    return () => {
      cancelled = true;
    };
  }, [currentUserId]);

  const saveCustomStickers = (next: LeafstyStickerItem[]) => {
    setCustomStickers(next);
    try {
      localStorage.setItem(CUSTOM_STICKERS_KEY, JSON.stringify(next));
    } catch {}
  };

  const toggleSaveSticker = (item: LeafstyStickerItem) => {
    const exists = customStickers.some((c) => c.url === item.url);
    if (exists) {
      saveCustomStickers(customStickers.filter((c) => c.url !== item.url));
    } else {
      saveCustomStickers([
        { ...item, id: `custom-${Date.now()}`, pack: "Custom" },
        ...customStickers,
      ]);
    }
  };

  const handleFilePick = async (file?: File) => {
    if (!file || !file.type.startsWith("image/")) return;
    try {
      const cdnUrl = await uploadFileToVercelBlob(file);
      const newSticker: LeafstyStickerItem = {
        id: `custom-${Date.now()}`,
        title:
          file.name.replace(/\.[^.]+$/, "").slice(0, 24) || "Custom Sticker",
        url: cdnUrl,
        pack: "Custom",
      };
      const next = [newSticker, ...customStickers];
      setCustomStickers(next);
      try {
        localStorage.setItem(CUSTOM_STICKERS_KEY, JSON.stringify(next));
      } catch {}
      setTab("Custom");
    } catch (err) {
      console.error("Failed to upload custom sticker:", err);
    }
  };

  const handleAddUrlSticker = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanUrl = newUrl.trim();
    if (!cleanUrl) return;
    const created: LeafstyStickerItem = {
      id: `custom-${Date.now()}`,
      title: newTitle.trim() || "Custom Sticker",
      url: cleanUrl,
      pack: "Custom",
    };
    saveCustomStickers([created, ...customStickers]);
    setNewTitle("");
    setNewUrl("");
    setShowAddForm(false);
    setTab("Custom");
  };

  const allStickers = [...customStickers, ...klipyStickers, ...BUILTIN_STICKERS];
  const filtered = allStickers.filter((s) => {
    if (tab !== "All" && s.pack !== tab) return false;
    if (tab !== "Klipy" && query.trim()) {
      return s.title.toLowerCase().includes(query.trim().toLowerCase());
    }
    return true;
  });

  return (
    <div className="w-80 sm:w-96 rounded-2xl bg-[#081914] border border-emerald-500/30 shadow-2xl overflow-hidden text-emerald-50">
      <div className="p-2.5 bg-[#061410] border-b border-emerald-500/15 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-xs font-extrabold text-emerald-200">
            <Sticker className="w-4 h-4 text-emerald-400" />
            <span>Leafsty Stickers</span>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setShowAddForm((v) => !v)}
              className="px-2 py-1 rounded-lg bg-emerald-600/25 hover:bg-emerald-600/40 border border-emerald-400/30 text-[10px] font-extrabold text-emerald-200 inline-flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3 h-3" />
              <span>Add Sticker</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1 rounded-lg text-emerald-300/60 hover:text-white cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div className="relative">
          <Search className="w-3.5 h-3.5 text-emerald-400/60 absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search Klipy & Leafsty stickers..."
            className="w-full pl-8 pr-3 py-1 rounded-lg bg-[#0d261e] border border-emerald-500/25 text-xs text-emerald-50 placeholder:text-emerald-300/45 focus:outline-none focus:border-emerald-400"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1">
          {(["Klipy", "All", "Leafy", "Gaming", "Custom"] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={`px-2 py-0.5 rounded-lg text-[10px] font-bold cursor-pointer ${
                tab === t
                  ? "bg-emerald-600 text-white"
                  : "text-emerald-300/70 hover:text-white hover:bg-emerald-500/15"
              }`}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      {showAddForm && (
        <form
          onSubmit={handleAddUrlSticker}
          className="p-2.5 bg-[#061410] border-b border-emerald-500/20 space-y-2"
        >
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={(e) => {
              handleFilePick(e.target.files?.[0]);
              e.target.value = "";
            }}
            className="hidden"
          />
          <div className="flex gap-1.5">
            <input
              type="text"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="Sticker name..."
              className="flex-1 px-2.5 py-1.5 rounded-lg bg-[#0d261e] border border-emerald-500/25 text-xs text-white focus:outline-none"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="px-2.5 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/30 text-[11px] font-bold text-emerald-200 cursor-pointer shrink-0"
            >
              Upload File
            </button>
          </div>
          <div className="flex gap-1.5">
            <input
              type="url"
              value={newUrl}
              onChange={(e) => setNewUrl(e.target.value)}
              placeholder="Or paste image/GIF URL..."
              className="flex-1 px-2.5 py-1.5 rounded-lg bg-[#0d261e] border border-emerald-500/25 text-xs text-white focus:outline-none"
            />
            <button
              type="submit"
              className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold cursor-pointer shrink-0"
            >
              Save
            </button>
          </div>
        </form>
      )}

      <div className="p-2.5 h-60 overflow-y-auto grid grid-cols-3 gap-2 content-start">
        {loadingKlipy && tab === "Klipy" ? (
          <div className="col-span-3 py-10 flex items-center justify-center gap-2 text-xs text-emerald-300/75">
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>Loading Klipy stickers...</span>
          </div>
        ) : filtered.length === 0 ? (
          <div className="col-span-3 py-10 text-center text-xs text-emerald-300/60">
            {tab === "Custom"
              ? "No saved stickers yet. Star any Klipy sticker or click + Add Sticker!"
              : "No matching stickers found."}
          </div>
        ) : (
          filtered.map((item) => {
            const isSaved = customStickers.some((c) => c.url === item.url);
            return (
              <div key={item.id} className="relative group">
                <button
                  type="button"
                  onClick={() => onSelectSticker(item)}
                  title={item.title}
                  className="w-full p-2 rounded-xl bg-[#0d261e]/80 hover:bg-emerald-500/20 border border-emerald-500/15 hover:border-emerald-400/45 flex flex-col items-center gap-1 transition cursor-pointer"
                >
                  <img
                    src={item.url}
                    alt={item.title}
                    loading="lazy"
                    className="w-16 h-16 object-contain"
                  />
                  <span className="text-[10px] font-bold text-emerald-200/80 truncate w-full text-center">
                    {item.title}
                  </span>
                </button>

                {item.pack === "Custom" ? (
                  <button
                    type="button"
                    onClick={() =>
                      saveCustomStickers(
                        customStickers.filter((c) => c.id !== item.id)
                      )
                    }
                    title="Delete Sticker"
                    className="opacity-0 group-hover:opacity-100 absolute top-1 right-1 p-1 rounded-md bg-red-500/85 text-white cursor-pointer transition"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => toggleSaveSticker(item)}
                    title={isSaved ? "Saved to Custom" : "Save to My Stickers"}
                    className={`opacity-0 group-hover:opacity-100 absolute top-1 right-1 p-1 rounded-md transition cursor-pointer ${
                      isSaved
                        ? "bg-amber-500 text-zinc-950 opacity-100"
                        : "bg-black/70 text-emerald-200 hover:text-amber-300"
                    }`}
                  >
                    <Star className="w-3 h-3 fill-current" />
                  </button>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
