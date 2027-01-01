"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useChatContext } from "stream-chat-react";
import { useDiscordContext } from "../types/DiscordContext";
import { useFriendNicknames } from "@/lib/friendNicknames";
import { fuzzyFilterAndSort } from "@/lib/fuzzySearch";
import {
  Search,
  Hash,
  Volume2,
  Users,
  MessageCircle,
  Compass,
  X,
} from "lucide-react";

interface QuickSwitcherItem {
  id: string;
  kind: "dm" | "friend" | "channel" | "server";
  title: string;
  subtitle: string;
  keywords: string[];
  targetUserId?: string;
  serverObj?: any;
  channelId?: string;
  channelType?: string;
  channelKind?: string;
}

export default function QuickSwitcherModal({
  isOpen,
  onClose,
  onOpenDm,
}: {
  isOpen: boolean;
  onClose: () => void;
  onOpenDm: (targetUserId: string) => void;
}) {
  const { client, setActiveChannel: setStreamActiveChannel } =
    useChatContext() as any;
  const discordCtx = useDiscordContext() as any;
  const currentUserId = String(
    client?.userID || client?.user?.id || ""
  ).toLowerCase();
  const friendNicknames = useFriendNicknames(currentUserId);

  const [query, setQuery] = useState("");
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [allUsers, setAllUsers] = useState<any[]>([]);
  const [allChannels, setAllChannels] = useState<any[]>([]);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setQuery("");
    setSelectedIndex(0);
    window.setTimeout(() => inputRef.current?.focus(), 20);

    Promise.all([
      fetch("/api/users")
        .then((r) => (r.ok ? r.json() : { users: [] }))
        .catch(() => ({ users: [] })),
      currentUserId
        ? fetch("/api/channel", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action: "list", userId: currentUserId }),
          })
            .then((r) => (r.ok ? r.json() : { channels: [] }))
            .catch(() => ({ channels: [] }))
        : Promise.resolve({ channels: [] }),
    ]).then(([uRes, cRes]) => {
      if (Array.isArray(uRes?.users)) {
        setAllUsers(
          uRes.users.filter(
            (u: any) =>
              u?.id &&
              !String(u.id).startsWith("system-") &&
              String(u.id).toLowerCase() !== currentUserId
          )
        );
      }
      if (Array.isArray(cRes?.channels)) {
        setAllChannels(cRes.channels);
      }
    });
  }, [isOpen, currentUserId]);

  const items = useMemo<QuickSwitcherItem[]>(() => {
    const list: QuickSwitcherItem[] = [];
    const servers: any[] = Array.isArray(discordCtx?.servers)
      ? discordCtx.servers
      : [];

    for (const srv of servers) {
      if (!srv?.id) continue;
      list.push({
        id: `srv-${srv.id}`,
        kind: "server",
        title: String(srv.name || srv.id),
        subtitle: "Server",
        keywords: [String(srv.name || ""), String(srv.id || "")],
        serverObj: srv,
      });
    }

    for (const item of allChannels) {
      const ch = item?.channel || item;
      const cid = String(ch?.id || "");
      if (!cid || cid.startsWith("dm-")) continue;

      const srvName = String(
        ch?.server || ch?.custom?.server || ch?.serverId || ""
      );
      const chName = String(
        ch?.name || ch?.custom?.name || cid.replace(/^srv-[a-z0-9_-]+?-/, "")
      );
      const chKind = String(
        ch?.channelKind || ch?.custom?.channelKind || "text"
      );

      list.push({
        id: `ch-${cid}`,
        kind: "channel",
        title: `#${chName}`,
        subtitle: srvName ? `${srvName} · ${chKind}` : "Group / Channel",
        keywords: [chName, srvName, cid],
        channelId: cid,
        channelType: String(ch?.type || "messaging"),
        channelKind: chKind,
      });
    }

    for (const u of allUsers) {
      const uid = String(u.id).toLowerCase();
      const customNick = friendNicknames[uid] || "";
      const baseName = String(
        u.custom?.displayName || u.displayName || u.name || uid
      );
      list.push({
        id: `usr-${uid}`,
        kind: "friend",
        title: customNick || baseName,
        subtitle: customNick ? `${baseName} · @${uid}` : `@${uid}`,
        keywords: [customNick, baseName, uid],
        targetUserId: uid,
      });
    }

    return list;
  }, [discordCtx?.servers, allChannels, allUsers, friendNicknames]);

  const filtered = useMemo(
    () => fuzzyFilterAndSort(items, query, (it) => [it.title, ...it.keywords]),
    [items, query]
  );

  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  if (!isOpen) return null;

  const handleSelect = async (entry: QuickSwitcherItem) => {
    onClose();
    if (entry.kind === "friend" && entry.targetUserId) {
      onOpenDm(entry.targetUserId);
      return;
    }
    if (entry.kind === "server" && entry.serverObj) {
      discordCtx?.setActiveServer?.(entry.serverObj);
      return;
    }
    if (entry.kind === "channel" && entry.channelId && client) {
      const liveCh = client.channel(
        entry.channelType || "messaging",
        entry.channelId
      );
      await liveCh.watch({ state: true }).catch(() => {});
      discordCtx?.setActiveChannel?.(liveCh);
      setStreamActiveChannel?.(liveCh);
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-start justify-center pt-20 p-4 select-none"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-3xl bg-[#081914] border border-emerald-400/40 text-emerald-50 shadow-2xl overflow-hidden"
      >
        <div className="px-4 py-3 bg-[#061410] border-b border-emerald-500/20 flex items-center gap-2.5">
          <Search className="w-4 h-4 text-emerald-400 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") {
                e.preventDefault();
                setSelectedIndex((i) =>
                  filtered.length > 0 ? (i + 1) % filtered.length : 0
                );
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setSelectedIndex((i) =>
                  filtered.length > 0
                    ? (i - 1 + filtered.length) % filtered.length
                    : 0
                );
              } else if (e.key === "Enter" && filtered[selectedIndex]) {
                e.preventDefault();
                handleSelect(filtered[selectedIndex]);
              } else if (e.key === "Escape") {
                e.preventDefault();
                onClose();
              }
            }}
            placeholder="Where would you like to go? (Friends, Nicknames, #Channels, Servers...)"
            className="flex-1 bg-transparent text-sm text-white placeholder:text-emerald-300/45 focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-emerald-300/70 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-80 overflow-y-auto p-2 space-y-1">
          {filtered.length === 0 ? (
            <div className="py-10 text-center text-xs text-emerald-300/60">
              No matching friends, channels, or servers found.
            </div>
          ) : (
            filtered.slice(0, 14).map((entry, idx) => (
              <button
                key={entry.id}
                type="button"
                onMouseEnter={() => setSelectedIndex(idx)}
                onClick={() => handleSelect(entry)}
                className={`w-full px-3 py-2.5 rounded-2xl flex items-center justify-between gap-3 text-left transition cursor-pointer ${
                  idx === selectedIndex
                    ? "bg-emerald-500/25 border border-emerald-400/35 text-white"
                    : "hover:bg-emerald-500/10 text-emerald-100/85"
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-xl bg-[#0d261e] border border-emerald-500/25 text-emerald-300 flex items-center justify-center shrink-0">
                    {entry.kind === "server" ? (
                      <Compass className="w-4 h-4 text-amber-300" />
                    ) : entry.kind === "channel" ? (
                      entry.channelKind === "voice" ? (
                        <Volume2 className="w-4 h-4" />
                      ) : (
                        <Hash className="w-4 h-4" />
                      )
                    ) : entry.kind === "dm" ? (
                      <Users className="w-4 h-4" />
                    ) : (
                      <MessageCircle className="w-4 h-4" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-extrabold truncate">
                      {entry.title}
                    </div>
                    <div className="text-[11px] text-emerald-300/65 truncate">
                      {entry.subtitle}
                    </div>
                  </div>
                </div>

                <span className="px-2 py-0.5 rounded-md bg-[#061410] border border-emerald-500/20 text-[10px] font-bold uppercase text-emerald-300/75 shrink-0">
                  {entry.kind}
                </span>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}