"use client";

import React, { useEffect, useState } from "react";
import { useChatContext } from "stream-chat-react";
import {
  Store,
  Plus,
  Check,
  X,
  Sparkles,
  ShoppingBag,
  Upload,
  Trash2,
  Clock,
  Crown,
  Pencil,
} from "lucide-react";
import { isLeafstyAdmin } from "@/lib/admins";
import {
  LeafstyAvatarWithStatus,
  LeafstyStatusPicker,
  PRESENCE_META,
  getStoredPresence,
  setStoredPresence,
  resolveUserPresence,
} from "./LeafstyStatusBadge";
import { getInitialLeafs } from "@/utils/leafs";
import { uploadFileToVercelBlob } from "@/lib/blobUpload";

const CUSTOM_STICKERS_KEY = "leafsty_custom_stickers_v1";

type MarketCategory = "sticker_pack" | "avatar_deco" | "banner";

interface DraftStickerSlot {
  title: string;
  url: string;
}

const createInitialSlots = (): DraftStickerSlot[] => [
  { title: "", url: "" },
  { title: "", url: "" },
  { title: "", url: "" },
  { title: "", url: "" },
];

function formatTimeLeft(expiresAt?: number | null): string | null {
  if (!expiresAt) return null;
  const diff = Number(expiresAt) - Date.now();
  if (diff <= 0) return "Ended";
  const hrs = Math.floor(diff / (1000 * 60 * 60));
  const mins = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
  if (hrs >= 24) {
    const days = Math.floor(hrs / 24);
    return `${days}d ${hrs % 24}h left`;
  }
  return `${hrs}h ${mins}m left`;
}

export default function CreatorMarketplace({
  currentUserId,
}: {
  currentUserId: string;
}) {
  const { client } = useChatContext() as any;
  const [view, setView] = useState<"shop" | "sell">("shop");
  const [filterCat, setFilterCat] = useState<"all" | "owned" | MarketCategory>(
    "all"
  );
  const [items, setItems] = useState<any[]>([]);
  const [myLeafs, setMyLeafs] = useState<number>(() =>
    getInitialLeafs(client?.user)
  );
  const [visibility, setVisibility] = useState<"public" | "private">("private");
  const [ownedIds, setOwnedIds] = useState<string[]>([]);
  const [equippedDeco, setEquippedDeco] = useState<string>("");
  const [equippedBanner, setEquippedBanner] = useState<string>("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [category, setCategory] = useState<MarketCategory>("sticker_pack");
  const [title, setTitle] = useState("");
  const [price, setPrice] = useState("50");
  const [limitedHours, setLimitedHours] = useState<number>(0);
  const [slots, setSlots] = useState<DraftStickerSlot[]>(createInitialSlots);

  const isAdmin = isLeafstyAdmin(currentUserId);

  const loadMarket = async () => {
    if (!currentUserId) return;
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
      if (typeof balRes?.leafs === "number") setMyLeafs(balRes.leafs);
      if (Array.isArray(balRes?.ownedMarketIds)) {
        setOwnedIds(balRes.ownedMarketIds);
      }
      const serverDeco =
        typeof balRes?.equippedAvatarDeco === "string"
          ? balRes.equippedAvatarDeco
          : localStorage.getItem("leafsty_equipped_avatar_deco") || "";
      setEquippedDeco(serverDeco);
      localStorage.setItem("leafsty_equipped_avatar_deco", serverDeco);
      if (typeof balRes?.banner === "string") {
        setEquippedBanner(balRes.banner);
      }
      if (Array.isArray(mktRes?.items)) setItems(mktRes.items);
    } catch {}
  };

  useEffect(() => {
    loadMarket();
  }, [currentUserId]);

  const updateSlot = (idx: number, patch: Partial<DraftStickerSlot>) => {
    setSlots((prev) =>
      prev.map((s, i) => (i === idx ? { ...s, ...patch } : s))
    );
  };

  const addSlot = () => {
    if (slots.length >= 30) return;
    setSlots((prev) => [...prev, { title: "", url: "" }]);
  };

  const removeSlot = (idx: number) => {
    if (slots.length <= 1) {
      updateSlot(0, { title: "", url: "" });
      return;
    }
    setSlots((prev) => prev.filter((_, i) => i !== idx));
  };

  const startEditingItem = (item: any) => {
    setEditingItemId(item.id);
    setCategory(
      ["sticker_pack", "avatar_deco", "banner"].includes(item.category)
        ? item.category
        : "sticker_pack"
    );
    setTitle(String(item.title || ""));
    setPrice(String(item.price || 50));
    setLimitedHours(0);
    const existingStickers =
      Array.isArray(item.stickers) && item.stickers.length > 0
        ? item.stickers.map((s: any) => ({
            title: String(s.title || ""),
            url: String(s.url || ""),
          }))
        : [{ title: String(item.title || ""), url: String(item.url || "") }];
    setSlots(existingStickers);
    setError(null);
    setNotice(null);
    setView("sell");
  };

  const cancelEditing = () => {
    setEditingItemId(null);
    setTitle("");
    setPrice("50");
    setLimitedHours(0);
    setSlots(createInitialSlots());
  };
  const readFileAsDataUrl = (file: File): Promise<string> =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ""));
      reader.onerror = () => reject(new Error("Failed to read file"));
      reader.readAsDataURL(file);
    });

    const handleSlotFileUpload = async (idx: number, file?: File) => {
        if (!file || !file.type.startsWith("image/")) return;
        setBusy(true);
        setError(null);
        try {
          const cdnUrl = await uploadFileToVercelBlob(file);
          updateSlot(idx, {
            url: cdnUrl,
            title:
              slots[idx]?.title ||
              file.name.replace(/\.[^.]+$/, "").slice(0, 24) ||
              `Item #${idx + 1}`,
          });
        } catch (err: any) {
          setError(err?.message || "Could not upload image");
        } finally {
          setBusy(false);
        }
      };
    
      const handleBulkFileUpload = async (fileList: FileList | null) => {
        if (!fileList || fileList.length === 0) return;
        setBusy(true);
        setError(null);
        try {
          const files = Array.from(fileList)
            .filter((f) => f.type.startsWith("image/"))
            .slice(0, 30);
    
          const newEntries: DraftStickerSlot[] = [];
          for (const file of files) {
            const cdnUrl = await uploadFileToVercelBlob(file);
            newEntries.push({
              title: file.name.replace(/\.[^.]+$/, "").slice(0, 24) || "Sticker",
              url: cdnUrl,
            });
          }
    
          if (newEntries.length === 0) return;
          setSlots((prev) => {
            const nonEmpty = prev.filter((s) => s.url.trim() || s.title.trim());
            return [...nonEmpty, ...newEntries].slice(0, 30);
          });
        } catch (err: any) {
          setError(err?.message || "Bulk upload failed");
        } finally {
          setBusy(false);
        }
      };    

  const handleSubmitItem = async (e: React.FormEvent) => {
    e.preventDefault();
    const validStickers = slots
      .map((s, i) => ({
        title: s.title.trim() || `${title.trim() || "Item"} #${i + 1}`,
        url: s.url.trim(),
      }))
      .filter((s) => Boolean(s.url));

    if (busy || !title.trim() || validStickers.length === 0) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const isEditing = Boolean(editingItemId);
      const res = await fetch("/api/leafs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: isEditing ? "edit-item" : "submit-item",
          itemId: editingItemId || undefined,
          userId: currentUserId,
          category,
          title: title.trim(),
          url: validStickers[0].url,
          stickers: validStickers,
          price: Number(price || 50),
          limitedHours,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || "Could not save item");
      if (Array.isArray(data?.items)) setItems(data.items);
      setEditingItemId(null);
      setTitle("");
      setLimitedHours(0);
      setSlots(createInitialSlots());
      setNotice(
        isEditing
          ? "Shop listing updated!"
          : "Submitted for mod approval! You earn 80% Leafs per sale."
      );
      setView("shop");
    } catch (err: any) {
      setError(err?.message || "Save failed");
    } finally {
      setBusy(false);
    }
  };

  const handleReviewItem = async (itemId: string, approve: boolean) => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/leafs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: approve ? "approve-item" : "reject-item",
          userId: currentUserId,
          itemId,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && Array.isArray(data?.items)) {
        setItems(data.items);
        setNotice(
          approve ? "Item approved & live in Shop!" : "Submission rejected."
        );
      }
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteItem = async (item: any) => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/leafs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "delete-item",
          userId: currentUserId,
          itemId: item.id,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || "Delete failed");
      if (Array.isArray(data?.items)) setItems(data.items);
      setNotice(`Removed "${item.title}" from the shop.`);
    } catch (err: any) {
      setError(err?.message || "Delete failed");
    } finally {
      setBusy(false);
    }
  };

  const handleEquipDeco = async (
    decoType: "avatar_deco" | "banner",
    url: string
  ) => {
    setBusy(true);
    try {
      const res = await fetch("/api/leafs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "equip-deco",
          userId: currentUserId,
          decoType,
          url,
        }),
      });
      if (res.ok) {
        if (decoType === "avatar_deco") {
          setEquippedDeco(url);
          localStorage.setItem("leafsty_equipped_avatar_deco", url);
          if (client?.user) (client.user as any).equippedAvatarDeco = url;
        } else {
          setEquippedBanner(url);
          if (client?.user) (client.user as any).banner = url || "#064e3b";
        }
        window.dispatchEvent(new Event("leafsty:profile-updated"));
        setNotice(url ? "Cosmetic equipped!" : "Cosmetic unequipped.");
      }
    } finally {
      setBusy(false);
    }
  };

  const handleBuyItem = async (item: any) => {
    if (busy) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/leafs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "buy-item",
          userId: currentUserId,
          itemId: item.id,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || "Purchase failed");
      if (typeof data?.leafs === "number") setMyLeafs(data.leafs);
      if (Array.isArray(data?.items)) setItems(data.items);
      setOwnedIds((prev) => (prev.includes(item.id) ? prev : [...prev, item.id]));

      if ((item.category || "sticker_pack") === "sticker_pack") {
        const packStickers =
          Array.isArray(item.stickers) && item.stickers.length > 0
            ? item.stickers
            : [{ title: item.title, url: item.url }];

        try {
          const existing = JSON.parse(
            localStorage.getItem(CUSTOM_STICKERS_KEY) || "[]"
          );
          const unlocked = packStickers.map((st: any, idx: number) => ({
            id: `${item.id}-${idx}`,
            title: st.title || item.title,
            url: st.url,
            pack: "Custom",
          }));
          const unlockedIds = new Set(unlocked.map((u: any) => u.id));
          const next = [
            ...unlocked,
            ...(Array.isArray(existing)
              ? existing.filter((x: any) => !unlockedIds.has(x.id))
              : []),
          ];
          localStorage.setItem(CUSTOM_STICKERS_KEY, JSON.stringify(next));
        } catch {}
        setNotice(
          `Bought "${item.title}" (${packStickers.length} stickers unlocked)!`
        );
      } else if (item.category === "avatar_deco") {
        setEquippedDeco(item.url);
        localStorage.setItem("leafsty_equipped_avatar_deco", item.url);
        if (client?.user) (client.user as any).equippedAvatarDeco = item.url;
        window.dispatchEvent(new Event("leafsty:profile-updated"));
        setNotice(`Bought & equipped Avatar Frame "${item.title}"!`);
      } else {
        setEquippedBanner(item.url);
        if (client?.user) (client.user as any).banner = item.url;
        window.dispatchEvent(new Event("leafsty:profile-updated"));
        setNotice(`Bought & equipped Profile Banner "${item.title}"!`);
      }

      window.dispatchEvent(new Event("leafsty:leafs-updated"));
    } catch (err: any) {
      setError(err?.message || "Purchase failed");
    } finally {
      setBusy(false);
    }
  };
  const now = Date.now();
  const isOwnedOrCreator = (it: any) =>
    ownedIds.includes(it.id) ||
    String(it.creatorId || "").toLowerCase() === currentUserId.toLowerCase();

  const approvedItems = items.filter((i) => {
    if (i.status !== "approved") return false;
    const owned = isOwnedOrCreator(i);
    if (!owned && i.expiresAt && now > Number(i.expiresAt)) return false;
    const cat = i.category || "sticker_pack";
    if (filterCat === "owned") return owned;
    if (filterCat !== "all" && cat !== filterCat) return false;
    return true;
  });
  const pendingItems = items.filter((i) => i.status === "pending");

  return (
    <div className="space-y-4 text-emerald-50">
      <div className="flex flex-wrap items-center justify-between gap-2 p-3.5 rounded-2xl bg-[#0d261e] border border-emerald-500/25">
        <div className="flex items-center gap-2">
          <img
            src="/leafstyToken.png"
            alt="Leafs"
            className="w-6 h-6 object-contain"
          />
          <div>
            <div className="text-xs font-extrabold text-white">
              Wallet: {myLeafs.toLocaleString()} Leafs
            </div>
            <div className="text-[11px] text-emerald-300/70">
              Creators earn 80% Leafs commission per sale
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          {equippedDeco && (
            <button
              type="button"
              disabled={busy}
              onClick={() => handleEquipDeco("avatar_deco", "")}
              className="px-2.5 py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/30 text-amber-200 text-[11px] font-bold cursor-pointer"
            >
              Unequip Frame
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              cancelEditing();
              setView("shop");
            }}
            className={`px-3 py-1.5 rounded-xl text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer ${
              view === "shop"
                ? "bg-emerald-600 text-white"
                : "bg-[#061410] text-emerald-200"
            }`}
          >
            <Store className="w-3.5 h-3.5" />
            <span>Shop</span>
          </button>
          <button
            type="button"
            onClick={() => {
              cancelEditing();
              setView("sell");
            }}
            className={`px-3 py-1.5 rounded-xl text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer ${
              view === "sell"
                ? "bg-emerald-600 text-white"
                : "bg-[#061410] text-emerald-200"
            }`}
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Create &amp; Sell</span>
          </button>
        </div>
      </div>

      {notice && (
        <div className="px-3.5 py-2 rounded-xl bg-emerald-500/20 border border-emerald-400/40 text-xs font-bold text-emerald-200 flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {error && (
        <div className="px-3.5 py-2 rounded-xl bg-red-500/15 border border-red-500/30 text-xs text-red-300">
          {error}
        </div>
      )}

      {view === "shop" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: "all", label: "All Items" },
                { id: "owned", label: "My Cosmetics" },
                { id: "sticker_pack", label: "Sticker Packs" },
                { id: "avatar_deco", label: "Avatar Frames" },
                { id: "banner", label: "Profile Banners" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilterCat(tab.id)}
                className={`px-3 py-1 rounded-full text-[11px] font-extrabold cursor-pointer ${
                  filterCat === tab.id
                    ? "bg-emerald-600 text-white"
                    : "bg-[#0d261e] border border-emerald-500/20 text-emerald-200/80 hover:text-white"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
          {isAdmin && pendingItems.length > 0 && (
            <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-400/35 space-y-2.5">
              <div className="text-xs font-extrabold uppercase tracking-wider text-amber-300">
                Mod Approval Queue ({pendingItems.length} Pending)
              </div>
              <div className="space-y-2">
                {pendingItems.map((it) => {
                  const count = Array.isArray(it.stickers) ? it.stickers.length : 1;
                  return (
                    <div
                      key={it.id}
                      className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[#081914] border border-amber-400/20"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <img
                          src={it.url}
                          alt={it.title}
                          className="w-10 h-10 object-contain rounded-lg bg-black/30 p-1 shrink-0"
                        />
                        <div className="min-w-0">
                          <div className="text-xs font-extrabold text-white truncate">
                            {it.title} · {it.price} Leafs ({count}{" "}
                            {it.category === "avatar_deco"
                              ? "frame"
                              : it.category === "banner"
                              ? "banner"
                              : count === 1
                              ? "sticker"
                              : "stickers"}
                            )
                          </div>
                          <div className="text-[10px] text-emerald-300/70">
                            by @{it.creatorId}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => startEditingItem(it)}
                          title="Edit"
                          className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-emerald-200 cursor-pointer"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleReviewItem(it.id, true)}
                          title="Approve"
                          className="p-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer"
                        >
                          <Check className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleReviewItem(it.id, false)}
                          title="Reject"
                          className="p-1.5 rounded-lg bg-red-600 hover:bg-red-500 text-white cursor-pointer"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
          {approvedItems.length === 0 ? (
            <div className="p-8 rounded-2xl bg-[#0d261e] border border-emerald-500/20 text-center text-xs text-emerald-300/70">
              {filterCat === "owned"
                ? "You don't own any cosmetics yet. Buy or create a Frame, Banner, or Sticker Pack!"
                : "No items in this category yet. Click Create & Sell above to submit one!"}
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {approvedItems.map((it) => {
                const packList =
                  Array.isArray(it.stickers) && it.stickers.length > 0
                    ? it.stickers
                    : [{ title: it.title, url: it.url }];
                const timeLeft = formatTimeLeft(it.expiresAt);
                const cat = it.category || "sticker_pack";
                const owned = isOwnedOrCreator(it);
                const canManage =
                  isAdmin ||
                  String(it.creatorId || "").toLowerCase() ===
                    currentUserId.toLowerCase();

                return (
                  <div
                    key={it.id}
                    className="relative p-3 rounded-2xl bg-[#0d261e] border border-emerald-500/20 flex flex-col items-center text-center gap-2"
                  >
                    {timeLeft && (
                      <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-amber-500/20 border border-amber-400/40 text-[9px] font-black text-amber-200 inline-flex items-center gap-1 z-10">
                        <Clock className="w-2.5 h-2.5" />
                        <span>{timeLeft}</span>
                      </span>
                    )}

                    {canManage && (
                      <div className="absolute top-2 right-2 flex items-center gap-1 z-10">
                        <button
                          type="button"
                          onClick={() => startEditingItem(it)}
                          title="Edit Listing"
                          className="p-1.5 rounded-lg bg-black/70 hover:bg-emerald-600 text-emerald-200 hover:text-white transition cursor-pointer"
                        >
                          <Pencil className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteItem(it)}
                          title="Delete Listing"
                          className="p-1.5 rounded-lg bg-black/70 hover:bg-red-600 text-red-300 hover:text-white transition cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    )}

                    {cat === "avatar_deco" ? (
                      <div className="mt-3">
                        <LeafstyAvatarWithStatus
                          name={currentUserId}
                          image={(client?.user as any)?.image}
                          frameUrl={it.url}
                          sizeClass="w-14 h-14"
                          textClass="text-sm"
                        />
                      </div>
                    ) : cat === "banner" ? (
                      <img
                        src={it.url}
                        alt={it.title}
                        className="w-full h-16 mt-3 rounded-xl object-cover border border-emerald-500/20"
                      />
                    ) : packList.length > 1 ? (
                      <div className="grid grid-cols-2 gap-1 w-16 h-16 mt-3 p-1 rounded-xl bg-black/25">
                        {packList.slice(0, 4).map((st: any, si: number) => (
                          <img
                            key={si}
                            src={st.url}
                            alt={st.title}
                            className="w-full h-full object-contain"
                          />
                        ))}
                      </div>
                    ) : (
                      <img
                        src={it.url}
                        alt={it.title}
                        className="w-16 h-16 mt-3 object-contain"
                      />
                    )}

                    <div className="w-full min-w-0">
                      <div className="text-xs font-extrabold text-white truncate">
                        {it.title}
                      </div>
                      <div className="text-[10px] text-emerald-300/65 truncate">
                        {cat === "sticker_pack"
                          ? `${packList.length} ${
                              packList.length === 1 ? "sticker" : "stickers"
                            }`
                          : cat === "avatar_deco"
                          ? "Avatar Frame"
                          : "Profile Banner"}{" "}
                        · @{it.creatorId}
                      </div>
                    </div>

                    {owned ? (
                      cat === "avatar_deco" ? (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            handleEquipDeco(
                              "avatar_deco",
                              equippedDeco === it.url ? "" : it.url
                            )
                          }
                          className={`w-full py-1.5 px-2.5 rounded-xl text-[11px] font-extrabold cursor-pointer ${
                            equippedDeco === it.url
                              ? "bg-amber-500/20 border border-amber-400/40 text-amber-200"
                              : "bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/35 text-emerald-100"
                          }`}
                        >
                          {equippedDeco === it.url
                            ? "Equipped (Unequip)"
                            : "Equip Frame"}
                        </button>
                      ) : cat === "banner" ? (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            handleEquipDeco(
                              "banner",
                              equippedBanner === it.url ? "" : it.url
                            )
                          }
                          className={`w-full py-1.5 px-2.5 rounded-xl text-[11px] font-extrabold cursor-pointer ${
                            equippedBanner === it.url
                              ? "bg-amber-500/20 border border-amber-400/40 text-amber-200"
                              : "bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/35 text-emerald-100"
                          }`}
                        >
                          {equippedBanner === it.url
                            ? "Equipped (Reset)"
                            : "Equip Banner"}
                        </button>
                      ) : (
                        <span className="w-full py-1.5 px-2.5 rounded-xl bg-emerald-500/15 border border-emerald-500/25 text-emerald-300 text-[11px] font-extrabold">
                          Owned ✓
                        </span>
                      )
                    ) : (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleBuyItem(it)}
                        className="w-full py-1.5 px-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-[11px] font-extrabold inline-flex items-center justify-center gap-1 cursor-pointer"
                      >
                        <ShoppingBag className="w-3 h-3" />
                        <span>{it.price} Leafs</span>
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}      {view === "sell" && (
        <form
          onSubmit={handleSubmitItem}
          className="p-4 rounded-2xl bg-[#0d261e] border border-emerald-500/20 space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-sm font-extrabold text-white flex items-center gap-1.5">
              <Crown className="w-4 h-4 text-amber-400" />
              <span>
                {editingItemId
                  ? "Edit Shop Listing"
                  : "Create & Sell Cosmetic"}
              </span>
            </div>
            <div className="flex items-center gap-1">
              {editingItemId && (
                <button
                  type="button"
                  onClick={() => {
                    cancelEditing();
                    setView("shop");
                  }}
                  className="px-2.5 py-1 rounded-lg bg-red-500/20 hover:bg-red-500/30 text-red-200 text-[10px] font-extrabold cursor-pointer mr-1"
                >
                  Cancel Edit
                </button>
              )}
              {(
                [
                  { id: "sticker_pack", label: "Sticker Pack" },
                  { id: "avatar_deco", label: "Avatar Frame" },
                  { id: "banner", label: "Profile Banner" },
                ] as const
              ).map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    setCategory(c.id);
                    if (c.id !== "sticker_pack") {
                      setSlots((prev) => [prev[0] || { title: "", url: "" }]);
                    } else if (slots.length < 4) {
                      setSlots(createInitialSlots());
                    }
                  }}
                  className={`px-2.5 py-1 rounded-lg text-[10px] font-extrabold cursor-pointer ${
                    category === c.id
                      ? "bg-emerald-600 text-white"
                      : "bg-[#061410] text-emerald-200/75"
                  }`}
                >
                  {c.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div className="sm:col-span-2">
              <label className="block text-[10px] font-bold uppercase text-emerald-300/75 mb-1">
                Item / Pack Name
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Emerald Aura Pack"
                className="w-full px-3 py-2 rounded-xl bg-[#061410] border border-emerald-500/25 text-xs text-white focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-[10px] font-bold uppercase text-emerald-300/75 mb-1">
                Limited-Time Drop
              </label>
              <select
                value={limitedHours}
                onChange={(e) => setLimitedHours(Number(e.target.value))}
                className="w-full px-2.5 py-2 rounded-xl bg-[#061410] border border-emerald-500/25 text-xs text-white focus:outline-none"
              >
                <option value={0}>
                  {editingItemId ? "Keep Current Timer" : "Permanent"}
                </option>
                <option value={24}>24 Hours</option>
                <option value={72}>3 Days (72h)</option>
                <option value={168}>7 Days</option>
              </select>
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase text-emerald-300/75">
                {category === "sticker_pack"
                  ? `Stickers (${slots.filter((s) => s.url.trim()).length}/${slots.length})`
                  : "Cosmetic Image (PNG / GIF / WebP)"}
              </span>
              {category === "sticker_pack" && (
                <div className="flex items-center gap-1.5">
                  <label className="px-2.5 py-1 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/30 text-[10px] font-extrabold text-emerald-200 cursor-pointer inline-flex items-center gap-1">
                    <Upload className="w-3 h-3" />
                    <span>Bulk Upload</span>
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      onChange={(e) => {
                        handleBulkFileUpload(e.target.files);
                        e.target.value = "";
                      }}
                      className="hidden"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={addSlot}
                    className="px-2.5 py-1 rounded-lg bg-[#061410] hover:bg-emerald-500/20 border border-emerald-500/25 text-[10px] font-extrabold text-emerald-200 cursor-pointer"
                  >
                    + Add Slot
                  </button>
                </div>
              )}
            </div>

            <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
              {slots.map((slot, idx) => (
                <div
                  key={idx}
                  className="flex items-center gap-2 p-2 rounded-xl bg-[#061410] border border-emerald-500/20"
                >
                  {slot.url ? (
                    <img
                      src={slot.url}
                      alt=""
                      className="w-9 h-9 rounded-lg object-contain bg-black/30 shrink-0"
                    />
                  ) : (
                    <div className="w-9 h-9 rounded-lg bg-[#0d261e] flex items-center justify-center text-[10px] font-bold text-emerald-400/60 shrink-0">
                      #{idx + 1}
                    </div>
                  )}
                  <input
                    type="text"
                    value={slot.title}
                    onChange={(e) => updateSlot(idx, { title: e.target.value })}
                    placeholder={`Name #${idx + 1}`}
                    className="w-28 px-2.5 py-1.5 rounded-lg bg-[#0d261e] border border-emerald-500/20 text-xs text-white focus:outline-none"
                  />
                  <input
                    type="text"
                    value={slot.url}
                    onChange={(e) => updateSlot(idx, { url: e.target.value })}
                    placeholder="Image URL or upload →"
                    className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg bg-[#0d261e] border border-emerald-500/20 text-xs text-white focus:outline-none"
                  />
                  <label
                    title="Upload Image File"
                    className="p-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-200 cursor-pointer shrink-0"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => {
                        handleSlotFileUpload(idx, e.target.files?.[0]);
                        e.target.value = "";
                      }}
                      className="hidden"
                    />
                  </label>
                  {category === "sticker_pack" && slots.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeSlot(idx)}
                      className="p-1.5 rounded-lg text-red-400/75 hover:text-red-300 cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-[10px] font-bold uppercase text-emerald-300/75 mb-1">
              Price in Leafs (You earn{" "}
              {Math.max(1, Math.floor(Number(price || 0) * 0.8))} Leafs per sale)
            </label>
            <input
              type="number"
              min={5}
              max={50000}
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-[#061410] border border-emerald-500/25 text-xs text-white focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={
              busy || !title.trim() || slots.every((s) => !s.url.trim())
            }
            className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-extrabold cursor-pointer"
          >
            {busy
              ? "Saving..."
              : editingItemId
              ? "Save Listing Changes"
              : "Submit for Mod Approval"}
          </button>
        </form>
      )}
    </div>
  );
}
