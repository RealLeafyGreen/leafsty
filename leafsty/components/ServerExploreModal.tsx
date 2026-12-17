"use client";

import React, { useEffect, useState } from "react";
import { useChatContext } from "stream-chat-react";
import {
  Compass,
  Search,
  Users,
  Check,
  Plus,
  X,
  Globe,
} from "lucide-react";
import {
  useDiscordContext,
  ServerObject,
  DEFAULT_LEAFSTY_SERVER,
} from "../types/DiscordContext";

interface ServerExploreModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const EXPLORE_CATEGORIES = [
  "All",
  "Community",
  "Gaming",
  "Tech",
  "Art & Music",
  "Study",
] as const;

export default function ServerExploreModal({
  isOpen,
  onClose,
}: ServerExploreModalProps) {
  const { client } = useChatContext() as any;
  const discordCtx = useDiscordContext() as any;
  const joinedServers: ServerObject[] = discordCtx?.servers || [
    DEFAULT_LEAFSTY_SERVER,
  ];

  const [publicServers, setPublicServers] = useState<
    Array<ServerObject & { memberCount?: number; primaryChannelId?: string }>
  >([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<string>("All");
  const [joiningId, setJoiningId] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;

    const loadPublicServers = async () => {
      setLoading(true);
      try {
        const byKey = new Map<
          string,
          ServerObject & { memberCount?: number; primaryChannelId?: string }
        >();

        byKey.set("leafsty-leafers", {
          ...DEFAULT_LEAFSTY_SERVER,
          visibility: "public",
          category: "Community",
          description:
            "The official global Leafsty community hub — meet new friends, share clips, and get updates.",
          primaryChannelId: "leafsty-leafers-general",
        });

        for (const s of joinedServers) {
          const k = String(s.id || s.name || "").trim().toLowerCase();
          if (k && s.visibility === "public" && !byKey.has(k)) {
            byKey.set(k, s);
          }
        }

        if (client?.queryChannels) {
          const res = await client
            .queryChannels(
              {
                $or: [
                  { visibility: "public" },
                  { "custom.visibility": "public" },
                ],
              },
              [{ field: "last_message_at", direction: -1 }],
              { watch: false, state: true, limit: 60 }
            )
            .catch(() => []);

          const list = Array.isArray(res) ? res : res?.channels || [];
          for (const item of list) {
            const ch = item?.channel || item;
            const c = ch?.data?.custom || ch?.data || {};
            const srvName = String(
              c.server || ch?.data?.server || c.serverId || ""
            ).trim();
            if (!srvName) continue;
            const key = srvName.toLowerCase();
            if (byKey.has(key)) continue;

            byKey.set(key, {
              id: String(c.serverId || ch?.data?.serverId || srvName),
              name: srvName,
              image: ch?.data?.image || c.image || "",
              visibility: "public",
              category: c.category || "Community",
              description:
                c.description || "A public community space on Leafsty.",
              memberCount: Object.keys(ch?.state?.members || {}).length || 1,
              primaryChannelId: String(ch?.id || ""),
            });
          }
        }

        if (!cancelled) {
          setPublicServers(Array.from(byKey.values()));
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    loadPublicServers();
  }, [isOpen, client, joinedServers]);
  if (!isOpen) return null;

  const currentUserId = String(client?.userID || client?.user?.id || "");
  const joinedKeys = new Set(
    joinedServers.map((s) =>
      String(s.id || s.name || "").trim().toLowerCase()
    )
  );

  const handleJoinServer = async (
    srv: ServerObject & { primaryChannelId?: string }
  ) => {
    const key = String(srv.id || srv.name || "").trim();
    if (!key || !currentUserId || joiningId) return;
    setJoiningId(key);
    try {
      discordCtx?.addServer?.({
        ...srv,
        visibility: "public",
      });

      if (srv.primaryChannelId && client) {
        const ch = client.channel("messaging", srv.primaryChannelId);
        await (ch as any).addMembers({ members: [currentUserId] }).catch(() => {});
        await ch.watch({ state: true }).catch(() => {});
        discordCtx?.setActiveServer?.(srv);
        discordCtx?.setActiveChannel?.(ch);
      } else {
        discordCtx?.setActiveServer?.(srv);
      }

      window.dispatchEvent(new Event("leafsty:server-updated"));
      window.dispatchEvent(new Event("leafsty:channels-updated"));
      onClose();
    } finally {
      setJoiningId(null);
    }
  };

  const visibleServers = publicServers.filter((srv) => {
    if (
      categoryFilter !== "All" &&
      (srv.category || "Community") !== categoryFilter
    ) {
      return false;
    }
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      String(srv.name || "").toLowerCase().includes(q) ||
      String(srv.description || "").toLowerCase().includes(q)
    );
  });

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-3xl h-[580px] max-h-[88vh] rounded-3xl bg-[#081914] border border-emerald-500/25 shadow-2xl overflow-hidden flex flex-col text-emerald-50"
      >
        <div className="px-6 py-4 border-b border-emerald-500/15 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-sky-500/15 border border-sky-400/30 text-sky-300 flex items-center justify-center">
              <Compass className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-white">
                Explore Public Servers
              </h2>
              <p className="text-xs text-emerald-300/70">
                Discover public communities on Leafsty (Private servers stay invite-only)
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-[#0d261e] border border-emerald-500/25 flex items-center justify-center text-emerald-200 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-6 pt-4 pb-2 space-y-3">
          <div className="relative">
            <Search className="w-4 h-4 text-emerald-400/60 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search public servers by name or topic..."
              className="w-full pl-10 pr-4 py-2 rounded-xl bg-[#0d261e] border border-emerald-500/25 text-xs text-white placeholder:text-emerald-300/45 focus:outline-none focus:border-sky-400"
            />
          </div>

          <div className="flex flex-wrap gap-1.5">
            {EXPLORE_CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`px-3 py-1 rounded-full text-xs font-extrabold transition cursor-pointer ${
                  categoryFilter === cat
                    ? "bg-sky-500 text-white"
                    : "bg-[#0d261e] text-emerald-200/75 hover:text-white"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-6 pt-2">
          {loading ? (
            <div className="p-8 text-center text-xs text-emerald-300/65">
              Scanning public servers...
            </div>
          ) : visibleServers.length === 0 ? (
            <div className="p-8 rounded-2xl bg-[#061410] border border-emerald-500/15 text-center text-xs text-emerald-300/65">
              No public servers found in this category yet. Set your server to{" "}
              <strong>Public</strong> in Server Settings to list it here!
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {visibleServers.map((srv) => {
                const key = String(srv.id || srv.name || "").trim();
                const isJoined = joinedKeys.has(key.toLowerCase());
                return (
                  <div
                    key={key}
                    className="p-4 rounded-2xl bg-[#061410] border border-emerald-500/20 flex flex-col justify-between gap-3"
                  >
                    <div className="space-y-2">
                      <div className="flex items-center gap-3">
                        {srv.image ? (
                          <img
                            src={srv.image}
                            alt={srv.name}
                            className="w-11 h-11 rounded-2xl object-cover border border-emerald-500/30 shrink-0"
                          />
                        ) : (
                          <div className="w-11 h-11 rounded-2xl bg-emerald-600 flex items-center justify-center text-base font-black text-white shrink-0">
                            {srv.name.charAt(0).toUpperCase()}
                          </div>
                        )}
                        <div className="min-w-0">
                          <div className="text-sm font-extrabold text-white truncate">
                            {srv.name}
                          </div>
                          <div className="flex items-center gap-1.5 text-[10px] font-bold text-sky-300">
                            <Globe className="w-3 h-3" />
                            <span>{srv.category || "Community"}</span>
                            {srv.memberCount && (
                              <span className="text-emerald-300/65 inline-flex items-center gap-0.5 ml-1">
                                · <Users className="w-2.5 h-2.5" /> {srv.memberCount}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                      <p className="text-xs text-emerald-200/75 line-clamp-2">
                        {srv.description || "A public community on Leafsty."}
                      </p>
                    </div>

                    {isJoined ? (
                      <button
                        type="button"
                        onClick={() => {
                          discordCtx?.setActiveServer?.(srv);
                          onClose();
                        }}
                        className="w-full py-2 px-3 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/30 text-emerald-200 text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                        <span>Joined · Open Server</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={joiningId === key}
                        onClick={() => handleJoinServer(srv)}
                        className="w-full py-2 px-3 rounded-xl bg-sky-600 hover:bg-sky-500 disabled:opacity-45 text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>
                          {joiningId === key ? "Joining..." : "Join Server"}
                        </span>
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
