"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useChatContext } from "stream-chat-react";
import {
  Users,
  Search,
  MessageCircle,
  MoreVertical,
  UserPlus,
  Check,
  X,
  UserMinus,
  Pencil,
} from "lucide-react";
import {
  LeafstyAvatarWithStatus,
  resolveUserPresence,
} from "./LeafstyStatusBadge";
import { setCachedFriendNicknames } from "@/lib/friendNicknames";

type FriendsTab = "online" | "all" | "pending" | "add";

interface FriendsHomeViewProps {
  onOpenDm: (targetUserId: string) => void;
  onSelectUser?: (user: any) => void;
}

export default function FriendsHomeView({
  onOpenDm,
  onSelectUser,
}: FriendsHomeViewProps) {
  const { client } = useChatContext() as any;
  const currentUserId = String(
    client?.userID || client?.user?.id || ""
  ).toLowerCase();

  const [tab, setTab] = useState<FriendsTab>("online");
  const [search, setSearch] = useState("");
  const [friends, setFriends] = useState<any[]>([]);
  const [incoming, setIncoming] = useState<any[]>([]);
  const [outgoing, setOutgoing] = useState<any[]>([]);
  const [nicknames, setNicknames] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);

  const [addInput, setAddInput] = useState("");
  const [addStatus, setAddStatus] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);

  const [editingNickId, setEditingNickId] = useState<string | null>(null);
  const [nickInput, setNickInput] = useState("");

  const applySocialPayload = (data: any) => {
    if (Array.isArray(data?.friends)) setFriends(data.friends);
    if (Array.isArray(data?.incoming)) setIncoming(data.incoming);
    if (Array.isArray(data?.outgoing)) setOutgoing(data.outgoing);
    if (data?.friendNicknames && typeof data.friendNicknames === "object") {
      setNicknames(data.friendNicknames);
      setCachedFriendNicknames(data.friendNicknames);
    }
  };

  const loadFriends = async () => {
    if (!currentUserId) return;
    setLoading(true);
    try {
      const res = await fetch("/api/friends", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "list", userId: currentUserId }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        applySocialPayload(data);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadFriends();
    const onRefresh = () => loadFriends();
    window.addEventListener("leafsty:friends-updated", onRefresh);
    return () =>
      window.removeEventListener("leafsty:friends-updated", onRefresh);
  }, [currentUserId]);

  const handleSendRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = addInput.trim().replace(/^@+/, "").toLowerCase();
    if (!clean || !currentUserId || busyId) return;
    setBusyId("add");
    setAddStatus(null);
    try {
      const res = await fetch("/api/friends", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "request",
          userId: currentUserId,
          targetUserId: clean,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || "Could not send request");
      applySocialPayload(data);
      setAddInput("");
      if (data?.accepted) {
        setTab("all");
      } else {
        setTab("pending");
      }
      setAddStatus({
        type: "ok",
        text: data?.accepted
          ? `You and @${clean} are now friends!`
          : `Friend request sent to @${clean}!`,
      });
    } catch (err: any) {
      setAddStatus({
        type: "err",
        text: err?.message || "Failed to send request",
      });
    } finally {
      setBusyId(null);
    }
  };
  const handleFriendAction = async (
    action: "accept" | "decline" | "remove",
    targetId: string
  ) => {
    if (!currentUserId || !targetId || busyId) return;
    setBusyId(targetId);
    try {
      const res = await fetch("/api/friends", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          userId: currentUserId,
          targetUserId: targetId,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        applySocialPayload(data);
      }
      setOpenMenuId(null);
    } finally {
      setBusyId(null);
    }
  };

  const handleSaveNickname = async (targetId: string) => {
    if (!currentUserId || !targetId || busyId) return;
    setBusyId(`nick-${targetId}`);
    try {
      const res = await fetch("/api/friends", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "nickname",
          userId: currentUserId,
          targetUserId: targetId,
          nickname: nickInput.trim(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        applySocialPayload(data);
        setEditingNickId(null);
        setNickInput("");
        window.dispatchEvent(new Event("leafsty:friends-updated"));
      }
    } finally {
      setBusyId(null);
    }
  };

  const onlineFriends = useMemo(
    () =>
      friends.filter((f) => {
        const p = resolveUserPresence(f);
        return p === "online" || p === "idle" || p === "dnd";
      }),
    [friends]
  );

  const displayedFriends = useMemo(() => {
    const base = tab === "online" ? onlineFriends : friends;
    const q = search.trim().toLowerCase();
    if (!q) return base;
    return base.filter((f) => {
      const customNick = String(nicknames[f.id] || "").toLowerCase();
      return (
        customNick.includes(q) ||
        String(f?.name || f?.displayName || "")
          .toLowerCase()
          .includes(q) ||
        String(f?.id || "").toLowerCase().includes(q)
      );
    });
  }, [tab, onlineFriends, friends, search, nicknames]);

  const pendingCount = incoming.length + outgoing.length;

  return (
    <div
      onClick={() => setOpenMenuId(null)}
      className="flex-1 flex flex-col h-full min-h-0 bg-[#071410] text-emerald-50 select-none"
    >
      <header className="h-14 px-5 border-b border-emerald-500/15 bg-[#081914] flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-3 overflow-x-auto no-scrollbar">
          <div className="flex items-center gap-2 pr-3 border-r border-emerald-500/20 text-sm font-extrabold text-white shrink-0">
            <Users className="w-4 h-4 text-emerald-400" />
            <span>Friends</span>
          </div>

          <button
            type="button"
            onClick={() => setTab("online")}
            className={`px-3 py-1.5 rounded-xl text-xs font-extrabold transition cursor-pointer shrink-0 ${
              tab === "online"
                ? "bg-emerald-500/20 text-white border border-emerald-400/30"
                : "text-emerald-200/75 hover:bg-emerald-500/10 hover:text-white"
            }`}
          >
            Online
          </button>

          <button
            type="button"
            onClick={() => setTab("all")}
            className={`px-3 py-1.5 rounded-xl text-xs font-extrabold transition cursor-pointer shrink-0 ${
              tab === "all"
                ? "bg-emerald-500/20 text-white border border-emerald-400/30"
                : "text-emerald-200/75 hover:bg-emerald-500/10 hover:text-white"
            }`}
          >
            All
          </button>

          <button
            type="button"
            onClick={() => setTab("pending")}
            className={`px-3 py-1.5 rounded-xl text-xs font-extrabold inline-flex items-center gap-1.5 transition cursor-pointer shrink-0 ${
              tab === "pending"
                ? "bg-emerald-500/20 text-white border border-emerald-400/30"
                : "text-emerald-200/75 hover:bg-emerald-500/10 hover:text-white"
            }`}
          >
            <span>Pending</span>
            {pendingCount > 0 && (
              <span className="px-1.5 py-0.2 rounded-full bg-red-500 text-white text-[10px] font-black">
                {pendingCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              setTab("add");
              setAddStatus(null);
            }}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-extrabold transition cursor-pointer shrink-0 ${
              tab === "add"
                ? "bg-emerald-500 text-white"
                : "bg-emerald-600 hover:bg-emerald-500 text-white shadow-xs"
            }`}
          >
            Add Friend
          </button>
        </div>
      </header>

      <div className="flex-1 overflow-y-auto p-5 space-y-4">
        {tab === "add" ? (
          <div className="max-w-xl space-y-3 p-5 rounded-3xl bg-[#081914] border border-emerald-500/25">
            <div className="flex items-center gap-2 text-sm font-extrabold text-white">
              <UserPlus className="w-4 h-4 text-emerald-400" />
              <span>Add a Leafsty Friend</span>
            </div>
            <p className="text-xs text-emerald-300/70">
              Enter your friend&apos;s Leafsty username to send a friend request.
            </p>
            <form onSubmit={handleSendRequest} className="flex gap-2">
              <input
                type="text"
                value={addInput}
                onChange={(e) => setAddInput(e.target.value)}
                placeholder="Enter a username (e.g. leafygreen)"
                autoFocus
                className="flex-1 px-4 py-2.5 rounded-2xl bg-[#0d261e] border border-emerald-500/30 text-xs text-white placeholder:text-emerald-300/45 focus:outline-none focus:border-emerald-400"
              />
              <button
                type="submit"
                disabled={busyId === "add" || !addInput.trim()}
                className="px-4 py-2.5 rounded-2xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-45 text-white text-xs font-extrabold cursor-pointer shrink-0"
              >
                {busyId === "add" ? "Sending..." : "Send Request"}
              </button>
            </form>
            {addStatus && (
              <div
                className={`px-3.5 py-2 rounded-xl text-xs font-bold border ${
                  addStatus.type === "ok"
                    ? "bg-emerald-500/15 border-emerald-400/35 text-emerald-200"
                    : "bg-red-500/15 border-red-500/30 text-red-300"
                }`}
              >
                {addStatus.text}
              </div>
            )}
          </div>
        ) : (
          <>
            <div className="relative">
              <Search className="w-4 h-4 text-emerald-400/60 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search friends or nicknames"
                className="w-full pl-10 pr-4 py-2 rounded-xl bg-[#081914] border border-emerald-500/20 text-xs text-white placeholder:text-emerald-300/45 focus:outline-none focus:border-emerald-400"
              />
            </div>

            {tab === "pending" ? (
              <div className="space-y-4">
                <div className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-400/80">
                  Pending — {pendingCount}
                </div>
                {pendingCount === 0 ? (
                  <div className="p-8 rounded-2xl bg-[#081914] border border-emerald-500/15 text-center text-xs text-emerald-300/60">
                    No pending friend requests right now.
                  </div>
                ) : (
                  <div className="divide-y divide-emerald-500/10 rounded-2xl bg-[#081914] border border-emerald-500/15 overflow-hidden">
                    {incoming.map((u: any) => (
                      <div
                        key={u.id}
                        className="px-4 py-3 flex items-center justify-between gap-3 hover:bg-[#0d261e]/60"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <LeafstyAvatarWithStatus
                            name={u.name || u.id}
                            image={u.image}
                            frameUrl={
                              u.equippedAvatarDeco ||
                              u.custom?.equippedAvatarDeco
                            }
                            status={resolveUserPresence(u)}
                            dotRingColor="#081914"
                            sizeClass="w-10 h-10"
                            textClass="text-sm"
                          />
                          <div className="min-w-0">
                            <div className="text-sm font-extrabold text-white truncate">
                              {u.name || u.id}
                            </div>
                            <div className="text-[11px] text-emerald-300/65">
                              Incoming Friend Request
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleFriendAction("accept", u.id)}
                            title="Accept"
                            className="w-9 h-9 rounded-full bg-emerald-600/25 hover:bg-emerald-600 text-emerald-300 hover:text-white flex items-center justify-center transition cursor-pointer"
                          >
                            <Check className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleFriendAction("decline", u.id)}
                            title="Ignore"
                            className="w-9 h-9 rounded-full bg-[#0d261e] hover:bg-red-500/20 text-emerald-300/70 hover:text-red-400 flex items-center justify-center transition cursor-pointer"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                    {outgoing.map((u: any) => (
                      <div
                        key={u.id}
                        className="px-4 py-3 flex items-center justify-between gap-3 hover:bg-[#0d261e]/60"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <LeafstyAvatarWithStatus
                            name={u.name || u.id}
                            image={u.image}
                            frameUrl={
                              u.equippedAvatarDeco ||
                              u.custom?.equippedAvatarDeco
                            }
                            status={resolveUserPresence(u)}
                            dotRingColor="#081914"
                            sizeClass="w-10 h-10"
                            textClass="text-sm"
                          />
                          <div className="min-w-0">
                            <div className="text-sm font-extrabold text-white truncate">
                              {u.name || u.id}
                            </div>
                            <div className="text-[11px] text-emerald-300/65">
                              Outgoing Friend Request
                            </div>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleFriendAction("decline", u.id)}
                          title="Cancel Request"
                          className="w-9 h-9 rounded-full bg-[#0d261e] hover:bg-red-500/20 text-emerald-300/70 hover:text-red-400 flex items-center justify-center transition cursor-pointer"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : (

              <div className="space-y-2">
                <div className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-400/80">
                  {tab === "online" ? "Online" : "All Friends"} —{" "}
                  {displayedFriends.length}
                </div>

                {loading && friends.length === 0 ? (
                  <div className="p-8 text-center text-xs text-emerald-300/60">
                    Loading friends...
                  </div>
                ) : displayedFriends.length === 0 ? (
                  <div className="p-8 rounded-2xl bg-[#081914] border border-emerald-500/15 text-center text-xs text-emerald-300/60">
                    {tab === "online"
                      ? "No friends are online right now. Switch to All or Add Friend!"
                      : "You haven't added any friends yet. Click Add Friend above!"}
                  </div>
                ) : (
                  <div className="divide-y divide-emerald-500/10 rounded-2xl bg-[#081914] border border-emerald-500/15">
                    {displayedFriends.map((f: any) => {
                      const baseName =
                        f.custom?.displayName || f.name || f.id;
                      const customNick = nicknames[f.id] || f.nickname || "";
                      const presence = resolveUserPresence(f);
                      const statusLine =
                        f.statusText ||
                        f.custom?.statusText ||
                        f.status ||
                        (presence !== "offline" ? "Online" : "Offline");

                      return (
                        <div
                          key={f.id}
                          onClick={() => onOpenDm(f.id)}
                          className="relative px-4 py-3 flex items-center justify-between gap-3 hover:bg-[#0d261e]/75 transition cursor-pointer first:rounded-t-2xl last:rounded-b-2xl"
                        >
                          <div className="flex items-center gap-3 min-w-0 flex-1">
                            <LeafstyAvatarWithStatus
                              name={customNick || baseName}
                              image={f.image}
                              frameUrl={
                                f.equippedAvatarDeco ||
                                f.custom?.equippedAvatarDeco
                              }
                              status={presence}
                              dotRingColor="#081914"
                              sizeClass="w-10 h-10"
                              textClass="text-sm"
                            />
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5">
                                <span className="text-sm font-extrabold text-white truncate">
                                  {customNick || baseName}
                                </span>
                                {customNick && (
                                  <span className="px-1.5 py-0.2 rounded bg-emerald-500/15 border border-emerald-400/25 text-[10px] font-bold text-emerald-300 truncate">
                                    @{f.id}
                                  </span>
                                )}
                              </div>

                              {editingNickId === f.id ? (
                                <div
                                  onClick={(e) => e.stopPropagation()}
                                  className="mt-1.5 flex flex-wrap items-center gap-1.5"
                                >
                                  <input
                                    type="text"
                                    value={nickInput}
                                    onChange={(e) =>
                                      setNickInput(e.target.value)
                                    }
                                    placeholder={`Nickname for @${f.id} (blank to clear)`}
                                    autoFocus
                                    onKeyDown={(e) => {
                                      if (e.key === "Enter") {
                                        e.preventDefault();
                                        handleSaveNickname(f.id);
                                      }
                                      if (e.key === "Escape") {
                                        setEditingNickId(null);
                                      }
                                    }}
                                    className="px-2.5 py-1 rounded-lg bg-[#061410] border border-emerald-400/40 text-xs text-white focus:outline-none"
                                  />
                                  <button
                                    type="button"
                                    onClick={() => handleSaveNickname(f.id)}
                                    className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-extrabold cursor-pointer"
                                  >
                                    Save
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setEditingNickId(null)}
                                    className="px-2 py-1 rounded-lg bg-[#061410] text-emerald-300 text-[11px] font-bold cursor-pointer"
                                  >
                                    Cancel
                                  </button>
                                </div>
                              ) : (
                                <div className="text-xs text-emerald-300/65 truncate">
                                  {statusLine}
                                </div>
                              )}
                            </div>
                          </div>
                          <div
                            onClick={(e) => e.stopPropagation()}
                            className="flex items-center gap-2 shrink-0"
                          >
                            <button
                              type="button"
                              onClick={() => onOpenDm(f.id)}
                              title="Message"
                              className="w-9 h-9 rounded-full bg-[#0d261e] hover:bg-emerald-600 text-emerald-200 hover:text-white flex items-center justify-center transition cursor-pointer"
                            >
                              <MessageCircle className="w-4 h-4" />
                            </button>

                            <div className="relative">
                              <button
                                type="button"
                                onClick={() =>
                                  setOpenMenuId((prev) =>
                                    prev === f.id ? null : f.id
                                  )
                                }
                                title="More"
                                className="w-9 h-9 rounded-full bg-[#0d261e] hover:bg-emerald-500/20 text-emerald-200 hover:text-white flex items-center justify-center transition cursor-pointer"
                              >
                                <MoreVertical className="w-4 h-4" />
                              </button>

                              {openMenuId === f.id && (
                                <div className="absolute right-0 mt-1.5 w-44 rounded-xl bg-[#061410] border border-emerald-500/30 shadow-2xl p-1 text-xs font-bold z-30">
                                  {onSelectUser && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setOpenMenuId(null);
                                        onSelectUser(f);
                                      }}
                                      className="w-full text-left px-3 py-2 rounded-lg hover:bg-emerald-500/15 text-emerald-100 cursor-pointer"
                                    >
                                      View Profile
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setOpenMenuId(null);
                                      setEditingNickId(f.id);
                                      setNickInput(customNick);
                                    }}
                                    className="w-full text-left px-3 py-2 rounded-lg hover:bg-emerald-500/15 text-emerald-200 flex items-center gap-1.5 cursor-pointer"
                                  >
                                    <Pencil className="w-3.5 h-3.5" />
                                    <span>
                                      {customNick
                                        ? "Edit Nickname"
                                        : "Set Nickname"}
                                    </span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleFriendAction("remove", f.id)
                                    }
                                    className="w-full text-left px-3 py-2 rounded-lg hover:bg-red-500/15 text-red-400 flex items-center gap-1.5 cursor-pointer"
                                  >
                                    <UserMinus className="w-3.5 h-3.5" />
                                    <span>Remove Friend</span>
                                  </button>
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
