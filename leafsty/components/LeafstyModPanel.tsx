"use client";

import React, { useEffect, useState } from "react";
import { useChatContext } from "stream-chat-react";
import {
  ShieldAlert,
  Users,
  Flag,
  Store,
  Megaphone,
  Search,
  Ban,
  UserCheck,
  Trash2,
  Check,
  X,
  Send,
  Loader2,
  Coins,
  KeyRound,
} from "lucide-react";
import { isLeafstyAdmin } from "@/lib/admins";
import { LeafstyAvatarWithStatus, resolveUserPresence } from "./LeafstyStatusBadge";
import StickerMedia from "./StickerMedia";
import { leafstyConfirm } from "./LeafstyDialog";

interface LeafstyModPanelProps {
  isOpen: boolean;
  onClose: () => void;
  currentUserId: string;
  activeChannel?: any;
}

export default function LeafstyModPanel({
  isOpen,
  onClose,
  currentUserId,
  activeChannel,
}: LeafstyModPanelProps) {
  const { client } = useChatContext() as any;
  const [tab, setTab] = useState<"users" | "reports" | "shop" | "announce">(
    "users"
  );
  const [usersList, setUsersList] = useState<any[]>([]);
  const [reports, setReports] = useState<any[]>([]);
  const [pendingShop, setPendingShop] = useState<any[]>([]);
  const [userSearch, setUserSearch] = useState("");
  const [banReason, setBanReason] = useState("Violation of Leafsty rules");
  const [leafGrantAmt, setLeafGrantAmt] = useState("500");
  const [resetTargetId, setResetTargetId] = useState<string | null>(null);
  const [resetNewPw, setResetNewPw] = useState("");
  const [announcementText, setAnnouncementText] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const canAccess = isLeafstyAdmin(currentUserId, client?.user);

  const loadModData = async () => {
    if (!isOpen || !canAccess) return;
    setBusy(true);
    try {
      const [usersRes, modRes, mktRes] = await Promise.all([
        fetch("/api/users")
          .then((r) => r.json())
          .catch(() => ({ users: [] })),
        fetch("/api/moderation", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "list-reports",
            userId: currentUserId,
          }),
        })
          .then((r) => r.json())
          .catch(() => ({ reports: [] })),
        fetch("/api/leafs", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "list-market",
            userId: currentUserId,
          }),
        })
          .then((r) => r.json())
          .catch(() => ({ items: [] })),
      ]);

      if (Array.isArray(usersRes?.users)) {
        setUsersList(
          usersRes.users.filter(
            (u: any) => u?.id && !String(u.id).startsWith("system-")
          )
        );
      }
      if (Array.isArray(modRes?.reports)) {
        setReports(modRes.reports);
      }
      if (Array.isArray(mktRes?.items)) {
        setPendingShop(
          mktRes.items.filter((it: any) => it.status === "pending")
        );
      }
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    loadModData();
  }, [isOpen, currentUserId]);

  if (!isOpen || !canAccess) return null;

  const handleUserAction = async (
    action: "ban" | "unban" | "delete-user" | "grant-leafs",
    targetId: string
  ) => {
    const cleanId = String(targetId).toLowerCase();
    if (!cleanId || cleanId === currentUserId.toLowerCase()) return;

    if (action === "delete-user") {
      const ok = await leafstyConfirm({
        title: "Permanently Delete User",
        danger: true,
        message: `Delete @${cleanId} and all their account data permanently?`,
      });
      if (!ok) return;
    }

    setBusy(true);
    setNotice(null);
    try {
      if (action === "grant-leafs") {
        const amt = Math.max(1, Math.floor(Number(leafGrantAmt || 100)));
        const res = await fetch("/api/leafs", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "reward",
            userId: cleanId,
            amount: amt,
          }),
        });
        if (res.ok) {
          setNotice(`Granted ${amt} Leafs to @${cleanId}.`);
          await loadModData();
        }
        return;
      }

      const res = await fetch("/api/moderation", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          userId: currentUserId,
          targetUserId: cleanId,
          reason: banReason.trim() || "Violation of Leafsty rules",
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setNotice(
          action === "ban"
            ? `Banned @${cleanId}.`
            : action === "unban"
            ? `Unbanned @${cleanId}.`
            : `Deleted user @${cleanId}.`
        );
        await loadModData();
        window.dispatchEvent(new Event("leafsty:channels-updated"));
      } else {
        setNotice(data?.error || "Moderation action failed.");
      }
    } finally {
      setBusy(false);
    }
  };

  const handleResetUserPassword = async (targetId: string) => {
    const cleanId = String(targetId).toLowerCase();
    const trimmedPw = resetNewPw.trim();
    if (!cleanId || trimmedPw.length < 4) {
      setNotice("Password must be at least 4 characters.");
      return;
    }

    setBusy(true);
    setNotice(null);
    try {
      const res = await fetch("/api/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: cleanId,
          newPassword: trimmedPw,
          adminUserId: currentUserId,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setNotice(`Password reset for @${cleanId}!`);
        setResetTargetId(null);
        setResetNewPw("");
      } else {
        setNotice(data?.error || "Password reset failed.");
      }
    } finally {
      setBusy(false);
    }
  };


  const handleShopReview = async (itemId: string, approve: boolean) => {
    setBusy(true);
    setNotice(null);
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
      if (res.ok) {
        setPendingShop((prev) => prev.filter((it) => it.id !== itemId));
        setNotice(
          approve ? "Shop item approved & live!" : "Shop submission rejected."
        );
        window.dispatchEvent(new Event("leafsty:stickers-updated"));
      }
    } finally {
      setBusy(false);
    }
  };

  const handleSendAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    const msg = announcementText.trim();
    if (!msg || !activeChannel || busy) return;
    setBusy(true);
    try {
      await fetch("/api/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          channelType: activeChannel.type || "messaging",
          channelId: activeChannel.id,
          userId: currentUserId,
          text: `📢 **MOD ANNOUNCEMENT:** ${msg}`,
        }),
      });
      setAnnouncementText("");
      setNotice("Announcement posted to active channel!");
    } finally {
      setBusy(false);
    }
  };
  const filteredUsers = usersList.filter((u) => {
    const q = userSearch.trim().toLowerCase();
    if (!q) return true;
    const id = String(u.id || "").toLowerCase();
    const name = String(u.displayName || u.name || "").toLowerCase();
    return id.includes(q) || name.includes(q);
  });

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4 select-none"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl max-h-[88vh] rounded-3xl bg-[#081914] border border-emerald-500/35 text-emerald-50 shadow-2xl flex flex-col overflow-hidden"
      >
        <div className="px-5 py-4 bg-[#061410] border-b border-emerald-500/20 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-rose-500/20 border border-rose-400/35 text-rose-300 flex items-center justify-center">
              <ShieldAlert className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-black text-white">
                Leafsty Mod &amp; Admin Panel
              </h2>
              <p className="text-[11px] text-emerald-300/70">
                Manage users, bans, reports, shop queue &amp; announcements
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-[#0d261e] hover:bg-emerald-500/20 text-emerald-200 flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-4 py-2.5 bg-[#061410]/70 border-b border-emerald-500/15 flex flex-wrap items-center gap-1.5">
          {[
            { id: "users", label: `Users (${usersList.length})`, icon: Users },
            { id: "reports", label: `Reports (${reports.length})`, icon: Flag },
            {
              id: "shop",
              label: `Shop Queue (${pendingShop.length})`,
              icon: Store,
            },
            { id: "announce", label: "Announce", icon: Megaphone },
          ].map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id as any)}
                className={`px-3 py-1.5 rounded-xl text-xs font-extrabold inline-flex items-center gap-1.5 transition cursor-pointer ${
                  tab === t.id
                    ? "bg-emerald-600 text-white"
                    : "bg-[#0d261e] text-emerald-200/80 hover:bg-emerald-500/15"
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        {notice && (
          <div className="mx-4 mt-3 px-3.5 py-2 rounded-xl bg-emerald-500/15 border border-emerald-400/35 text-xs font-bold text-emerald-200 flex items-center justify-between">
            <span>{notice}</span>
            <button
              type="button"
              onClick={() => setNotice(null)}
              className="text-emerald-300 hover:text-white cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {tab === "users" && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <div className="relative sm:col-span-1">
                  <Search className="w-3.5 h-3.5 text-emerald-400/60 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={userSearch}
                    onChange={(e) => setUserSearch(e.target.value)}
                    placeholder="Filter users..."
                    className="w-full pl-8 pr-3 py-2 rounded-xl bg-[#0d261e] border border-emerald-500/25 text-xs text-white focus:outline-none focus:border-emerald-400"
                  />
                </div>
                <input
                  type="text"
                  value={banReason}
                  onChange={(e) => setBanReason(e.target.value)}
                  placeholder="Ban reason..."
                  className="px-3 py-2 rounded-xl bg-[#0d261e] border border-emerald-500/25 text-xs text-white focus:outline-none focus:border-emerald-400"
                />
                <div className="flex items-center gap-1.5">
                  <Coins className="w-4 h-4 text-amber-300 shrink-0" />
                  <input
                    type="number"
                    min={1}
                    value={leafGrantAmt}
                    onChange={(e) => setLeafGrantAmt(e.target.value)}
                    placeholder="Leafs amount"
                    className="w-full px-3 py-2 rounded-xl bg-[#0d261e] border border-emerald-500/25 text-xs text-white focus:outline-none focus:border-emerald-400"
                  />
                </div>
              </div>

              <div className="space-y-2">
                {filteredUsers.map((u) => {
                  const uid = String(u.id);
                  const isSelf =
                    uid.toLowerCase() === currentUserId.toLowerCase();
                  const isBanned = Boolean(u.banned || u.custom?.banned);
                  const leafs = Number(u.custom?.leafs ?? u.leafs ?? 100);

                  return (
                    <div
                      key={uid}
                      className="p-3 rounded-2xl bg-[#0d261e]/80 border border-emerald-500/20 flex flex-wrap items-center justify-between gap-2"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <LeafstyAvatarWithStatus
                          name={u.displayName || u.name || uid}
                          image={u.image}
                          status={resolveUserPresence(u)}
                          sizeClass="w-9 h-9"
                          dotRingColor="#0d261e"
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs font-extrabold text-white truncate">
                              {u.displayName || u.name || uid}
                            </span>
                            {isBanned && (
                              <span className="px-1.5 py-0.5 rounded bg-red-500/25 text-[10px] font-black text-red-300">
                                BANNED
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-emerald-300/70">
                            @{uid} · {leafs.toLocaleString()} Leafs
                          </div>
                        </div>
                      </div>

                      {!isSelf && (
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleUserAction("grant-leafs", uid)}
                            className="px-2.5 py-1 rounded-lg bg-amber-500/20 hover:bg-amber-500/35 border border-amber-400/30 text-[11px] font-bold text-amber-200 cursor-pointer"
                          >
                            +{leafGrantAmt || 500} Leafs
                          </button>

                          {isBanned ? (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleUserAction("unban", uid)}
                              className="px-2.5 py-1 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/35 border border-emerald-400/30 text-[11px] font-bold text-emerald-200 inline-flex items-center gap-1 cursor-pointer"
                            >
                              <UserCheck className="w-3 h-3" />
                              <span>Unban</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleUserAction("ban", uid)}
                              className="px-2.5 py-1 rounded-lg bg-orange-500/20 hover:bg-orange-500/35 border border-orange-400/30 text-[11px] font-bold text-orange-200 inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Ban className="w-3 h-3" />
                              <span>Ban</span>
                            </button>
                          )}

<button
                            type="button"
                            disabled={busy}
                            onClick={() => {
                              setResetTargetId(
                                resetTargetId === uid ? null : uid
                              );
                              setResetNewPw("");
                            }}
                            className="px-2.5 py-1 rounded-lg bg-sky-500/20 hover:bg-sky-500/35 border border-sky-400/30 text-[11px] font-bold text-sky-200 inline-flex items-center gap-1 cursor-pointer"
                            title="Reset User Password"
                          >
                            <KeyRound className="w-3 h-3" />
                            <span>Reset PW</span>
                          </button>

                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleUserAction("delete-user", uid)}
                            className="p-1.5 rounded-lg bg-red-500/20 hover:bg-red-500/35 border border-red-400/30 text-red-300 cursor-pointer"
                            title="Delete User"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                          {resetTargetId === uid && (
                        <div className="w-full pt-2 mt-1 border-t border-emerald-500/15 flex items-center gap-2">
                          <input
                            type="text"
                            value={resetNewPw}
                            onChange={(e) => setResetNewPw(e.target.value)}
                            placeholder={`New password for @${uid} (min 4 chars)...`}
                            autoFocus
                            className="flex-1 px-3 py-1.5 rounded-xl bg-[#081914] border border-sky-400/35 text-xs text-white focus:outline-none"
                          />
                          <button
                            type="button"
                            disabled={busy || resetNewPw.trim().length < 4}
                            onClick={() => handleResetUserPassword(uid)}
                            className="px-3 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-500 disabled:opacity-45 text-white text-xs font-extrabold cursor-pointer"
                          >
                            Save
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setResetTargetId(null);
                              setResetNewPw("");
                            }}
                            className="px-2.5 py-1.5 rounded-xl bg-[#081914] text-emerald-300 text-xs font-bold cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </>
          )}
          {tab === "reports" && (
            <div className="space-y-2">
              {reports.length === 0 ? (
                <div className="py-10 text-center text-xs text-emerald-300/60">
                  No user reports in the queue.
                </div>
              ) : (
                reports.map((rep: any, idx: number) => (
                  <div
                    key={rep.id || idx}
                    className="p-3 rounded-2xl bg-[#0d261e]/80 border border-orange-400/25 space-y-1.5"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-extrabold text-orange-300">
                        Target: @{rep.targetUserId}
                      </span>
                      <span className="text-[11px] text-emerald-300/60">
                        Reported by @{rep.userId}
                      </span>
                    </div>
                    <div className="text-xs font-bold text-white">
                      Reason: {rep.reason}
                    </div>
                    {rep.details && (
                      <p className="text-[11px] text-emerald-200/80">
                        {rep.details}
                      </p>
                    )}
                                        <div className="pt-1 flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={async () => {
                          const res = await fetch("/api/moderation", {
                            method: "POST",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({
                              action: "dismiss-report",
                              userId: currentUserId,
                              reportId: rep.id,
                            }),
                          });
                          if (res.ok) {
                            setReports((prev) =>
                              prev.filter((r) => r.id !== rep.id)
                            );
                          }
                        }}
                        className="px-2.5 py-1 rounded-lg bg-[#081914] hover:bg-emerald-500/15 border border-emerald-500/25 text-emerald-200 text-[11px] font-bold cursor-pointer"
                      >
                        Dismiss
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          handleUserAction("ban", rep.targetUserId)
                        }
                        className="px-2.5 py-1 rounded-lg bg-red-500/25 hover:bg-red-500/40 text-red-200 text-[11px] font-bold cursor-pointer"
                      >
                        Ban @{rep.targetUserId}
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {tab === "shop" && (
            <div className="space-y-2">
              {pendingShop.length === 0 ? (
                <div className="py-10 text-center text-xs text-emerald-300/60">
                  No pending Creator Market submissions.
                </div>
              ) : (
                pendingShop.map((it: any) => (
                  <div
                    key={it.id}
                    className="p-3 rounded-2xl bg-[#0d261e]/80 border border-emerald-500/20 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <StickerMedia
                        url={it.url}
                        alt={it.title}
                        className="w-11 h-11 object-contain rounded-xl bg-black/30 p-1 shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="text-xs font-extrabold text-white truncate">
                          {it.title}
                        </div>
                        <div className="text-[11px] text-emerald-300/70">
                          by @{it.creatorName || it.creatorId} · {it.price}{" "}
                          Leafs
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleShopReview(it.id, true)}
                        className="px-2.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>Approve</span>
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleShopReview(it.id, false)}
                        className="px-2.5 py-1.5 rounded-xl bg-red-500/20 hover:bg-red-500/35 text-red-300 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                        <span>Reject</span>
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {tab === "announce" && (
            <form onSubmit={handleSendAnnouncement} className="space-y-3">
              <div className="text-xs text-emerald-200/80">
                Broadcast an official Mod Announcement into the currently open
                channel or DM.
              </div>
              <textarea
                rows={4}
                value={announcementText}
                onChange={(e) => setAnnouncementText(e.target.value)}
                placeholder="Write an official announcement..."
                className="w-full p-3 rounded-2xl bg-[#0d261e] border border-emerald-500/25 text-xs text-white focus:outline-none focus:border-emerald-400 resize-none"
              />
              <button
                type="submit"
                disabled={busy || !announcementText.trim() || !activeChannel}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-45 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
              >
                {busy ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Send className="w-3.5 h-3.5" />
                )}
                <span>Post Announcement</span>
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
