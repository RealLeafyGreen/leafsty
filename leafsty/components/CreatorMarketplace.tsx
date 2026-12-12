"use client";

import React, { useEffect, useState } from "react";
import {
  Store,
  Plus,
  Check,
  X,
  Sparkles,
  ShoppingBag,
} from "lucide-react";
import { isLeafstyAdmin } from "@/lib/admins";

const CUSTOM_STICKERS_KEY = "leafsty_custom_stickers_v1";

export default function CreatorMarketplace({
  currentUserId,
}: {
  currentUserId: string;
}) {
  const [view, setView] = useState<"shop" | "sell">("shop");
  const [items, setItems] = useState<any[]>([]);
  const [myLeafs, setMyLeafs] = useState<number>(100);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [title, setTitle] = useState("");
  const [url, setUrl] = useState("");
  const [price, setPrice] = useState("50");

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
      if (Array.isArray(mktRes?.items)) setItems(mktRes.items);
    } catch {}
  };

  useEffect(() => {
    loadMarket();
  }, [currentUserId]);

  const handleSubmitItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy || !title.trim() || !url.trim()) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/leafs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "submit-item",
          userId: currentUserId,
          title: title.trim(),
          url: url.trim(),
          price: Number(price || 25),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || "Could not submit sticker");
      if (Array.isArray(data?.items)) setItems(data.items);
      setTitle("");
      setUrl("");
      setNotice("Submitted for mod approval! You earn 80% Leafs per sale.");
      setView("shop");
    } catch (err: any) {
      setError(err?.message || "Submission failed");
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
          approve ? "Sticker approved & live in Shop!" : "Submission rejected."
        );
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

      try {
        const existing = JSON.parse(
          localStorage.getItem(CUSTOM_STICKERS_KEY) || "[]"
        );
        const next = [
          {
            id: item.id,
            title: item.title,
            url: item.url,
            pack: "Custom",
          },
          ...(Array.isArray(existing)
            ? existing.filter((x: any) => x.id !== item.id)
            : []),
        ];
        localStorage.setItem(CUSTOM_STICKERS_KEY, JSON.stringify(next));
      } catch {}

      window.dispatchEvent(new Event("leafsty:leafs-updated"));
      setNotice(`Bought "${item.title}"! Added to your Sticker Picker.`);
    } catch (err: any) {
      setError(err?.message || "Purchase failed");
    } finally {
      setBusy(false);
    }
  };
  const approvedItems = items.filter((i) => i.status === "approved");
  const pendingItems = items.filter((i) => i.status === "pending");

  return (
    <div className="space-y-4 text-emerald-50">
      <div className="flex flex-wrap items-center justify-between gap-2 p-3.5 rounded-2xl bg-[#0d261e] border border-emerald-500/25">
        <div className="flex items-center gap-2">
          <img
            src="/logoEyes.png"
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
          <button
            type="button"
            onClick={() => setView("shop")}
            className={`px-3 py-1.5 rounded-xl text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer ${
              view === "shop"
                ? "bg-emerald-600 text-white"
                : "bg-[#061410] text-emerald-200"
            }`}
          >
            <Store className="w-3.5 h-3.5" />
            <span>Sticker Shop</span>
          </button>
          <button
            type="button"
            onClick={() => setView("sell")}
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
          {isAdmin && pendingItems.length > 0 && (
            <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-400/35 space-y-2.5">
              <div className="text-xs font-extrabold uppercase tracking-wider text-amber-300">
                Mod Approval Queue ({pendingItems.length} Pending)
              </div>
              <div className="space-y-2">
                {pendingItems.map((it) => (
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
                          {it.title} · {it.price} Leafs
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
                        onClick={() => handleReviewItem(it.id, true)}
                        title="Approve Sticker"
                        className="p-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer"
                      >
                        <Check className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleReviewItem(it.id, false)}
                        title="Reject Sticker"
                        className="p-1.5 rounded-lg bg-red-600 hover:bg-red-500 text-white cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {approvedItems.length === 0 ? (
            <div className="p-8 rounded-2xl bg-[#0d261e] border border-emerald-500/20 text-center text-xs text-emerald-300/70">
              No approved stickers in the shop yet. Click{" "}
              <strong className="text-emerald-200">Create &amp; Sell</strong>{" "}
              above to submit the first one!
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {approvedItems.map((it) => (
                <div
                  key={it.id}
                  className="p-3 rounded-2xl bg-[#0d261e] border border-emerald-500/20 flex flex-col items-center text-center gap-2"
                >
                  <img
                    src={it.url}
                    alt={it.title}
                    className="w-16 h-16 object-contain"
                  />
                  <div className="w-full min-w-0">
                    <div className="text-xs font-extrabold text-white truncate">
                      {it.title}
                    </div>
                    <div className="text-[10px] text-emerald-300/65 truncate">
                      by @{it.creatorId} · {it.sales || 0} sold
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleBuyItem(it)}
                    className="w-full py-1.5 px-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-[11px] font-extrabold inline-flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <ShoppingBag className="w-3 h-3" />
                    <span>{it.price} Leafs</span>
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {view === "sell" && (
        <form
          onSubmit={handleSubmitItem}
          className="p-4 rounded-2xl bg-[#0d261e] border border-emerald-500/20 space-y-3"
        >
          <div className="text-sm font-extrabold text-white">
            Create &amp; Sell a Custom Sticker
          </div>
          <p className="text-xs text-emerald-300/75">
            Set your own price in Leafs. Once a Leafsty mod approves it, you
            earn <strong className="text-emerald-200">80% commission</strong>{" "}
            every time someone buys it!
          </p>

          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-emerald-300/75 mb-1">
              Sticker Name
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Hyper Leafy"
              className="w-full px-3 py-2 rounded-xl bg-[#061410] border border-emerald-500/25 text-xs text-white focus:outline-none focus:border-emerald-400"
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-emerald-300/75 mb-1">
              Sticker Image URL (PNG / GIF / WebP)
            </label>
            <input
              type="url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://..."
              className="w-full px-3 py-2 rounded-xl bg-[#061410] border border-emerald-500/25 text-xs text-white focus:outline-none focus:border-emerald-400"
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-emerald-300/75 mb-1">
              Price in Leafs (You earn{" "}
              {Math.max(1, Math.floor(Number(price || 0) * 0.8))} Leafs per sale)
            </label>
            <input
              type="number"
              min={5}
              max={10000}
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-[#061410] border border-emerald-500/25 text-xs text-white focus:outline-none focus:border-emerald-400"
            />
          </div>

          <button
            type="submit"
            disabled={busy || !title.trim() || !url.trim()}
            className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-extrabold cursor-pointer"
          >
            {busy ? "Submitting..." : "Submit for Mod Approval"}
          </button>
        </form>
      )}
    </div>
  );
}
