"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useChatContext } from "stream-chat-react";
import type { Channel } from "stream-chat";
import { useDiscordContext, ServerChannelKind } from "../types/DiscordContext";
import { uploadFileToVercelBlob } from "@/lib/blobUpload";
import { leafstyConfirm } from "./LeafstyDialog";
import LeafstyGamesModal from "./LeafstyGamesModal";
import LeafstyShopModal from "./LeafstyShopModal";
import LeafsWalletButton from "./LeafsWalletButton";
import { useFriendNicknames } from "@/lib/friendNicknames";
import {
  LeafstyAvatarWithStatus,
  LeafstyStatusPicker,
  PRESENCE_META,
  getStoredPresence,
  setStoredPresence,
  resolveUserPresence,
  type LeafstyPresence,
} from "./LeafstyStatusBadge";
import {
  Hash,
  Plus,
  Search,
  Lock,
  X,
  MessageSquare,
  UserPlus,
  Check,
  Inbox,
  Settings,
  Users,
  Trash2,
  Store,
  Megaphone,
  ScrollText,
  MessageSquareText,
  Volume2,
  Gamepad2,
} from "lucide-react";
import { fuzzyFilterAndSort } from "@/lib/fuzzySearch";

export function rememberLeafstyChannelKind(
  channelId: string,
  kind: ServerChannelKind
) {
  if (!channelId || typeof window === "undefined") return;
  try {
    const map = JSON.parse(
      localStorage.getItem("leafsty_channel_kinds") || "{}"
    );
    map[channelId] = kind;
    localStorage.setItem("leafsty_channel_kinds", JSON.stringify(map));
  } catch {}
}

export function getLeafstyChannelKind(ch: any): ServerChannelKind {
  const raw =
    ch?.data?.channelKind ||
    ch?.data?.custom?.channelKind ||
    ch?.custom?.channelKind ||
    ch?.channelKind ||
    "";
  if (
    raw === "announcement" ||
    raw === "rules" ||
    raw === "forum" ||
    raw === "voice"
  ) {
    return raw;
  }
  const cid = String(ch?.id || "");
  if (cid && typeof window !== "undefined") {
    try {
      const map = JSON.parse(
        localStorage.getItem("leafsty_channel_kinds") || "{}"
      );
      const saved = map[cid];
      if (
        saved === "announcement" ||
        saved === "rules" ||
        saved === "forum" ||
        saved === "voice"
      ) {
        return saved;
      }
    } catch {}
  }
  const cname = String(ch?.data?.name || cid).toLowerCase();
  if (cname.includes("announce")) return "announcement";
  if (cname === "rules" || cname.includes("rule")) return "rules";
  if (cname.includes("forum")) return "forum";
  if (cname.includes("voice") || cname.includes("vc")) return "voice";
  return "text";
}

function formatShortTime(rawDate: any): string {
  if (!rawDate) return "";
  const d = new Date(rawDate);
  if (Number.isNaN(d.getTime())) return "";
  const diffMs = Date.now() - d.getTime();
  const mins = Math.floor(diffMs / 60_000);
  if (mins < 1) return "now";
  if (mins < 60) return `${mins}m`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d`;
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

function getLastMessagePreview(
  ch: any,
  currentUserId: string
): { snippet: string; timeLabel: string } | null {
  const msgs: any[] = Array.isArray(ch?.state?.messages)
    ? ch.state.messages
    : [];
  const d: any = ch?.data || {};
  const lastMsg =
    msgs.length > 0
      ? msgs[msgs.length - 1]
      : ch?.state?.last_message || d?.last_message || null;

  if (!lastMsg) {
    const fallbackTime = formatShortTime(d?.last_message_at || d?.updated_at);
    return fallbackTime ? { snippet: "", timeLabel: fallbackTime } : null;
  }

  const senderId = String(lastMsg?.user?.id || "").toLowerCase();
  const senderName =
    senderId === currentUserId.toLowerCase()
      ? "You"
      : String(
          lastMsg?.user?.displayName || lastMsg?.user?.name || senderId || ""
        );

  const rawText = String(lastMsg?.text || "").trim();
  const atts: any[] = Array.isArray(lastMsg?.attachments)
    ? lastMsg.attachments
    : [];

  let body = rawText;
  if (!body && atts.length > 0) {
    const first = atts[0];
    if (first?.type === "leafsty_voice") body = "🎤 Voice message";
    else if (first?.type === "leafsty_sticker") body = "✨ Sticker";
    else if (first?.type === "leafsty_poll") body = "📊 Poll";
    else if (first?.type === "image") body = "📷 Photo";
    else if (first?.type === "video") body = "🎬 Video";
    else body = `📎 ${first?.title || "Attachment"}`;
  }

  const timeLabel = formatShortTime(
    lastMsg?.created_at || lastMsg?.createdAt || d?.last_message_at
  );
  if (!body) return timeLabel ? { snippet: "", timeLabel } : null;
  const snippet = senderName ? `${senderName}: ${body}` : body;
  return { snippet, timeLabel };
}

export default function CustomChannelList() {
  const { client, setActiveChannel: setStreamActiveChannel } =
    useChatContext() as any;
  const discordCtx = useDiscordContext() as any;
  const activeServer = discordCtx?.activeServer || null;
  const activeChannel = discordCtx?.activeChannel || null;

  const setActiveChannel = useCallback(
    (ch: Channel | null) => {
      discordCtx?.setActiveChannel?.(ch);
      setStreamActiveChannel?.(ch || undefined);
    },
    [discordCtx, setStreamActiveChannel]
  );

  const currentUserId = String(
    client?.userID || client?.user?.id || ""
  ).toLowerCase();

  const [channels, setChannels] = useState<Channel[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);

  const [showNewDm, setShowNewDm] = useState(false);
  const [dmTarget, setDmTarget] = useState("");
  const [creatingDm, setCreatingDm] = useState(false);
  const [dmError, setDmError] = useState<string | null>(null);

  const [showNewServerCh, setShowNewServerCh] = useState(false);
  const [newServerChName, setNewServerChName] = useState("");
  const [newServerChKind, setNewServerChKind] =
    useState<ServerChannelKind>("text");
  const [creatingServerCh, setCreatingServerCh] = useState(false);

  const [showGroupDm, setShowGroupDm] = useState(false);
  const [groupDmName, setGroupDmName] = useState("");
  const [groupDmMembers, setGroupDmMembers] = useState("");
  const [groupDmImage, setGroupDmImage] = useState("");
  const [creatingGroupDm, setCreatingGroupDm] = useState(false);

  const [showShop, setShowShop] = useState(false);
  const [showGames, setShowGames] = useState(false);
  const [userDir, setUserDir] = useState<Record<string, any>>({});
  const fetchedUsersRef = useRef(false);

  const [meName, setMeName] = useState("");
  const [meImage, setMeImage] = useState("");
  const [meFrame, setMeFrame] = useState("");
  const [meStatus, setMeStatus] = useState("Online");
  const [mePresence, setMePresence] = useState<
  "online" | "idle" | "dnd" | "offline"
>("online");
const [showPresenceMenu, setShowPresenceMenu] = useState(false);
const [vcMembersByChannel, setVcMembersByChannel] = useState<
  Record<
    string,
    Record<string, { id: string; name: string; image?: string; seenAt: number }>
  >
>({});
const friendNicknames = useFriendNicknames(currentUserId);

useEffect(() => {
  const applyVcUpdate = (detail: any) => {
    const chId = String(detail?.channelId || "");
    const u = detail?.user;
    const uid = String(u?.id || "");
    if (!chId || !uid) return;

    setVcMembersByChannel((prev) => {
      const next = { ...prev };
      const room = { ...(next[chId] || {}) };
      if (detail?.vcAction === "leave") {
        delete room[uid];
      } else {
        room[uid] = {
          id: uid,
          name: String(u?.name || uid),
          image: u?.image || "",
          seenAt: Date.now(),
        };
      }
      next[chId] = room;
      return next;
    });
  };

  const onLocalVc = (e: any) => applyVcUpdate(e?.detail);
  const onStreamEvent = (e: any) => {
    if (e?.type === "leafsty_vc_presence") {
      applyVcUpdate(e);
    }
  };

  window.addEventListener("leafsty:vc-presence", onLocalVc);
  client?.on?.("leafsty_vc_presence", onStreamEvent);

  // Prune stale heartbeats older than 30s
  const prune = window.setInterval(() => {
    const cutoff = Date.now() - 30_000;
    setVcMembersByChannel((prev) => {
      let changed = false;
      const next: typeof prev = {};
      for (const [chId, room] of Object.entries(prev)) {
        const kept: typeof room = {};
        for (const [uid, info] of Object.entries(room)) {
          if (info.seenAt >= cutoff) kept[uid] = info;
          else changed = true;
        }
        next[chId] = kept;
      }
      return changed ? next : prev;
    });
  }, 10_000);

  return () => {
    window.removeEventListener("leafsty:vc-presence", onLocalVc);
    client?.off?.("leafsty_vc_presence", onStreamEvent);
    window.clearInterval(prune);
  };
}, [client]);

const handleChangePresence = async (
  nextStatus: "online" | "idle" | "dnd" | "offline"
) => {
  setMePresence(nextStatus);
  setShowPresenceMenu(false);
  try {
    localStorage.setItem("leafsty_presence", nextStatus);
  } catch {}

  const labels: Record<string, string> = {
    online: "Online",
    idle: "Idle",
    dnd: "Do Not Disturb",
    offline: "Invisible",
  };

  const cu: any = client?.user || {};
  const cc: any = cu.custom || {};
  if (!cc.statusText && !cu.statusText) {
    setMeStatus(labels[nextStatus] || "Online");
  }

  if (client?.user && currentUserId) {
    const nextCustom = {
      ...cc,
      presenceStatus: nextStatus,
    };
    if (client.user.custom) {
      client.user.custom.presenceStatus = nextStatus;
    }
    await client
      .partialUpdateUser({
        id: currentUserId,
        set: {
          presenceStatus: nextStatus,
          custom: nextCustom,
        },
      })
      .catch(() => {});
    window.dispatchEvent(new Event("leafsty:profile-updated"));
  }
};

  useEffect(() => {
    const syncMe = () => {
      const cu = client?.user || {};
      const cc = cu.custom || {};
      setMeName(
        String(cc.displayName || cu.displayName || cu.name || currentUserId || "Member")
      );
      setMeImage(String(cc.image || cu.image || ""));
      setMeFrame(String(cc.equippedAvatarDeco || cu.equippedAvatarDeco || ""));
      setMeStatus(
        String(cc.statusText || cc.status || cu.statusText || cu.status || "Online")
      );
      let savedPresence = "";
      try {
        savedPresence = localStorage.getItem("leafsty_presence") || "";
      } catch {}
      const resolvedPresence = String(
        cc.presenceStatus || cu.presenceStatus || savedPresence || "online"
      ).toLowerCase();
      if (
        resolvedPresence === "online" ||
        resolvedPresence === "idle" ||
        resolvedPresence === "dnd" ||
        resolvedPresence === "offline"
      ) {
        setMePresence(resolvedPresence);
      }
    };
    syncMe();

    const onProfileUpdated = () => syncMe();
    const onOpenMarket = () => setShowShop(true);
    const onOpenGames = () => setShowGames(true);

    window.addEventListener("leafsty:profile-updated", onProfileUpdated);
    window.addEventListener("leafsty:open-market", onOpenMarket);
    window.addEventListener("leafsty:open-games", onOpenGames);
    return () => {
      window.removeEventListener("leafsty:profile-updated", onProfileUpdated);
      window.removeEventListener("leafsty:open-market", onOpenMarket);
      window.removeEventListener("leafsty:open-games", onOpenGames);
    };
  }, [client, currentUserId]);
  const loadChannels = useCallback(async () => {
    if (!client || !currentUserId || !(client as any)?.tokenManager?.token) {
      return;
    }

    try {
      const activeSrvId = String(activeServer?.id || "").trim();
      const activeSrvName = String(activeServer?.name || "").trim();
      const isServerActive = Boolean(activeSrvId || activeSrvName);
      const needUsersFetch = !fetchedUsersRef.current;

      const [apiRes, apiResById, streamChannels, usersRes] = await Promise.all([
        fetch("/api/channel", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "list",
            userId: currentUserId,
            serverId: activeSrvName || null,
          }),
        })
          .then((r) => r.json())
          .catch(() => ({ channels: [] })),
        activeSrvId && activeSrvId !== activeSrvName
          ? fetch("/api/channel", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                action: "list",
                userId: currentUserId,
                serverId: activeSrvId,
              }),
            })
              .then((r) => r.json())
              .catch(() => ({ channels: [] }))
          : Promise.resolve({ channels: [] }),
        (client as any)
          .queryChannels({
            filter_conditions: isServerActive
              ? {
                  $or: [
                    { members: { $in: [currentUserId] } },
                    ...(activeSrvId
                      ? [{ serverId: activeSrvId }, { server: activeSrvId }]
                      : []),
                    ...(activeSrvName
                      ? [{ serverId: activeSrvName }, { server: activeSrvName }]
                      : []),
                  ],
                }
              : {
                  members: { $in: [currentUserId] },
                },
            sort: [{ field: "last_message_at", direction: -1 }],
            watch: true,
            state: true,
            presence: true,
            limit: 80,
            message_limit: 5,
          })
          .catch(() => ({ channels: [] })),
        needUsersFetch
          ? fetch("/api/users")
              .then((r) => (r.ok ? r.json() : { users: [] }))
              .catch(() => ({ users: [] }))
          : Promise.resolve(null),
      ]);

      const dirMap: Record<string, any> = { ...userDir };
      if (usersRes?.users && Array.isArray(usersRes.users)) {
        fetchedUsersRef.current = true;
        for (const u of usersRes.users) {
          if (u?.id) dirMap[String(u.id).toLowerCase()] = u;
        }
        setUserDir(dirMap);
      }

      const rawApiList = [
        ...(Array.isArray(apiRes?.channels) ? apiRes.channels : []),
        ...(Array.isArray(apiResById?.channels) ? apiResById.channels : []),
      ];
      const rawStreamList = Array.isArray(streamChannels)
        ? streamChannels
        : Array.isArray(streamChannels?.channels)
        ? streamChannels.channels
        : [];

      const mergedMap = new Map<string, Channel>();

      for (const item of rawStreamList) {
        const ch = item?.channel
          ? client.channel(
              item.channel.type || "messaging",
              item.channel.id,
              item.channel
            )
          : item;
        const cid = String(ch?.id || "");
        if (!cid) continue;

        if (
          cid.toLowerCase().startsWith("dm-") &&
          Object.keys(ch?.state?.members || {}).length === 0 &&
          ch?.state
        ) {
          const parts = cid.slice(3).split("-").filter(Boolean);
          const membersRecord: Record<string, any> = {};
          for (const part of parts) {
            const uid = part.toLowerCase();
            membersRecord[uid] = {
              user_id: uid,
              user: { id: uid, ...(dirMap[uid] || {}) },
            };
          }
          ch.state.members = membersRecord;
        }
        mergedMap.set(cid, ch);
      }

      for (const item of rawApiList) {
        const chMeta = item?.channel || item;
        const cid = String(chMeta?.id || item?.id || "");
        const ctype = String(chMeta?.type || item?.type || "messaging");
        if (!cid) continue;

        let targetCh: any = mergedMap.get(cid);
        if (!targetCh) {
          const hydrated = client.channel(ctype, cid, chMeta);
          const rawMembers = Array.isArray(item?.members)
            ? item.members
            : Array.isArray(chMeta?.members)
            ? chMeta.members
            : [];

          if (hydrated?.state) {
            const membersRecord: Record<string, any> = {
              ...(hydrated.state.members || {}),
            };
            if (rawMembers.length > 0) {
              for (const m of rawMembers) {
                const uid = String(
                  typeof m === "string"
                    ? m
                    : m?.user?.id || m?.user_id || m?.id || ""
                ).toLowerCase();
                if (!uid) continue;
                const uObj =
                  typeof m === "object" && m?.user
                    ? m.user
                    : dirMap[uid] || { id: uid };
                membersRecord[uid] = {
                  user_id: uid,
                  user: { id: uid, ...dirMap[uid], ...uObj },
                };
              }
            } else if (cid.toLowerCase().startsWith("dm-")) {
              const parts = cid.slice(3).split("-").filter(Boolean);
              for (const part of parts) {
                const uid = part.toLowerCase();
                membersRecord[uid] = {
                  user_id: uid,
                  user: { id: uid, ...(dirMap[uid] || {}) },
                };
              }
            }
            hydrated.state.members = membersRecord;
          }

          mergedMap.set(cid, hydrated);
          targetCh = hydrated;
        }

        if (item?.last_message && targetCh?.state && !targetCh.state.last_message) {
          targetCh.state.last_message = item.last_message;
        }
      }

      setChannels(Array.from(mergedMap.values()));
    } catch (err) {
      console.error("Failed to load channels:", err);
    } finally {
      setLoading(false);
    }
  }, [client, currentUserId, activeServer, userDir]);

    useEffect(() => {
    loadChannels();
    if (!client) return;

    const onRefresh = () => loadChannels();
    client.on?.("message.new", onRefresh);
    client.on?.("notification.message_new", onRefresh);
    client.on?.("notification.added_to_channel", onRefresh);
    client.on?.("channel.created", onRefresh);
    client.on?.("channel.deleted", onRefresh);
    window.addEventListener("leafsty:channels-updated", onRefresh);
    window.addEventListener("leafsty:server-updated", onRefresh);
    const onLocalMsgSent = (e: any) => {
      const sent = e?.detail;
      const targetCid = String(sent?.cid || "").split(":").pop() || "";
      if (!sent || !targetCid) return;
      setChannels((prev) =>
        prev.map((c: any) => {
          if (String(c?.id || "") !== targetCid) return c;
          if (c?.state) {
            c.state.last_message = sent;
            const existing = Array.isArray(c.state.messages) ? c.state.messages : [];
            if (!existing.some((m: any) => String(m?.id) === String(sent.id))) {
              c.state.messages = [...existing, sent];
            }
          }
          return c;
        })
      );
    };
    window.addEventListener("leafsty:message-sent", onLocalMsgSent);    

    return () => {
      client.off?.("message.new", onRefresh);
      client.off?.("notification.message_new", onRefresh);
      client.off?.("notification.added_to_channel", onRefresh);
      client.off?.("channel.created", onRefresh);
      client.off?.("channel.deleted", onRefresh);
      window.removeEventListener("leafsty:channels-updated", onRefresh);
      window.removeEventListener("leafsty:server-updated", onRefresh);
      window.removeEventListener("leafsty:message-sent", onRefresh);
    };
  }, [client, loadChannels]);

  const handleStartDm = async (e: React.FormEvent) => {
    e.preventDefault();
    const target = dmTarget.trim().replace(/^@+/, "").toLowerCase();
    if (!target || !client || !currentUserId || creatingDm) return;
    if (target === currentUserId) {
      setDmError("You cannot start a DM with yourself.");
      return;
    }

    setCreatingDm(true);
    setDmError(null);
    try {
      const sorted = [currentUserId, target].sort();
      const dmId = `dm-${sorted.join("-")}`.slice(0, 60);

      await fetch("/api/channel", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "create",
          channelType: "messaging",
          channelId: dmId,
          userId: currentUserId,
          members: sorted,
        }),
      });

      const ch = client.channel("messaging", dmId, { members: sorted });
      await ch.watch({ state: true });

      setShowNewDm(false);
      setDmTarget("");
      setChannels((prev) =>
        prev.some((c) => c.id === dmId) ? prev : [ch, ...prev]
      );
      setActiveChannel(ch);
    } catch (err: any) {
      setDmError(err?.message || "Could not start DM");
    } finally {
      setCreatingDm(false);
    }
  };

  const openNewServerChannelModal = () => {
    setNewServerChName("");
    setNewServerChKind("text");
    setShowNewServerCh(true);
  };

  const handleCreateServerChannel = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const srvId = String(activeServer?.id || activeServer?.name || "").trim();
    const srvName = String(activeServer?.name || srvId).trim();
    const cleanName = newServerChName
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_-]/g, "-");
    if (!srvId || !client || !cleanName || creatingServerCh) return;

    setCreatingServerCh(true);
    try {
      const slugSrv = srvId.toLowerCase().replace(/[^a-z0-9_-]/g, "-");
      const channelId = `${slugSrv}-${cleanName}-${Date.now().toString(36).slice(-4)}`;
      const isReadOnly =
        newServerChKind === "announcement" || newServerChKind === "rules";

      rememberLeafstyChannelKind(channelId, newServerChKind);

      const newCh: any = client.channel("messaging", channelId, {
        name: cleanName,
        server: srvName,
        serverId: srvId,
        channelKind: newServerChKind,
        readOnly: isReadOnly,
        custom: {
          server: srvName,
          serverId: srvId,
          channelKind: newServerChKind,
          readOnly: isReadOnly,
        },
        members: [currentUserId],
      });
      await newCh.watch({ state: true }).catch(() => {});

      newCh.data = {
        ...(newCh.data || {}),
        name: cleanName,
        channelKind: newServerChKind,
        readOnly: isReadOnly,
        server: srvName,
        serverId: srvId,
        custom: {
          ...(newCh.data?.custom || {}),
          name: cleanName,
          server: srvName,
          serverId: srvId,
          channelKind: newServerChKind,
          readOnly: isReadOnly,
        },
      };

      await fetch("/api/channel", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "create",
          type: "messaging",
          channelType: "messaging",
          id: channelId,
          channelId,
          name: cleanName,
          server: srvName,
          serverId: srvId,
          channelKind: newServerChKind,
          readOnly: isReadOnly,
          userId: currentUserId,
          members: [currentUserId],
        }),
      }).catch(() => {});

      if (activeServer && discordCtx?.updateServer) {
        const prevChs = Array.isArray(activeServer.channels)
          ? activeServer.channels
          : [];
        if (!prevChs.some((c: any) => String(c?.id) === channelId)) {
          discordCtx.updateServer({
            ...activeServer,
            channels: [
              ...prevChs,
              {
                id: channelId,
                name: cleanName,
                kind: newServerChKind,
                readOnly: isReadOnly,
              },
            ],
          });
        }
      }

      setShowNewServerCh(false);
      setNewServerChName("");
      setChannels((prev) =>
        prev.some((c) => String(c?.id) === channelId) ? prev : [...prev, newCh]
      );
      setActiveChannel(newCh);
      window.dispatchEvent(new Event("leafsty:channels-updated"));
      window.dispatchEvent(new Event("leafsty:server-updated"));
    } finally {
      setCreatingServerCh(false);
    }
  };
  const handleCreateGroupDm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!client || !currentUserId || creatingGroupDm) return;
    const extraMembers = groupDmMembers
      .split(/[\s,]+/)
      .map((m) => m.trim().replace(/^@+/, "").toLowerCase())
      .filter((m) => m && m !== currentUserId);

    const allMembers = Array.from(new Set([currentUserId, ...extraMembers]));
    if (allMembers.length < 2) return;

    setCreatingGroupDm(true);
    try {
      const gdmId = `gdm-${Date.now().toString(36)}-${Math.random()
        .toString(36)
        .slice(2, 6)}`;
      const cleanTitle = groupDmName.trim() || "Leafsty Group";

      await fetch("/api/channel", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "create",
          channelType: "messaging",
          channelId: gdmId,
          userId: currentUserId,
          members: allMembers,
          name: cleanTitle,
          image: groupDmImage || undefined,
        }),
      });

      const ch = client.channel("messaging", gdmId, {
        name: cleanTitle,
        image: groupDmImage || undefined,
        isGroupDm: true,
        members: allMembers,
      } as any);
      await ch.watch({ state: true });

      setShowGroupDm(false);
      setGroupDmName("");
      setGroupDmMembers("");
      setGroupDmImage("");
      setChannels((prev) => [ch, ...prev]);
      setActiveChannel(ch);
    } finally {
      setCreatingGroupDm(false);
    }
  };

  const getChannelDisplayName = useCallback(
    (ch: any, isSrv: boolean) => {
      const d: any = ch?.data || {};
      const c: any = d.custom || {};
      const cid = String(ch?.id || "");

      if (isSrv) {
        const explicit = String(d.name || c.name || "").trim();
        if (explicit && !explicit.startsWith("srv-")) return explicit;

        const srvSlug = String(
          activeServer?.id || activeServer?.name || d.serverId || d.server || ""
        )
          .trim()
          .toLowerCase()
          .replace(/[^a-z0-9_-]+/g, "-");

        let cleaned = cid;
        if (srvSlug && cleaned.toLowerCase().startsWith(`srv-${srvSlug}-`)) {
          cleaned = cleaned.slice(`srv-${srvSlug}-`.length);
        } else if (srvSlug && cleaned.toLowerCase().startsWith(`${srvSlug}-`)) {
          cleaned = cleaned.slice(`${srvSlug}-`.length);
        } else if (cleaned.toLowerCase().startsWith("srv-")) {
          cleaned = cleaned.replace(/^srv-[a-z0-9_-]+?-/, "");
        }
        cleaned = cleaned.replace(/-[a-z0-9]{3,5}$/i, "");
        return cleaned || "general";
      }

      const membersList = Object.values(ch?.state?.members || {});
      const isGroup =
        cid.startsWith("gdm-") ||
        Boolean(d.isGroupDm || c.isGroupDm) ||
        membersList.length > 2;

      if (isGroup && (d.name || c.name)) {
        return String(d.name || c.name);
      }

      const others = membersList.filter(
        (m: any) =>
          String(m?.user?.id || m?.user_id || "").toLowerCase() !== currentUserId
      );

      if (isGroup) {
        const names = others
          .map((m: any) => {
            const uid = String(m?.user?.id || m?.user_id || "").toLowerCase();
            const dir = userDir[uid] || {};
            return (
              m?.user?.displayName ||
              m?.user?.name ||
              dir.displayName ||
              dir.name ||
              uid
            );
          })
          .filter(Boolean);
        return names.length > 0 ? names.join(", ") : "Group Chat";
      }

      const peer: any = others[0];
      let peerId = String(peer?.user?.id || peer?.user_id || "").toLowerCase();

      if (!peerId && cid.toLowerCase().startsWith("dm-")) {
        const rest = cid.slice(3);
        const meLower = currentUserId.toLowerCase();
        if (rest.toLowerCase().startsWith(`${meLower}-`)) {
          peerId = rest.slice(meLower.length + 1).toLowerCase();
        } else if (rest.toLowerCase().endsWith(`-${meLower}`)) {
          peerId = rest.slice(0, -(meLower.length + 1)).toLowerCase();
        } else {
          peerId =
            rest
              .split("-")
              .find((part) => part && part.toLowerCase() !== meLower) || "";
        }
      }

      const dir = userDir[peerId] || {};
      return String(
        friendNicknames[peerId] ||
          peer?.user?.displayName ||
          peer?.user?.name ||
          dir.displayName ||
          dir.name ||
          peerId ||
          (d.name && !String(d.name).startsWith("dm-") ? d.name : "") ||
          "Direct Message"
      );   
    },
    [currentUserId, userDir, activeServer, friendNicknames]
  );

  const { activeList, pendingRequests } = useMemo(() => {
    const active: any[] = [];
    const pending: any[] = [];
    const q = search.trim().toLowerCase();

    const activeSrvId = String(activeServer?.id || "").trim().toLowerCase();
    const activeSrvName = String(activeServer?.name || "").trim().toLowerCase();
    const activeSrvSlug = (activeSrvId || activeSrvName).replace(
      /[^a-z0-9_-]/g,
      "-"
    );

    for (const ch of channels) {
      const d: any = ch?.data || {};
      const c: any = d.custom || {};
      const rawId = String(ch?.id || "");
      const rawIdLower = rawId.toLowerCase();
      const chServerKey = String(
        d.server ||
          d.serverId ||
          c.server ||
          c.serverId ||
          (rawIdLower.startsWith("leafsty-leafers-") ? "leafsty-leafers" : "")
      ).trim();

      if (activeSrvId || activeSrvName) {
        if (
          rawIdLower.startsWith("dm-") ||
          rawIdLower.startsWith("gdm-") ||
          Boolean(d.isGroupDm)
        ) {
          continue;
        }
        const chSrvLower = chServerKey.toLowerCase();
        const matchesServer =
          (activeSrvId && chSrvLower === activeSrvId) ||
          (activeSrvName && chSrvLower === activeSrvName) ||
          (activeSrvId && rawIdLower.startsWith(`${activeSrvId}-`)) ||
          (activeSrvSlug && rawIdLower.startsWith(`${activeSrvSlug}-`)) ||
          (activeSrvSlug && rawIdLower.startsWith(`srv-${activeSrvSlug}-`));

        if (!matchesServer) continue;
        const rankedActive = q
        ? fuzzyFilterAndSort(active, q, (ch) => [
            getChannelDisplayName(ch, Boolean(activeSrvId || activeSrvName)),
            String(ch?.id || ""),
          ])
        : active;
  
      return { activeList: rankedActive, pendingRequests: pending };  
        continue;
      }

      if (chServerKey || rawIdLower.startsWith("srv-")) continue;

      const invStatus = String(
        d.invite_status || c.invite_status || "accepted"
      );
      const invitedBy = String(
        d.invited_by || c.invited_by || ""
      ).toLowerCase();

      if (
        invStatus === "pending" &&
        invitedBy &&
        invitedBy !== currentUserId
      ) {
        pending.push(ch);
        continue;
      }

      if (!q || getChannelDisplayName(ch, false).toLowerCase().includes(q)) {
        active.push(ch);
      }
    }

    return { activeList: active, pendingRequests: pending };
  }, [channels, activeServer, search, currentUserId, getChannelDisplayName]);
  const handleSelectChannel = async (ch: any) => {
    if (!ch || !client) return;
    const cid = String(ch?.id || "");
    const ctype = String(ch?.type || "messaging");
    const preservedKind = getLeafstyChannelKind(ch);
    rememberLeafstyChannelKind(cid, preservedKind);

    const liveChannel = client.channel(ctype, cid);
    if (activeServer && currentUserId) {
      await (liveChannel as any)
        .addMembers({ members: [currentUserId] })
        .catch(() => {});
    }
    await liveChannel.watch({ state: true }).catch(() => {});
    if (liveChannel.data) {
      const ld = liveChannel.data as any;
      ld.channelKind = preservedKind;
      if (cid.toLowerCase().startsWith("leafsty-leafers-") || activeServer) {
        ld.server = activeServer?.name || "Leafsty Leafers";
        ld.serverId = activeServer?.id || "leafsty-leafers";
      }
      ld.custom = {
        ...(ld.custom || {}),
        channelKind: preservedKind,
        ...(cid.toLowerCase().startsWith("leafsty-leafers-") || activeServer
          ? {
              server: activeServer?.name || "Leafsty Leafers",
              serverId: activeServer?.id || "leafsty-leafers",
            }
          : {}),
      };
    }
    await liveChannel.markRead?.().catch(() => {});
    setActiveChannel(liveChannel);
    window.dispatchEvent(
      new CustomEvent("leafsty:channel-read", { detail: { id: cid } })
    );
  };
  const handleSelectPresence = async (nextStatus: LeafstyPresence) => {
    setMePresence(nextStatus);
    const cu: any = client?.user || {};
    const cc: any = cu.custom || {};
    if (!cc.statusText && !cu.statusText) {
      setMeStatus(PRESENCE_META[nextStatus].label);
    }
    await setStoredPresence(nextStatus, currentUserId, true);
    if (client?.partialUpdateUser && currentUserId) {
      await client
        .partialUpdateUser({
          id: currentUserId,
          set: {
            leafstyStatus: nextStatus,
            presenceStatus: nextStatus,
            custom: {
              ...cc,
              leafstyStatus: nextStatus,
              presenceStatus: nextStatus,
            },
          },
        })
        .catch(() => {});
    }
  };
  useEffect(() => {
    if (!client || !currentUserId) return;
    const initial = getStoredPresence();
    setMePresence(initial);
    setStoredPresence(initial, currentUserId, false);
  }, [client, currentUserId]);    

  const handleDeleteChannel = async (e: React.MouseEvent, ch: any) => {
    e.stopPropagation();
    const cid = String(ch?.id || "");
    if (!cid) return;
    const label = getChannelDisplayName(ch, Boolean(activeServer));
    const ok = await leafstyConfirm({
      title: activeServer ? "Delete Channel" : "Close Conversation",
      danger: true,
      message: activeServer
        ? `Delete #${label}?`
        : `Remove ${label} from your Direct Messages?`,
    });
    if (!ok) return;

    await ch?.hide?.().catch(() => {});
    if (activeServer) {
      await fetch("/api/channel", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "delete",
          id: cid,
          channelId: cid,
          userId: currentUserId,
        }),
      }).catch(() => {});
    }
    setChannels((prev) => prev.filter((item) => String(item?.id) !== cid));
    if (String(activeChannel?.id || "") === cid) {
      setActiveChannel(null);
    }
  };

  const isServerView = Boolean(activeServer);

  return (
    <div className="w-64 bg-[#081914] border-r border-emerald-500/15 flex flex-col h-full min-h-0 select-none shrink-0">
      <div className="h-14 px-3.5 border-b border-emerald-500/15 flex items-center justify-between gap-2 shrink-0">
        {isServerView ? (
          <>
            <button
              type="button"
              onClick={() => discordCtx?.setSettingsServer?.(activeServer)}
              className="flex-1 min-w-0 text-left font-extrabold text-sm text-white truncate hover:text-emerald-300 transition cursor-pointer"
            >
              {activeServer.name}
            </button>
            <button
              type="button"
              onClick={() => discordCtx?.setSettingsServer?.(activeServer)}
              title="Server Settings"
              className="p-1.5 rounded-xl bg-[#0d261e] hover:bg-emerald-500/20 text-emerald-300 hover:text-white transition cursor-pointer"
            >
              <Settings className="w-4 h-4" />
            </button>
          </>
        ) : (
          <div className="relative w-full">
            <Search className="w-3.5 h-3.5 text-emerald-400/60 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Find or start a conversation"
              className="w-full pl-8 pr-3 py-1.5 rounded-xl bg-[#061410] border border-emerald-500/20 text-xs text-emerald-50 placeholder:text-emerald-300/45 focus:outline-none focus:border-emerald-400"
            />
          </div>
        )}
      </div>

      {!isServerView && (
        <div className="px-2.5 py-2 space-y-1 border-b border-emerald-500/15">
          <button
            type="button"
            onClick={() => setActiveChannel(null)}
            className={`w-full flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-extrabold transition cursor-pointer ${
              !activeChannel
                ? "bg-emerald-500/20 text-white border border-emerald-400/30"
                : "text-emerald-200/80 hover:bg-emerald-500/10 hover:text-white"
            }`}
          >
            <Users className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>Friends</span>
          </button>

          <button
            type="button"
            onClick={() => setShowShop(true)}
            className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-extrabold text-emerald-200/80 hover:bg-emerald-500/10 hover:text-white transition cursor-pointer"
          >
            <span className="flex items-center gap-3">
              <Store className="w-4 h-4 text-amber-400 shrink-0" />
              <span>Leafs Market</span>
            </span>
            <span className="px-1.5 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/30 text-[9px] font-black text-emerald-300">
              SHOP
            </span>
          </button>

          <button
            type="button"
            onClick={() => setShowGames(true)}
            className="w-full flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-extrabold text-emerald-200/80 hover:bg-emerald-500/10 hover:text-white transition cursor-pointer"
          >
            <Gamepad2 className="w-4 h-4 text-sky-400 shrink-0" />
            <span>Leafsty Arcade</span>
          </button>
        </div>
      )}
      <div className="flex-1 overflow-y-auto p-2.5 space-y-3">
        {!isServerView && pendingRequests.length > 0 && (
          <div className="p-2.5 rounded-2xl bg-amber-500/10 border border-amber-400/25 space-y-2">
            <div className="flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider text-amber-300">
              <Inbox className="w-3.5 h-3.5" />
              <span>Message Requests ({pendingRequests.length})</span>
            </div>
            {pendingRequests.map((reqCh: any) => {
              const reqLabel = getChannelDisplayName(reqCh, false);
              return (
                <div
                  key={reqCh.id}
                  className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-[#061410]"
                >
                  <span className="text-xs font-bold text-white truncate">
                    {reqLabel}
                  </span>
                  <button
                    type="button"
                    onClick={async () => {
                      await fetch("/api/channel", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({
                          action: "accept",
                          channelType: reqCh.type || "messaging",
                          channelId: reqCh.id,
                          userId: currentUserId,
                        }),
                      }).catch(() => {});
                      loadChannels();
                      handleSelectChannel(reqCh);
                    }}
                    className="px-2 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[10px] font-extrabold inline-flex items-center gap-1 cursor-pointer shrink-0"
                  >
                    <Check className="w-3 h-3" />
                    <span>Accept</span>
                  </button>
                </div>
              );
            })}
          </div>
        )}

        <div className="space-y-1">
          <div className="px-2 flex items-center justify-between">
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-400/75">
              {isServerView ? "Server Channels" : "Direct Messages"}
            </span>
            <div className="flex items-center gap-1">
              {!isServerView && (
                <button
                  type="button"
                  onClick={() => setShowGroupDm(true)}
                  title="New Group DM"
                  className="p-1 rounded-lg text-emerald-300/75 hover:bg-emerald-500/15 hover:text-white transition cursor-pointer"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                </button>
              )}
              <button
                type="button"
                onClick={() =>
                  isServerView
                    ? openNewServerChannelModal()
                    : setShowNewDm(true)
                }
                title={isServerView ? "Create Channel" : "New Direct Message"}
                className="p-1 rounded-lg text-emerald-300/75 hover:bg-emerald-500/15 hover:text-white transition cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
          {loading && activeList.length === 0 ? (
            <div className="px-3 py-6 text-center text-xs text-emerald-300/55">
              Loading channels...
            </div>
          ) : activeList.length === 0 ? (
            <div className="px-3 py-6 text-center text-xs text-emerald-300/55">
              {isServerView
                ? "No channels yet. Click + to create one!"
                : "No conversations yet."}
            </div>
          ) : (
            activeList.map((ch: any) => {
              const cid = String(ch?.id || "");
              const isSelected = String(activeChannel?.id || "") === cid;
              const label = getChannelDisplayName(ch, isServerView);
              const kind = getLeafstyChannelKind(ch);
              const preview = getLastMessagePreview(ch, currentUserId);
              const d: any = ch?.data || {};
              const isGroup =
                cid.startsWith("gdm-") ||
                Boolean(d.isGroupDm) ||
                Object.keys(ch?.state?.members || {}).length > 2;

              let unread = 0;
              try {
                unread =
                  typeof ch.countUnread === "function" ? ch.countUnread() : 0;
              } catch {}

              const membersList = Object.values(ch?.state?.members || {});
              const peerEntry: any = membersList.find(
                (m: any) =>
                  String(m?.user?.id || m?.user_id || "").toLowerCase() !==
                  currentUserId
              );
              const peerId = String(
                peerEntry?.user?.id || peerEntry?.user_id || ""
              ).toLowerCase();
              const dir = userDir[peerId] || {};
              const peerImage =
                peerEntry?.user?.image || dir.image || d.image || "";
              const peerFrame =
                peerEntry?.user?.equippedAvatarDeco ||
                peerEntry?.user?.custom?.equippedAvatarDeco ||
                dir.equippedAvatarDeco ||
                dir.custom?.equippedAvatarDeco ||
                "";
                const peerOnline = Boolean(peerEntry?.user?.online || dir.online);
                const peerPresence = String(
                  peerEntry?.user?.presence_status ||
                    peerEntry?.user?.custom?.presenceStatus ||
                    dir.presence_status ||
                    (peerOnline ? "online" : "offline" )
                );  

              return (
                <div
                  key={cid}
                  onClick={() => handleSelectChannel(ch)}
                  className={`group px-2.5 py-2 rounded-xl flex items-center justify-between gap-2 transition cursor-pointer ${
                    isSelected
                      ? "bg-emerald-500/20 border border-emerald-400/30 text-white"
                      : "hover:bg-emerald-500/10 text-emerald-100/85"
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    {isServerView ? (
                      kind === "voice" ? (
                        <div className="w-7 h-7 rounded-lg bg-emerald-500/20 text-emerald-300 flex items-center justify-center shrink-0">
                          <Volume2 className="w-4 h-4" />
                        </div>
                      ) : kind === "announcement" ? (
                        <div className="w-7 h-7 rounded-lg bg-amber-500/15 text-amber-300 flex items-center justify-center shrink-0">
                          <Megaphone className="w-4 h-4" />
                        </div>
                      ) : kind === "rules" ? (
                        <div className="w-7 h-7 rounded-lg bg-purple-500/15 text-purple-300 flex items-center justify-center shrink-0">
                          <ScrollText className="w-4 h-4" />
                        </div>
                      ) : kind === "forum" ? (
                        <div className="w-7 h-7 rounded-lg bg-sky-500/15 text-sky-300 flex items-center justify-center shrink-0">
                          <MessageSquareText className="w-4 h-4" />
                        </div>
                      ) : (
                        <div className="w-7 h-7 rounded-lg bg-emerald-500/15 text-emerald-300 flex items-center justify-center shrink-0">
                          <Hash className="w-4 h-4" />
                        </div>
                      )
                    ) : isGroup ? (
                      <div className="w-8 h-8 rounded-full bg-emerald-600/30 border border-emerald-400/30 text-emerald-200 flex items-center justify-center shrink-0">
                        <Users className="w-4 h-4" />
                      </div>
                    ) : (
                      <LeafstyAvatarWithStatus
  name={label}
  image={peerImage}
  frameUrl={peerFrame}
  status={resolveUserPresence({ ...dir, ...(peerEntry?.user || {}) })}
  sizeClass="w-8 h-8"
  textClass="text-xs"
  dotRingColor="#081914"
/>
                    )}

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1.5">
                        <div className="text-xs font-extrabold truncate">
                          {label}
                        </div>
                        {preview?.timeLabel && (
                          <span className="text-[10px] font-semibold text-emerald-300/50 shrink-0">
                            {preview.timeLabel}
                          </span>
                        )}
                      </div>

                      <div className="text-[10px] text-emerald-300/65 truncate flex items-center gap-1">
                        {preview?.snippet ? (
                          <span className="truncate">{preview.snippet}</span>
                        ) : isServerView ? (
                          <span>
                            {kind === "voice"
                              ? "Voice & Screen Share"
                              : kind === "announcement"
                              ? "Announcements · Read-only"
                              : kind === "rules"
                              ? "Server Rules"
                              : kind === "forum"
                              ? "Forum Board"
                              : "Text Channel"}
                          </span>
                        ) : (
                          <>
                            <Lock className="w-2.5 h-2.5 text-emerald-400/75 shrink-0" />
                            <span>{isGroup ? "Group DM" : "Encrypted DM"}</span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    {unread > 0 && !isSelected && (
                      <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-red-500 text-[10px] font-black text-white flex items-center justify-center">
                        {unread > 99 ? "99+" : unread}
                      </span>
                    )}
                    {cid !== "leafsty-leafers-general" && (
                      <button
                        type="button"
                        onClick={(e) => handleDeleteChannel(e, ch)}
                        title={isServerView ? "Delete Channel" : "Close DM"}
                        className="opacity-0 group-hover:opacity-100 p-1 rounded-lg text-emerald-300/60 hover:text-red-400 hover:bg-red-500/15 transition cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                    {kind === "voice" &&
  Object.values(vcMembersByChannel[String(ch.id)] || {}).length > 0 && (
    <div className="pl-6 pr-2 py-1 space-y-1">
      {Object.values(vcMembersByChannel[String(ch.id)] || {}).map((vm) => (
        <div
          key={vm.id}
          className="flex items-center gap-2 px-2 py-1 rounded-lg bg-emerald-500/10 text-emerald-100 text-[11px] font-bold"
        >
          <div className="w-5 h-5 rounded-full bg-emerald-600 text-white text-[9px] font-black flex items-center justify-center overflow-hidden ring-1 ring-emerald-400/50 shrink-0">
            {vm.image ? (
              <img
                src={vm.image}
                alt={vm.name}
                className="w-full h-full object-cover"
              />
            ) : (
              vm.name.charAt(0).toUpperCase()
            )}
          </div>
          <span className="truncate flex-1">{vm.name}</span>
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0" />
        </div>
      ))}
    </div>
  )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      <div className="relative p-2.5 bg-[#061410] border-t border-emerald-500/15 flex items-center justify-between gap-2 shrink-0">
      {showPresenceMenu && (
          <div className="absolute bottom-full left-2.5 mb-2 z-50">
            <LeafstyStatusPicker
              current={mePresence}
              onSelect={async (nextStatus) => {
                setMePresence(nextStatus);
                const cu: any = client?.user || {};
                const cc: any = cu.custom || {};
                if (!cc.statusText && !cu.statusText) {
                  setMeStatus(PRESENCE_META[nextStatus].label);
                }
                await setStoredPresence(nextStatus, currentUserId, true);
              }}
              onClose={() => setShowPresenceMenu(false)}
            />
          </div>
        )}

        <button
          type="button"
          onClick={() => setShowPresenceMenu((v) => !v)}
          className="flex items-center gap-2 min-w-0 flex-1 text-left p-1 rounded-xl hover:bg-emerald-500/10 transition cursor-pointer"
        >
         <LeafstyAvatarWithStatus
  name={meName || currentUserId}
  image={meImage}
  frameUrl={meFrame}
  status={mePresence}
  sizeClass="w-8 h-8"
  textClass="text-xs"
  dotRingColor="#061410"
/>
          <div className="min-w-0">
            <div className="text-xs font-extrabold text-white truncate">
              {meName || currentUserId}
            </div>
            <div className="text-[10px] text-emerald-300/65 truncate">
              {meStatus}
            </div>
          </div>
        </button>

        <div className="flex items-center gap-1 shrink-0">
          <LeafsWalletButton currentUserId={currentUserId} />
          <button
            type="button"
            onClick={() =>
              window.dispatchEvent(new Event("leafsty:open-settings"))
            }
            title="User Settings"
            className="p-1.5 rounded-xl bg-[#0d261e] hover:bg-emerald-500/20 text-emerald-200 hover:text-white transition cursor-pointer"
          >
            <Settings className="w-4 h-4" />
          </button>
        </div>
      </div>

      {showNewServerCh && (
        <div
          onClick={() => setShowNewServerCh(false)}
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleCreateServerChannel}
            className="w-full max-w-sm rounded-2xl bg-[#081914] border border-emerald-500/25 p-5 text-emerald-50 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-white">
                Create Server Channel
              </h3>
              <button
                type="button"
                onClick={() => setShowNewServerCh(false)}
                className="p-1 rounded-lg text-emerald-300/70 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              {(
                [
                  { id: "text", label: "# Text Chat" },
                  { id: "voice", label: "🔊 Voice Room" },
                  { id: "announcement", label: "📢 Announcements" },
                  { id: "rules", label: "📜 Rules" },
                  { id: "forum", label: "💬 Forum Board" },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setNewServerChKind(opt.id)}
                  className={`px-3 py-2 rounded-xl text-xs font-extrabold text-left border transition cursor-pointer ${
                    newServerChKind === opt.id
                      ? "bg-emerald-600/30 border-emerald-400 text-white"
                      : "bg-[#0d261e] border-emerald-500/20 text-emerald-200/75"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-emerald-300/75 mb-1">
                Channel Name
              </label>
              <input
                type="text"
                value={newServerChName}
                onChange={(e) => setNewServerChName(e.target.value)}
                placeholder="e.g. lounge, announcements, ideas"
                autoFocus
                className="w-full px-3 py-2 rounded-xl bg-[#0d261e] border border-emerald-500/25 text-sm text-emerald-50 placeholder:text-emerald-300/40 focus:outline-none focus:border-emerald-400"
              />
            </div>

            <button
              type="submit"
              disabled={creatingServerCh || !newServerChName.trim()}
              className="w-full py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-45 text-white font-extrabold text-xs transition cursor-pointer"
            >
              {creatingServerCh ? "Creating..." : "Create Channel"}
            </button>
          </form>
        </div>
      )}
      {showNewDm && (
        <div
          onClick={() => setShowNewDm(false)}
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleStartDm}
            className="w-full max-w-sm rounded-2xl bg-[#081914] border border-emerald-500/25 p-5 text-emerald-50 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-white">
                Start Direct Message
              </h3>
              <button
                type="button"
                onClick={() => setShowNewDm(false)}
                className="p-1 rounded-lg text-emerald-300/70 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <input
              type="text"
              value={dmTarget}
              onChange={(e) => setDmTarget(e.target.value)}
              placeholder="Enter username (e.g. leafygreen)"
              autoFocus
              className="w-full px-3 py-2 rounded-xl bg-[#0d261e] border border-emerald-500/25 text-sm text-emerald-50 placeholder:text-emerald-300/40 focus:outline-none focus:border-emerald-400"
            />

            {dmError && (
              <div className="text-xs text-red-400 font-bold">{dmError}</div>
            )}

            <button
              type="submit"
              disabled={creatingDm || !dmTarget.trim()}
              className="w-full py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-45 text-white font-extrabold text-xs transition cursor-pointer"
            >
              {creatingDm ? "Opening..." : "Message User"}
            </button>
          </form>
        </div>
      )}

      {showGroupDm && (
        <div
          onClick={() => setShowGroupDm(false)}
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleCreateGroupDm}
            className="w-full max-w-sm rounded-2xl bg-[#081914] border border-emerald-500/25 p-5 text-emerald-50 shadow-2xl space-y-3.5"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-white">
                Create Group DM
              </h3>
              <button
                type="button"
                onClick={() => setShowGroupDm(false)}
                className="p-1 rounded-lg text-emerald-300/70 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <input
              type="text"
              value={groupDmName}
              onChange={(e) => setGroupDmName(e.target.value)}
              placeholder="Group name (e.g. Squad Chat)"
              className="w-full px-3 py-2 rounded-xl bg-[#0d261e] border border-emerald-500/25 text-xs text-emerald-50 placeholder:text-emerald-300/40 focus:outline-none focus:border-emerald-400"
            />

            <input
              type="text"
              value={groupDmMembers}
              onChange={(e) => setGroupDmMembers(e.target.value)}
              placeholder="Usernames separated by commas"
              required
              className="w-full px-3 py-2 rounded-xl bg-[#0d261e] border border-emerald-500/25 text-xs text-emerald-50 placeholder:text-emerald-300/40 focus:outline-none focus:border-emerald-400"
            />

            <input
              type="file"
              accept="image/*"
              onChange={async (e) => {
                const f = e.target.files?.item(0);
                if (!f) return;
                const url = await uploadFileToVercelBlob(f).catch(() => "");
                if (url) setGroupDmImage(url);
              }}
              className="w-full text-[11px] text-emerald-300/75"
            />

            <button
              type="submit"
              disabled={creatingGroupDm || !groupDmMembers.trim()}
              className="w-full py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-45 text-white font-extrabold text-xs transition cursor-pointer"
            >
              {creatingGroupDm ? "Creating..." : "Create Group DM"}
            </button>
          </form>
        </div>
      )}

      {showShop && (
        <LeafstyShopModal
          isOpen={showShop}
          onClose={() => setShowShop(false)}
          currentUserId={currentUserId}
        />
      )}

      {showGames && (
        <div
          onClick={() => setShowGames(false)}
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div onClick={(e) => e.stopPropagation()}>
            <LeafstyGamesModal
              onClose={() => setShowGames(false)}
              onShareResult={async (summaryText: string) => {
                if (activeChannel) {
                  await activeChannel
                    .sendMessage({ text: summaryText })
                    .catch(() => {});
                }
              }}
            />
         </div>
        </div>
      )}
    </div>
  );
}
