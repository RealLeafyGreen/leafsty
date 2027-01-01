"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import InstallAppButton from "./InstallAppButton";
import LeafstyModPanel from "./LeafstyModPanel";
import { Channel, useChatContext } from "stream-chat-react";
import SleepCurfewOverlay from "./SleepCurfewOverlay";
import { registerRuntimeMods, isLeafstyAdmin } from "../lib/admins";
import ServerForumView from "./ServerForumView";
import FriendsHomeView from "./FriendsHomeView";
import NewYearCountdownPill from "./NewYearCountdownPill";
import {
  LeafstyAvatarWithStatus,
  LeafstyStatusPicker,
  PRESENCE_META,
  getStoredPresence,
  setStoredPresence,
  resolveUserPresence,
} from "./LeafstyStatusBadge";
import { applyLeafstyFont, getActiveFont } from "@/lib/customFonts";
import DmSettingsModal from "./DmSettingsModal";
import LeafsWalletButton from "./LeafsWalletButton";
import RejoinCallPrompt, {
  saveRejoinCallSession,
} from "./RejoinCallPrompt";
import ServerList from "./ServerList";
import ServerVoiceRoom from "./ServerVoiceRoom";
import CustomChannelList from "./CustomChannelList";
import LeafstyDialogHost from "./LeafstyDialog";
import LeafstyNewsModal from "./LeafstyNewsModal";
import CustomMessage, { ReplyTarget } from "./MessageList/CustomMessage/CustomMessage";
import CustomMessageComposer from "./MessageList/MessageComposer/MessageComposer";
import UserContextMenu, { ContextTargetUser } from "./UserContextMenu";
import UserProfilePopover, { LeafstyProfileUser } from "./UserProfilePopover";
import UserSettingsModal from "./UserSettingsModal";
import CreateServerForm from "./CreateServerForm";
import LeafstyCallStage from "./LeafstyCallStage";
import LeafstyTerminal from "./LeafstyTerminal";
import IncomingCallBanner, { IncomingCallAlert } from "./IncomingCallBanner";
import { useDiscordContext } from "../types/DiscordContext";
import LeafstyShopModal from "./LeafstyShopModal";
import LeafstyGamesModal from "./LeafstyGamesModal";
import {
  AtSign,
  Hash,
  Lock,
  Menu,
  Phone,
  Search,
  Settings,
  Store,
  Terminal,
  UserPlus,
  Users,
  Video,
  X,
  Newspaper,
  Megaphone,
  ScrollText,
  MessageSquareText,
  Compass,
  Volume2,
  ChevronsDown,
  UploadCloud,
  ShieldAlert,
} from "lucide-react";
import { useFriendNicknames } from "@/lib/friendNicknames";
import QuickSwitcherModal from "./QuickSwitcherModal";

function parseLeafstyDate(rawDate: any): Date | null {
  if (rawDate === undefined || rawDate === null || rawDate === "") return null;
  if (rawDate instanceof Date) {
    return Number.isNaN(rawDate.getTime()) ? null : rawDate;
  }
  if (typeof rawDate === "object") {
    const inner =
      rawDate.created_at ??
      rawDate.createdAt ??
      rawDate.seconds ??
      rawDate.$date ??
      "";
    return parseLeafstyDate(inner);
  }
  const str = String(rawDate).trim();
  const asNum = Number(str);
  if (!Number.isNaN(asNum) && str !== "") {
    let ms = asNum;
    if (ms > 1e16) ms = Math.floor(ms / 1e6);
    else if (ms > 1e13) ms = Math.floor(ms / 1e3);
    else if (ms < 1e11) ms = ms * 1000;
    const d = new Date(ms);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  const d = new Date(str);
  return Number.isNaN(d.getTime()) ? null : d;
}

export default function MyChat() {
  const { client } = useChatContext() as any;
  const discordCtx = useDiscordContext() as any;
  const activeChannel = discordCtx?.activeChannel || null;
  const activeServer =
    discordCtx?.activeServer ||
    discordCtx?.server ||
    discordCtx?.selectedServer ||
    null;

  const [replyTo, setReplyTo] = useState<ReplyTarget | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [showMembers, setShowMembers] = useState(true);
  const [showTerminal, setShowTerminal] = useState(false);
  const [localMessages, setLocalMessages] = useState<any[]>([]);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [showDmSettings, setShowDmSettings] = useState(false);
  const [hasMoreHistory, setHasMoreHistory] = useState(true);
  const feedScrollRef = useRef<HTMLDivElement | null>(null);
  const [showJumpLatest, setShowJumpLatest] = useState(false);
  const [newBelowCount, setNewBelowCount] = useState(0);
  const [isDraggingFiles, setIsDraggingFiles] = useState(false);
  const dragDepthRef = useRef(0);
  const [typingUsers, setTypingUsers] = useState<Record<string, string>>({});
  const [activeCall, setActiveCall] = useState<{
    channel: any;
    video: boolean;
    roomLabel: string;
    peerName?: string;
    peerImage?: string;
  } | null>(null);
  const [callMinimized, setCallMinimized] = useState(false);
  const [targetUserMenu, setTargetUserMenu] = useState<{
    user: ContextTargetUser;
    position: { x: number; y: number };
  } | null>(null);
  const [msgMenu, setMsgMenu] = useState<{
    x: number;
    y: number;
    msg: any;
  } | null>(null);
  const [profileUser, setProfileUser] = useState<LeafstyProfileUser | null>(null);
  const [showSettings, setShowSettings] = useState(false);
  const [settingsInitialTab, setSettingsInitialTab] = useState<
    | "account"
    | "profile"
    | "security"
    | "appearance"
    | "voice"
    | "leaderboard"
    | "marketplace"
    | "privacy"
    | "keybinds"
    | "developer"
  >("account");
  const [showNews, setShowNews] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [showCreateServerModal, setShowCreateServerModal] = useState(false);
  const [showShop, setShowShop] = useState(false);
  const [showModPanel, setShowModPanel] = useState(false);
  const [readTick, setReadTick] = useState(0);
  const [firstUnreadMsgId, setFirstUnreadMsgId] = useState<string | null>(null);
  const [unreadCountSnapshot, setUnreadCountSnapshot] = useState<number>(0);

  useEffect(() => {
    if (!activeChannel) return;
    activeChannel.markRead?.().catch(() => {});

    const onReadUpdated = () => setReadTick((t) => t + 1);
    activeChannel.on?.("message.read", onReadUpdated);
    client?.on?.("message.read", onReadUpdated);

    return () => {
      activeChannel.off?.("message.read", onReadUpdated);
      client?.off?.("message.read", onReadUpdated);
    };
  }, [activeChannel, client]);
  useEffect(() => {
    if (!activeChannel) {
      setFirstUnreadMsgId(null);
      setUnreadCountSnapshot(0);
      return;
    }

    const meRead = activeChannel.state?.read?.[currentUserId];
    const lastReadMs = parseLeafstyDate(meRead?.last_read)?.getTime() || 0;
    const msgs: any[] = activeChannel.state?.messages || [];
    const meLower = currentUserId.toLowerCase();

    if (lastReadMs > 0 && msgs.length > 0) {
      const unreadMsgs = msgs.filter((m: any) => {
        const senderId = String(m?.user?.id || "").toLowerCase();
        if (!senderId || senderId === meLower) return false;
        const mMs =
          parseLeafstyDate(m?.created_at ?? m?.createdAt)?.getTime() || 0;
        return mMs > lastReadMs;
      });

      if (unreadMsgs.length > 0) {
        setFirstUnreadMsgId(String(unreadMsgs[0].id));
        setUnreadCountSnapshot(unreadMsgs.length);
      } else {
        setFirstUnreadMsgId(null);
        setUnreadCountSnapshot(0);
      }
    } else {
      setFirstUnreadMsgId(null);
      setUnreadCountSnapshot(0);
    }

    activeChannel.markRead?.().catch(() => {});
  }, [activeChannel?.id]);

  useEffect(() => {
    const openModal = () => setShowCreateServerModal(true);
    const closeModal = () => setShowCreateServerModal(false);
    window.addEventListener("leafsty:open-create-server", openModal);
    window.addEventListener("leafsty:close-create-server", closeModal);
    return () => {
      window.removeEventListener("leafsty:open-create-server", openModal);
      window.removeEventListener("leafsty:close-create-server", closeModal);
    };
  }, []);

  useEffect(() => {
    if (activeChannel?.id) setMobileSidebarOpen(false);
  }, [activeChannel?.id]);

  const bottomRef = useRef<HTMLDivElement | null>(null);
  const currentUserId = String(client?.user?.id || client?.userID || "");
  const friendNicknames = useFriendNicknames(currentUserId);
  const scrollToLatestMessage = useCallback((smooth = true) => {
    const el = feedScrollRef.current;
    if (el) {
      el.scrollTo({
        top: el.scrollHeight + 9999,
        behavior: smooth ? "smooth" : "auto",
      });
    }
    bottomRef.current?.scrollIntoView({
      behavior: smooth ? "smooth" : "auto",
      block: "end",
    });
    setShowJumpLatest(false);
    setNewBelowCount(0);
  }, []);

  const handleFeedScroll = useCallback(() => {
    const el = feedScrollRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    const isFarUp = distanceFromBottom > 240;
    setShowJumpLatest(isFarUp);
    if (!isFarUp) {
      setNewBelowCount(0);
    }
  }, []);
  const [showQuickSwitcher, setShowQuickSwitcher] = useState(false);

useEffect(() => {
  const onKeyDown = (e: KeyboardEvent) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
      e.preventDefault();
      setShowQuickSwitcher((v) => !v);
    }
  };
  window.addEventListener("keydown", onKeyDown);
  return () => window.removeEventListener("keydown", onKeyDown);
}, []);

  useEffect(() => {
    setShowJumpLatest(false);
    setNewBelowCount(0);
  }, [activeChannel?.id]);

  useEffect(() => {
    if (!activeChannel) return;
    const onIncoming = (e: any) => {
      const senderId = String(e?.message?.user?.id || "").toLowerCase();
      if (senderId && senderId !== currentUserId.toLowerCase()) {
        setNewBelowCount((c) => c + 1);
      }
    };
    activeChannel.on?.("message.new", onIncoming);
    return () => {
      activeChannel.off?.("message.new", onIncoming);
    };
  }, [activeChannel, currentUserId]);

  useEffect(() => {
    const syncTheme = () => {
      try {
        const saved = localStorage.getItem("leafsty_theme");
        if (saved) {
          document.documentElement.setAttribute("data-theme", saved);
        }
      } catch {}
    };
    syncTheme();
    window.addEventListener("storage", syncTheme);
    return () => window.removeEventListener("storage", syncTheme);
  }, []);

  useEffect(() => {
    if (!currentUserId) return;
    fetch("/api/moderation", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "list-mods" }),
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (Array.isArray(data?.mods)) {
          registerRuntimeMods(data.mods);
        }
      })
      .catch(() => {});
  }, [currentUserId]);

  useEffect(() => {
    const closeMenus = () => setMsgMenu(null);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMsgMenu(null);
        setTargetUserMenu(null);
        setProfileUser(null);
      }
      if ((e.ctrlKey || e.metaKey) && e.key === "`") {
        e.preventDefault();
        setShowTerminal((v) => !v);
      }
    };
    const openSettings = (e: any) => {
      const targetTab = e?.detail?.tab;
      setSettingsInitialTab(targetTab || "account");
      setShowSettings(true);
    };
    const openOwnProfile = () => {
      const u: any = client?.user || {};
      setProfileUser({
        id: currentUserId,
        name: u.displayName || u.name || currentUserId,
        image: u.image,
        statusText: u.status || "Encrypted · Online",
        aboutMe: u.bio || "",
        isCurrentUser: true,
      });
    };

    window.addEventListener("click", closeMenus);
    window.addEventListener("keydown", onKeyDown);
    const openShop = () => setShowShop(true);
    window.addEventListener("leafsty:open-shop", openShop);
    window.addEventListener("leafsty:open-settings", openSettings);
    window.addEventListener("leafsty:open-own-profile", openOwnProfile);

    return () => {
      window.removeEventListener("click", closeMenus);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("leafsty:open-shop", openShop);
      window.removeEventListener("leafsty:open-settings", openSettings);
      window.removeEventListener("leafsty:open-own-profile", openOwnProfile);
    };
  }, [client, currentUserId]);

  const loadOlderMessages = async () => {
    if (!activeChannel || loadingOlder || localMessages.length === 0) return;
    const oldest = localMessages.find(
      (m) => m?.id && !String(m.id).startsWith("temp-")
    );
    if (!oldest?.id) return;

    setLoadingOlder(true);
    try {
      const res = await activeChannel.query?.({
        messages: { limit: 100, id_lt: String(oldest.id) },
      });
      const older: any[] = Array.isArray(res?.messages) ? res.messages : [];
      if (older.length < 100) setHasMoreHistory(false);

      if (older.length > 0) {
        setLocalMessages((prev) => {
          const map = new Map<string, any>();
          for (const m of older) if (m?.id) map.set(String(m.id), m);
          for (const m of prev) if (m?.id) map.set(String(m.id), m);
          return Array.from(map.values()).sort((a, b) => {
            const ta = new Date(a?.created_at || a?.createdAt || 0).getTime();
            const tb = new Date(b?.created_at || b?.createdAt || 0).getTime();
            return ta - tb;
          });
        });
      }
    } catch {
      setHasMoreHistory(false);
    } finally {
      setLoadingOlder(false);
    }
  };
  useEffect(() => {
    setReplyTo(null);
    setSearchQuery("");
    setMsgMenu(null);
    setTargetUserMenu(null);
    setActiveCall((prev) => {
      if (!prev) return null;
      if (activeChannel?.id && prev.channel?.id === activeChannel.id) {
        setCallMinimized(false);
      } else {
        setCallMinimized(true);
      }
      return prev;
    });
    setTypingUsers({});
    if (!activeChannel) {
      setLocalMessages([]);
      return;
    }

    let cancelled = false;

    const mergeMessages = (incoming: any[]) => {
      if (!Array.isArray(incoming) || incoming.length === 0) return;
      setLocalMessages((prev) => {
        const map = new Map<string, any>();
        for (const m of prev) {
          if (m?.id) map.set(String(m.id), m);
        }
        for (const m of incoming) {
          if (!m?.id) continue;
          if (!String(m.id).startsWith("temp-")) {
            for (const [k, existing] of map.entries()) {
              if (
                k.startsWith("temp-") &&
                String(existing?.user?.id || "") === String(m?.user?.id || "") &&
                String(existing?.text || "").trim() === String(m?.text || "").trim()
              ) {
                map.delete(k);
              }
            }
          }
          map.set(String(m.id), m);
        }
        return Array.from(map.values()).sort((a, b) => {
          const ta =
            parseLeafstyDate(a?.created_at ?? a?.createdAt)?.getTime() || 0;
          const tb =
            parseLeafstyDate(b?.created_at ?? b?.createdAt)?.getTime() || 0;
          return ta - tb;
        });   
      });
    };

    setLocalMessages([...(activeChannel?.state?.messages || [])]);

    const markActiveRead = () => {
      if (
        typeof document !== "undefined" &&
        document.visibilityState === "visible" &&
        activeChannel
      ) {
        activeChannel.markRead?.().catch(() => {});
        activeChannel
          .sendEvent?.({
            type: "leafsty_read" as any,
            last_read_at: new Date().toISOString(),
          })
          .catch(() => {});
      }
    };

    (async () => {
      try {
        const clientRes = await activeChannel.query?.({
          state: true,
          watch: true,
          messages: { limit: 300 },
        });
        if (!cancelled) {
          const clientHistory =
            clientRes?.messages || activeChannel?.state?.messages || [];
          if (clientHistory.length > 0) {
            mergeMessages(clientHistory);
          }
          markActiveRead();
        }
      } catch {
        try {
          await activeChannel.watch?.({ messages: { limit: 100 } });
          if (!cancelled) {
            mergeMessages(activeChannel?.state?.messages || []);
            markActiveRead();
          }
        } catch {}
      }
    })();

    const syncFromChannel = (event?: any) => {
      const stateMsgs = Array.isArray(activeChannel?.state?.messages)
        ? [...activeChannel.state.messages]
        : [];
      if (event?.message?.id) {
        const exists = stateMsgs.some(
          (m: any) => String(m.id) === String(event.message.id)
        );
        if (!exists) {
          stateMsgs.push(event.message);
        } else {
          const idx = stateMsgs.findIndex(
            (m: any) => String(m.id) === String(event.message.id)
          );
          if (idx !== -1) stateMsgs[idx] = { ...stateMsgs[idx], ...event.message };
        }
      }
      mergeMessages(stateMsgs);
      markActiveRead();
    };

    const handleDeleted = (e: any) => {
      const delId = e?.message?.id;
      if (delId) {
        setLocalMessages((prev) => prev.filter((m) => m.id !== delId));
      }
    };

    const handleSent = (e: any) => {
      const newMsg = e?.detail;
      if (!newMsg?.id) {
        syncFromChannel();
        return;
      }
      setLocalMessages((prev) => {
        const filtered = newMsg._replaceId
          ? prev.filter((m) => m.id !== newMsg._replaceId)
          : prev;
        const idx = filtered.findIndex((m) => m.id === newMsg.id);
        if (idx !== -1) {
          const copy = [...filtered];
          copy[idx] = { ...copy[idx], ...newMsg };
          return copy;
        }
        return [...filtered, newMsg];
      });
    };

    const handleTypingStart = (e: any) => {
      const uid = String(e?.user?.id || "");
      if (!uid || uid === currentUserId) return;
      const uname = e?.user?.displayName || e?.user?.name || uid;
      setTypingUsers((prev) => ({ ...prev, [uid]: uname }));
    };

    const handleTypingStop = (e: any) => {
      const uid = String(e?.user?.id || "");
      if (!uid) return;
      setTypingUsers((prev) => {
        if (!prev[uid]) return prev;
        const next = { ...prev };
        delete next[uid];
        return next;
      });
    };
        const matchesActiveChannel = (e: any) => {
          const eventCid = e?.cid || e?.message?.cid || "";
          const eventChannelId = e?.channel_id || e?.message?.channel?.id || "";
          if (activeChannel?.cid && eventCid) return eventCid === activeChannel.cid;
          if (activeChannel?.id && eventChannelId) {
            return String(eventChannelId) === String(activeChannel.id);
          }
          return false;
        };
    
        const handleClientEvent = (e: any) => {
          if (!matchesActiveChannel(e)) return;
          if (e?.type === "message.new" || e?.type === "message.updated") {
            syncFromChannel(e);
          } else if (e?.type === "message.deleted") {
            handleDeleted(e);
          } else if (e?.type === "typing.start") {
            handleTypingStart(e);
          } else if (e?.type === "typing.stop") {
            handleTypingStop(e);
          } else if (e?.type === "message.read") {
            const uid = String(e?.user?.id || "");
            if (uid && activeChannel?.state) {
              if (!activeChannel.state.read) activeChannel.state.read = {};
              activeChannel.state.read[uid] = {
                user: e.user,
                last_read: e.created_at || new Date().toISOString(),
                unread_messages: 0,
              };
            }
            window.dispatchEvent(new Event("leafsty:read-updated"));
          }
        };
    
        activeChannel?.watch?.({ state: true }).then(() => {
          if (!cancelled) syncFromChannel();
        }).catch(() => {});   
        activeChannel?.on?.("message.new", syncFromChannel);
        activeChannel?.on?.("message.updated", syncFromChannel);
        activeChannel?.on?.("message.deleted", handleDeleted);
        activeChannel?.on?.("typing.start", handleTypingStart);
        activeChannel?.on?.("typing.stop", handleTypingStop);
        const clientSub = client?.on?.(handleClientEvent);
        window.addEventListener("leafsty:message-sent", handleSent);
    
        const handleLocalDeleted = (e: any) => {
          const delId = e?.detail?.id;
          if (delId) {
            setLocalMessages((prev) =>
              prev.filter((m) => String(m.id) !== String(delId))
            );
          }
        };
        window.addEventListener("leafsty:message-deleted", handleLocalDeleted);
        window.addEventListener("focus", markActiveRead);
        document.addEventListener("visibilitychange", markActiveRead);
    
        return () => {
          cancelled = true;
          activeChannel?.off?.("message.new", syncFromChannel);
          activeChannel?.off?.("message.updated", syncFromChannel);
          activeChannel?.off?.("message.deleted", handleDeleted);
          activeChannel?.off?.("typing.start", handleTypingStart);
          activeChannel?.off?.("typing.stop", handleTypingStop);
          clientSub?.unsubscribe?.();
          window.removeEventListener("leafsty:message-sent", handleSent);
          window.removeEventListener("leafsty:message-deleted", handleLocalDeleted);
          window.removeEventListener("focus", markActiveRead);
          document.removeEventListener("visibilitychange", markActiveRead);
        };
      }, [activeChannel?.cid, activeChannel?.id, client, currentUserId]);
    
      const lastSwitchedChannelRef = useRef<string>("");
    
      useEffect(() => {
        const cid = String(activeChannel?.id || "").toLowerCase();
        if (cid.startsWith("leafsty-leafers-") && !activeServer) {
          discordCtx?.setActiveServer?.({
            id: "leafsty-leafers",
            name: "Leafsty Leafers",
            image: "/logoEyes.png",
            isDefault: true,
            visibility: "public",
          });
        }
      }, [activeChannel?.id, activeServer, discordCtx]);
    
      const isGroupDm = useMemo(() => {
        if (!activeChannel) return false;
        const chId = String(activeChannel.id || "");
        if (chId.toLowerCase().startsWith("leafsty-leafers-")) return false;
        return (
          chId.startsWith("gdm-") ||
          Boolean(activeChannel.data?.isGroupDm) ||
          (chId.startsWith("dm-") &&
            Object.keys(activeChannel.state?.members || {}).length > 2)
        );
      }, [activeChannel]);
    
      const isDm = useMemo(() => {
        if (!activeChannel) return false;
        const chId = String(activeChannel.id || "").toLowerCase();
        if (
          chId.startsWith("leafsty-leafers-") ||
          chId.startsWith("srv-") ||
          chId.startsWith("server-") ||
          chId.startsWith("channel-") ||
          activeServer?.id ||
          activeChannel.data?.serverId ||
          activeChannel.data?.server ||
          activeChannel.data?.guildId
        ) {
          return false;
        }
        if (isGroupDm) return true;
        if (chId.startsWith("dm-") || activeChannel.type === "dm") return true;
        const membersCount = Object.keys(activeChannel.state?.members || {}).length;
        return !activeChannel.data?.name && membersCount <= 2;
      }, [activeChannel, activeServer, isGroupDm]);    
    
      const handleOpenDmWithUser = async (target: ContextTargetUser) => {
        if (!client || !target?.id || target.id === currentUserId) return;
        const sorted = [currentUserId, target.id].sort();
        const dmId = `dm-${sorted.join("-")}`;
        const ch = client.channel("messaging", dmId, {
          members: sorted,
        } as any);
        await ch.watch({ state: true });
        discordCtx?.setActiveChannel?.(ch);
        window.dispatchEvent(new Event("leafsty:channels-updated"));
      };
    
      const handlePokeUser = async (target: ContextTargetUser) => {
        if (!activeChannel || !target?.name) return;
        await fetch("/api/messages", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            channelType: activeChannel.type || "messaging",
            channelId: activeChannel.id,
            userId: currentUserId,
            text: `👋 poked @${target.name}!`,
          }),
        }).catch(() => {});
      };
    
      const handleLogout = () => {
        try {
          localStorage.removeItem("leafsty_user");
        } catch {}
        client?.disconnectUser?.().catch(() => {});
        window.location.reload();
      };

      const { channelTitle, peerImage } = useMemo(() => {
        if (!activeChannel) return { channelTitle: "", peerImage: undefined };
        const cid = String(activeChannel.id || "");
        const d: any = activeChannel.data || {};
        const c: any = d.custom || {};
        const membersObj = activeChannel.state?.members || {};
        const meLower = currentUserId.toLowerCase();

        const other: any = Object.values(membersObj).find(
          (m: any) => String(m?.user?.id || m?.user_id || "").toLowerCase() !== meLower
        );

        let peerId = String(other?.user?.id || other?.user_id || "").toLowerCase();
        if (!peerId && cid.toLowerCase().startsWith("dm-")) {
          const rest = cid.slice(3);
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

        const otherName =
          other?.user?.displayName ||
          other?.user?.name ||
          peerId ||
          "";

        let serverChannelLabel = String(d.name || c.name || "").trim();
        if (!serverChannelLabel || serverChannelLabel.startsWith("srv-")) {
          let cleaned = cid;
          const srvSlug = String(activeServer?.id || activeServer?.name || "")
            .trim()
            .toLowerCase()
            .replace(/[^a-z0-9_-]+/g, "-");
          if (srvSlug && cleaned.toLowerCase().startsWith(`srv-${srvSlug}-`)) {
            cleaned = cleaned.slice(`srv-${srvSlug}-`.length);
          } else if (srvSlug && cleaned.toLowerCase().startsWith(`${srvSlug}-`)) {
            cleaned = cleaned.slice(`${srvSlug}-`.length);
          } else if (cleaned.toLowerCase().startsWith("srv-")) {
            cleaned = cleaned.replace(/^srv-[a-z0-9_-]+?-/, "");
          }
          cleaned = cleaned.replace(/-[a-z0-9]{3,5}$/i, "");
          serverChannelLabel = cleaned || "general";
        }

        const title = isGroupDm
          ? d.name ||
            c.name ||
            Object.values(membersObj)
              .filter((m: any) => String(m?.user?.id || m?.user_id || "").toLowerCase() !== meLower)
              .map((m: any) => m?.user?.displayName || m?.user?.name || m?.user_id)
              .filter(Boolean)
              .join(", ") ||
            "Group Chat"
          : isDm
          ? otherName || "Direct Message"
          : serverChannelLabel;

        return {
          channelTitle: title,
          peerImage: isDm && !isGroupDm ? other?.user?.image : undefined,
        };
      }, [activeChannel, activeServer?.id, activeServer?.name, currentUserId, isDm, isGroupDm]);
      const [serverMembers, setServerMembers] = useState<any[]>([]);
    
      useEffect(() => {
        if (!activeChannel || isDm || typeof activeChannel.queryMembers !== "function") {
          setServerMembers([]);
          return;
        }
        let cancelled = false;
        activeChannel
          .queryMembers({}, { created_at: -1 }, { limit: 100 })
          .then((res: any) => {
            if (!cancelled && Array.isArray(res?.members)) {
              setServerMembers(res.members);
            }
          })
          .catch(() => {});
        return () => {
          cancelled = true;
        };
      }, [activeChannel, isDm]);
    
      const membersList = useMemo(() => {
        if (!activeChannel) return [];
        if (!isDm && serverMembers.length > 0) return serverMembers;
        if (!activeChannel.state?.members) return [];
        return Object.values(activeChannel.state.members);
      }, [activeChannel, isDm, serverMembers, localMessages.length]);
    
      const visibleMessages = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        if (!q) return localMessages;
        return localMessages.filter((m: any) =>
          String(m?.text || "").toLowerCase().includes(q)
        );
      }, [localMessages, searchQuery]);
    
      const startOrToggleCall = (withVideo: boolean) => {
        if (!activeChannel) return;
        setActiveCall((prev) => {
          if (prev && prev.channel?.id === activeChannel.id) {
            if (prev.video === withVideo && !callMinimized) {
              return null;
            }
            setCallMinimized(false);
            return { ...prev, video: withVideo };
          }
          setCallMinimized(false);
          return {
            channel: activeChannel,
            video: withVideo,
            roomLabel: isDm ? channelTitle : `#${channelTitle}`,
            peerName: isDm && !isGroupDm ? channelTitle : undefined,
            peerImage: isDm && !isGroupDm ? peerImage : undefined,
          };
        });
      };
    
      useEffect(() => {
        if (!activeCall?.channel?.id) return;
        saveRejoinCallSession({
          channelId: String(activeCall.channel.id),
          channelType: String(activeCall.channel.type || "messaging"),
          roomLabel: activeCall.roomLabel,
          video: Boolean(activeCall.video),
          peerName: activeCall.peerName,
          peerImage: activeCall.peerImage,
        });
      }, [activeCall]);

      const activeChannelKind = useMemo(() => {
        if (!activeChannel) return "text";
        const d: any = activeChannel.data || {};
        const raw = String(
          d.channelKind || d.custom?.channelKind || ""
        ).toLowerCase();
        if (
          raw === "forum" ||
          raw === "announcement" ||
          raw === "rules" ||
          raw === "voice"
        ) {
          return raw;
        }
        if (typeof window !== "undefined" && activeChannel.id) {
          try {
            const map = JSON.parse(
              localStorage.getItem("leafsty_channel_kinds") || "{}"
            );
            const saved = String(map[String(activeChannel.id)] || "").toLowerCase();
            if (
              saved === "forum" ||
              saved === "announcement" ||
              saved === "rules" ||
              saved === "voice"
            ) {
              return saved;
            }
          } catch {}
        }
        const label = String(d.name || activeChannel.id || "").toLowerCase();
        if (label.includes("forum")) return "forum";
        if (label.includes("announce")) return "announcement";
        if (label === "rules" || label.includes("rule")) return "rules";
        if (label.includes("voice") || label.includes("vc")) return "voice";
        return "text";
      }, [activeChannel]);   
    
      const canPostInReadOnlyChannel = useMemo(() => {
        if (isDm) return true;
        const uid = currentUserId.toLowerCase();
        if (!uid) return false;
        if (isLeafstyAdmin(uid)) return true;
        if (String(activeServer?.ownerId || "").toLowerCase() === uid) return true;
        if (String(activeChannel?.data?.created_by?.id || "").toLowerCase() === uid) {
          return true;
        }
        const userRoleIds: string[] = activeServer?.memberRoles?.[uid] || [];
        const rolesList: any[] = Array.isArray(activeServer?.roles)
          ? activeServer.roles
          : [];
        return rolesList.some(
          (r) =>
            userRoleIds.includes(r.id) &&
            (r.canPostAnnouncements || r.canManageChannels || r.id === "admin")
        );
      }, [isDm, currentUserId, activeServer, activeChannel]);
    
      const isComposerLocked =
        !isDm &&
        (activeChannelKind === "announcement" || activeChannelKind === "rules") &&
        !canPostInReadOnlyChannel;   
        
        const handleOpenDirectMessage = async (targetUserId: string) => {
          const cleanTarget = String(targetUserId || "").trim().toLowerCase();
          if (!cleanTarget || !client || !currentUserId) return;
          const sorted = [currentUserId.toLowerCase(), cleanTarget].sort();
          const dmId = `dm-${sorted.join("-")}`.slice(0, 60);
          const dmChannel = client.channel("messaging", dmId, {
            members: sorted,
          });
          await dmChannel.watch({ state: true }).catch(() => {});
          discordCtx?.setActiveServer?.(null);
          discordCtx?.setActiveChannel?.(dmChannel);
        };  
        const [showMarketModal, setShowMarketModal] = useState(false);
        const [showGamesModal, setShowGamesModal] = useState(false);
      
        useEffect(() => {
          const openMarket = () => setShowMarketModal(true);
          const openGames = () => setShowGamesModal(true);
          window.addEventListener("leafsty:open-market", openMarket);
          window.addEventListener("leafsty:open-games", openGames);
          return () => {
            window.removeEventListener("leafsty:open-market", openMarket);
            window.removeEventListener("leafsty:open-games", openGames);
          };
        }, []); 

        useEffect(() => {
          applyLeafstyFont(getActiveFont());
        }, []);        
        
        const readReceiptsByMsgId = useMemo(() => {
          const out: Record<
            string,
            Array<{ id: string; name: string; image?: string }>
          > = {};
          if (!activeChannel?.state?.read || visibleMessages.length === 0) return out;
      
          const meLower = currentUserId.toLowerCase();
          const readEntries = Object.values(activeChannel.state.read) as any[];
      
          for (const entry of readEntries) {
            const rUser = entry?.user;
            const rId = String(rUser?.id || "").trim();
            if (!rId || rId.toLowerCase() === meLower) continue;
      
            const lastReadMs = parseLeafstyDate(entry?.last_read)?.getTime() || 0;
            if (!lastReadMs) continue;
            let latestReadMsgId = "";
            for (let i = visibleMessages.length - 1; i >= 0; i--) {
              const m = visibleMessages[i];
              const mId = String(m?.id || "");
              if (!mId || mId.startsWith("temp-")) continue;
              const mMs =
                parseLeafstyDate(m?.created_at ?? m?.createdAt)?.getTime() || 0;
              if (mMs > 0 && mMs <= lastReadMs + 1500) {
                latestReadMsgId = mId;
                break;
              }
            }
      
            if (latestReadMsgId) {
              if (!out[latestReadMsgId]) out[latestReadMsgId] = [];
              out[latestReadMsgId].push({
                id: rId,
                name: String(rUser?.displayName || rUser?.name || rId),
                image: rUser?.image,
              });
            }
          }
      
          return out;
        }, [activeChannel, visibleMessages, currentUserId, readTick]);      
    
      return (
        <div className="h-dvh w-screen flex overflow-hidden bg-[#071410] text-emerald-50 relative">
          {mobileSidebarOpen && (
            <div
              onClick={() => setMobileSidebarOpen(false)}
              className="fixed inset-0 z-30 bg-black/60 md:hidden"
            />
          )}
    
          <div
            className={`flex h-full max-md:fixed max-md:inset-y-0 max-md:left-0 max-md:z-40 max-md:transition-transform max-md:duration-200 ${
              (mobileSidebarOpen || !activeChannel) && !(activeCall && !callMinimized)
                ? "max-md:translate-x-0"
                : "max-md:-translate-x-full"
            }`}
          >
            <ServerList />
            <CustomChannelList />
          </div>
    
          <main
            onDragEnter={(e) => {
              if (!activeChannel || isComposerLocked) return;
              if (e.dataTransfer?.types?.includes("Files")) {
                e.preventDefault();
                dragDepthRef.current += 1;
                setIsDraggingFiles(true);
              }
            }}
            onDragOver={(e) => {
              if (!activeChannel || isComposerLocked) return;
              if (e.dataTransfer?.types?.includes("Files")) {
                e.preventDefault();
                e.dataTransfer.dropEffect = "copy";
              }
            }}
            onDragLeave={(e) => {
              if (!activeChannel || isComposerLocked) return;
              if (e.dataTransfer?.types?.includes("Files")) {
                e.preventDefault();
                dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
                if (dragDepthRef.current === 0) {
                  setIsDraggingFiles(false);
                }
              }
            }}
            onDrop={(e) => {
              if (!activeChannel || isComposerLocked) return;
              if (e.dataTransfer?.files && e.dataTransfer.files.length > 0) {
                e.preventDefault();
                dragDepthRef.current = 0;
                setIsDraggingFiles(false);
                const files = Array.from(e.dataTransfer.files);
                window.dispatchEvent(
                  new CustomEvent("leafsty:drop-files", {
                    detail: { files },
                  })
                );
              }
            }}
            className="relative flex-1 h-full flex flex-col bg-[#0a1d17] text-emerald-50 min-w-0"
          >
            {isDraggingFiles && activeChannel && !isComposerLocked && (
              <div className="pointer-events-none absolute inset-3 z-40 rounded-3xl bg-[#061410]/90 backdrop-blur-xs border-2 border-dashed border-emerald-400 flex flex-col items-center justify-center gap-3 shadow-2xl">
                <div className="w-14 h-14 rounded-2xl bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 flex items-center justify-center shadow-lg">
                  <UploadCloud className="w-7 h-7" />
                </div>
                <div className="text-center px-4">
                  <div className="text-base font-extrabold text-white">
                    Drop to upload to{" "}
                    {isDm ? channelTitle : `#${channelTitle}`}
                  </div>
                  <div className="text-xs text-emerald-300/75 mt-0.5">
                    Images, videos, GIFs, audio &amp; documents supported
                  </div>
                </div>
              </div>
            )}

            {!activeChannel ? (
              !activeServer ? (
                <FriendsHomeView
                  onOpenDm={handleOpenDirectMessage}
                  onSelectUser={(u) =>
                    setProfileUser({
                      id: String(u?.id || ""),
                      name: u?.displayName || u?.name || String(u?.id || "User"),
                      image: u?.image,
                      frameUrl:
                        u?.equippedAvatarDeco || u?.custom?.equippedAvatarDeco,
                      isCurrentUser:
                        String(u?.id || "").toLowerCase() === currentUserId,
                    })
                  }
                />
              ) : (
                <div className="flex-1 flex flex-col items-center justify-center p-6 text-center bg-[#071410]">
                  <h2 className="text-lg font-extrabold text-white">
                    Welcome to {activeServer.name}
                  </h2>
                  <p className="text-xs text-emerald-300/70 mt-1">
                    Select a channel on the left to start chatting!
                  </p>
                </div>
              )
            ) : (
              <>
                <header className="leafsty-safe-top min-h-14 px-2.5 sm:px-4 border-b border-emerald-500/15 bg-[#081914] flex items-center justify-between gap-1.5 sm:gap-2 shrink-0 overflow-visible">
                  <div className="flex items-center gap-1.5 sm:gap-2 min-w-0 flex-1">
                    <button
                      type="button"
                      onClick={() => setMobileSidebarOpen(true)}
                      title="Channels & DMs"
                      className="p-1.5 -ml-1 rounded-lg text-emerald-300 hover:bg-emerald-500/15 md:hidden cursor-pointer shrink-0"
                    >
                      <Menu className="w-5 h-5" />
                    </button>
                    {isGroupDm ? (
                      <div className="w-7 h-7 rounded-full bg-emerald-500/20 border border-emerald-400/35 text-emerald-300 flex items-center justify-center overflow-hidden shrink-0">
                        {activeChannel.data?.image ? (
                          <img
                            src={activeChannel.data.image}
                            alt={channelTitle}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <Users className="w-4 h-4" />
                        )}
                      </div>
                    ) : isDm ? (
                      peerImage ? (
                        <img
                          src={peerImage}
                          alt={channelTitle}
                          className="w-7 h-7 rounded-full object-cover shrink-0 border border-emerald-500/30"
                        />
                      ) : (
                        <AtSign className="w-5 h-5 text-emerald-400 shrink-0" />
                      )
                    ) : (
                      <Hash className="w-5 h-5 text-emerald-400 shrink-0" />
                    )}
                    <h2 className="font-extrabold text-sm sm:text-base text-emerald-50 truncate min-w-0">
                      {channelTitle}
                    </h2>
                    {isDm && (
                      <button
                        type="button"
                        onClick={() => setShowDmSettings(true)}
                        title={isGroupDm ? "Group DM Settings" : "DM Settings"}
                        className="p-1.5 rounded-lg text-emerald-300/75 hover:text-emerald-50 hover:bg-emerald-500/15 transition cursor-pointer shrink-0"
                      >
                        <Settings className="w-4 h-4" />
                      </button>
                    )}
                    <span className="hidden lg:inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-400/25 text-[10px] font-bold text-emerald-300 shrink-0">
                      <Lock className="w-2.5 h-2.5" />
                      <span>E2EE</span>
                    </span>
                    <div className="hidden xl:block shrink-0">
                      <InstallAppButton />
                    </div>
                  </div>
                  <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
                  <NewYearCountdownPill />
                    <LeafsWalletButton currentUserId={currentUserId} />

                    {isLeafstyAdmin(currentUserId, client?.user) && (
                      <button
                        type="button"
                        onClick={() => setShowModPanel(true)}
                        title="Leafsty Mod & Admin Panel"
                        className="p-1.5 sm:p-2 rounded-lg bg-rose-500/15 hover:bg-rose-500/30 border border-rose-400/35 text-rose-300 transition cursor-pointer shrink-0"
                      >
                        <ShieldAlert className="w-4 h-4" />
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => startOrToggleCall(false)}
                      title="Voice Call"
                      className={`p-1.5 sm:p-2 rounded-lg transition cursor-pointer ${
                        activeCall && !activeCall.video
                          ? "bg-emerald-600 text-white"
                          : "text-emerald-300/75 hover:text-emerald-50 hover:bg-emerald-500/15"
                      }`}
                    >
                      <Phone className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => startOrToggleCall(true)}
                      title="Video Call"
                      className={`p-1.5 sm:p-2 rounded-lg transition cursor-pointer ${
                        activeCall && activeCall.video
                          ? "bg-emerald-600 text-white"
                          : "text-emerald-300/75 hover:text-emerald-50 hover:bg-emerald-500/15"
                      }`}
                    >
                      <Video className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowShop(true)}
                      title="Leafsty Creator Store"
                      className="hidden sm:inline-flex p-2 rounded-lg text-emerald-300/75 hover:text-emerald-50 hover:bg-emerald-500/15 transition cursor-pointer"
                    >
                      <Store className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowMembers((v) => !v)}
                      title="Toggle Members"
                      className={`hidden lg:inline-flex p-2 rounded-lg transition cursor-pointer ${
                        showMembers
                          ? "bg-emerald-500/20 text-emerald-200"
                          : "text-emerald-300/75 hover:text-emerald-50 hover:bg-emerald-500/15"
                      }`}
                    >
                      <Users className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowTerminal((v) => !v)}
                      title="Toggle Leafsty Terminal (Ctrl + `)"
                      className={`hidden sm:inline-flex p-2 rounded-lg transition cursor-pointer ${
                        showTerminal
                          ? "bg-emerald-500/20 text-emerald-200"
                          : "text-emerald-300/75 hover:text-emerald-50 hover:bg-emerald-500/15"
                      }`}
                    >
                      <Terminal className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowNews(true)}
                      title="Leafsty Global News"
                      className={`hidden md:inline-flex p-2 rounded-lg transition cursor-pointer ${
                        showNews
                          ? "bg-emerald-500/20 text-emerald-200"
                          : "text-emerald-300/75 hover:text-emerald-50 hover:bg-emerald-500/15"
                      }`}
                    >
                      <Newspaper className="w-4 h-4" />
                    </button>

                    <div className="relative hidden md:block w-44">
                      <Search className="w-3.5 h-3.5 text-emerald-400/60 absolute left-2.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Search..."
                        className="w-full pl-8 pr-6 py-1 rounded-lg bg-[#0d261e] border border-emerald-500/25 text-xs text-emerald-50 placeholder:text-emerald-300/45 focus:outline-none focus:border-emerald-400"
                      />
                      {searchQuery && (
                        <button
                          type="button"
                          onClick={() => setSearchQuery("")}
                          className="absolute right-2 top-1/2 -translate-y-1/2 text-emerald-300/60 hover:text-emerald-100"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  </div>
                </header>
                <div className="flex-1 flex min-h-0">
                  <div className="flex-1 flex flex-col min-w-0 h-full bg-[#0a1d17]">
                    <Channel channel={activeChannel}>
                      <div className="flex-1 flex min-h-0">
                        {!isDm && activeChannelKind === "voice" ? (
                          <ServerVoiceRoom
                            channelId={String(activeChannel.id || "")}
                            channelName={channelTitle}
                            serverName={activeServer?.name}
                            userId={currentUserId}
                            userName={
                              (client?.user as any)?.displayName ||
                              client?.user?.name ||
                              currentUserId
                            }
                            userImage={client?.user?.image}
                            onLeave={() => discordCtx?.setActiveChannel?.(null)}
                          />
                        ) : !isDm && activeChannelKind === "forum" ? (
                          <div className="flex-1 flex flex-col min-h-0 min-w-0">
                            <ServerForumView
                              channel={activeChannel}
                              server={activeServer}
                              onUpdateServer={(updated) =>
                                discordCtx?.updateServer?.(updated)
                              }
                            />
                          </div>
                        ) : (
                          <div className="relative flex-1 flex flex-col min-h-0 min-w-0">
                            {!isDm &&
                              (activeChannelKind === "rules" ||
                                activeChannelKind === "announcement") && (
                                <ServerForumView
                                  channel={activeChannel}
                                  server={activeServer}
                                  onUpdateServer={(updated) =>
                                    discordCtx?.updateServer?.(updated)
                                  }
                                />
                              )}

                            <div
                              ref={feedScrollRef}
                              onScroll={handleFeedScroll}
                              className="flex-1 overflow-y-auto no-scrollbar px-3 sm:px-5 py-4 space-y-1"
                            >
                              {hasMoreHistory && visibleMessages.length >= 100 && (
                                <div className="flex justify-center pb-3">
                                  <button
                                    type="button"
                                    disabled={loadingOlder}
                                    onClick={loadOlderMessages}
                                    className="px-3 py-1 rounded-full bg-[#0d261e] hover:bg-emerald-500/20 border border-emerald-500/25 text-[11px] font-bold text-emerald-200 cursor-pointer"
                                  >
                                    {loadingOlder
                                      ? "Loading older messages..."
                                      : "Load older messages"}
                                  </button>
                                </div>
                              )}

                              {visibleMessages.length === 0 ? (
                                <div className="h-full flex flex-col items-center justify-center text-center text-emerald-300/60 gap-2 py-12">
                                  <Lock className="w-8 h-8 text-emerald-400/50" />
                                  <p className="text-sm font-bold text-emerald-100">
                                    {isDm
                                      ? `Encrypted conversation with ${channelTitle}`
                                      : `Welcome to #${channelTitle}`}
                                  </p>
                                  <p className="text-xs max-w-xs">
                                    Messages are encrypted before leaving your
                                    device. Say hello!
                                  </p>
                                </div>
                              ) : (
                                visibleMessages.map((msg, idx) => {
                                  const prev =
                                    idx > 0 ? visibleMessages[idx - 1] : null;
                                  const prevDate = parseLeafstyDate(
                                    prev?.created_at ?? prev?.createdAt
                                  );
                                  const currDate = parseLeafstyDate(
                                    msg?.created_at ?? msg?.createdAt
                                  );
                                  const prevTime = prevDate ? prevDate.getTime() : 0;
                                  const currTime = currDate ? currDate.getTime() : 0;
       
                                  const showDateDivider = Boolean(
                                    currDate &&
                                      (!prevDate ||
                                        prevDate.toDateString() !==
                                          currDate.toDateString())
                                  );
       
                                  return (
                                    <React.Fragment key={msg.id || idx}>
                                      {showDateDivider && currDate && (
                                        <div className="flex items-center gap-3 my-4">
                                          <div className="flex-1 h-px bg-emerald-500/15" />
                                          <span className="text-[11px] font-bold text-emerald-300/60 px-2">
                                            {currDate.toLocaleDateString(
                                              undefined,
                                              {
                                                month: "short",
                                                day: "numeric",
                                                year: "numeric",
                                              }
                                            )}
                                          </span>
                                          <div className="flex-1 h-px bg-emerald-500/15" />
                                        </div>
                                      )}   

                                                                        {firstUnreadMsgId &&
                                    String(msg.id) === firstUnreadMsgId && (
                                      <div className="flex items-center gap-2.5 my-3 select-none">
                                        <div className="flex-1 h-[1.5px] bg-gradient-to-r from-transparent via-emerald-400/70 to-emerald-400" />
                                        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/45 shadow-sm shadow-emerald-950/50">
                                          <span className="text-[10px] font-black uppercase tracking-wider text-emerald-200">
                                            {" "}
                                            {unreadCountSnapshot > 0
                                              ? `${unreadCountSnapshot} Unread`
                                              : "New Messages"}
                                          </span>
                                          <button
                                            type="button"
                                            onClick={() => {
                                              setFirstUnreadMsgId(null);
                                              setUnreadCountSnapshot(0);
                                              activeChannel?.markRead?.().catch(() => {});
                                            }}
                                            className="px-1.5 py-0.5 rounded-full bg-emerald-400/20 hover:bg-emerald-400/35 text-[9px] font-extrabold text-emerald-100 transition cursor-pointer"
                                          >
                                            Mark Read
                                          </button>
                                        </div>
                                        <div className="flex-1 h-[1.5px] bg-gradient-to-l from-transparent via-emerald-400/70 to-emerald-400" />
                                      </div>
                                    )}    

                                      <div
                                        onContextMenuCapture={(e) => {
                                          e.preventDefault();
                                          e.stopPropagation();
                                          setTargetUserMenu(null);
                                          setMsgMenu({
                                            x: Math.min(
                                              e.clientX,
                                              window.innerWidth - 210
                                            ),
                                            y: Math.min(
                                              e.clientY,
                                              window.innerHeight - 180
                                            ),
                                            msg,
                                          });
                                        }}
                                      >
                                                                            <CustomMessage
                                      message={msg}
                                      readBy={
                                        readReceiptsByMsgId[
                                          String(msg.id || "")
                                        ] || []
                                      }
                                      onReply={(target) => setReplyTo(target)}
                                      onSelectUser={(u) =>
                                        setProfileUser({
                                          id: u.id,
                                          name: u.name || u.id,
                                          image: u.image,
                                          isCurrentUser:
                                            u.id === currentUserId,
                                        })
                                      }
                                    />
                                      </div>
                                    </React.Fragment>
                                  );
                                })
                              )}
                              <div ref={bottomRef} />
                            </div>
                            {showJumpLatest && (
                              <button
                                type="button"
                                onClick={() => scrollToLatestMessage(true)}
                                title="Jump to Latest Message"
                                aria-label="Jump to Latest Message"
                                className={`absolute bottom-16 right-4 z-30 rounded-full bg-emerald-600 hover:bg-emerald-500 border border-emerald-300/40 text-white shadow-xl shadow-black/50 inline-flex items-center justify-center gap-1.5 transition-all active:scale-95 cursor-pointer ${
                                  newBelowCount > 0 ? "px-3 py-2" : "w-10 h-10"
                                }`}
                              >
                                <ChevronsDown className="w-5 h-5 stroke-[2.5]" />
                                {newBelowCount > 0 && (
                                  <span className="px-1.5 py-0.5 rounded-full bg-white text-emerald-950 text-[10px] font-black leading-none">
                                    {newBelowCount}
                                  </span>
                                )}
                              </button>
                            )}

                            {Object.values(typingUsers).length > 0 && (
                              <div className="px-4 py-1 text-[11px] font-semibold text-emerald-300/80 flex items-center gap-2 bg-[#081914]">
                                <span className="inline-flex gap-0.5">
                                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-bounce" />
                                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-bounce [animation-delay:120ms]" />
                                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-bounce [animation-delay:240ms]" />
                                </span>
                                <span>
                                  {Object.values(typingUsers).join(", ")}{" "}
                                  {Object.values(typingUsers).length === 1
                                    ? "is"
                                    : "are"}{" "}
                                  typing...
                                </span>
                              </div>
                            )}

                            {!isComposerLocked && (
                              <CustomMessageComposer
                                replyTarget={replyTo}
                                onCancelReply={() => setReplyTo(null)}
                              />
                            )}
                          </div>
                        )}
                      </div>
                    </Channel>
                  </div>

                  {showMembers && (
                    <aside className="w-60 h-full border-l border-emerald-500/15 bg-[#081914] p-3 overflow-y-auto shrink-0 hidden lg:block">
                      <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-300/70 mb-3 px-1">
                        Room Members — {membersList.length}
                      </div>
                      <div className="space-y-1.5">
                        {membersList.map((member: any, idx: number) => {
                          const mUser = member?.user || {};
                          const mId = String(mUser.id || member?.user_id || "");
                          const mName =
                            mUser.displayName ||
                            mUser.name ||
                            member?.user_id ||
                            "Member";
                          const mImg = mUser.image || "";
                          const mFrame =
                            mUser.equippedAvatarDeco ||
                            mUser.custom?.equippedAvatarDeco ||
                            "";
                          const isSelf =
                            mId.toLowerCase() === currentUserId.toLowerCase();
                          const memberPresence = String(
                            mUser.custom?.presenceStatus ||
                              mUser.presenceStatus ||
                              (isSelf
                                ? (client?.user as any)?.custom
                                    ?.presenceStatus || "online"
                                : mUser.online
                                ? "online"
                                : "offline")
                          ).toLowerCase();
                          const assignedIds: string[] =
                            (!isDm &&
                              activeServer?.memberRoles?.[mId.toLowerCase()]) ||
                            [];
                          const topRole = (!isDm &&
                          Array.isArray(activeServer?.roles)
                            ? activeServer.roles
                            : []
                          ).find((r: any) => assignedIds.includes(r.id));

                          return (
                            <div
                              key={mId || idx}
                              onClick={() =>
                                setProfileUser({
                                  id: mId,
                                  name: mName,
                                  image: mImg,
                                  frameUrl: mFrame,
                                  presenceStatus: memberPresence,
                                  isCurrentUser: isSelf,
                                })
                              }
                              onContextMenuCapture={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                setMsgMenu(null);
                                setTargetUserMenu({
                                  user: {
                                    id: mId,
                                    name: mName,
                                    image: mImg,
                                  },
                                  position: {
                                    x: Math.min(
                                      e.clientX,
                                      window.innerWidth - 220
                                    ),
                                    y: Math.min(
                                      e.clientY,
                                      window.innerHeight - 220
                                    ),
                                  },
                                });
                              }}
                              className="flex items-center gap-2.5 px-2 py-1.5 rounded-xl hover:bg-emerald-500/10 transition cursor-pointer"
                            >
                              <LeafstyAvatarWithStatus
                                name={mName}
                                image={mImg}
                                frameUrl={mFrame}
                                online={memberPresence !== "offline"}
                                presenceStatus={memberPresence}
                                sizeClass="w-8 h-8"
                                textClass="text-xs"
                              />
                              <div className="min-w-0 flex-1">
                                <div
                                  className="text-xs font-bold truncate"
                                  style={{
                                    color: topRole?.color || "#ecfdf5",
                                  }}
                                >
                                  {mName}
                                </div>
                                <div className="text-[10px] text-emerald-400/75 truncate">
                                  {topRole ? topRole.name : "E2EE verified"}
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </aside>
                  )}
                </div>
              </>
            )}

            <LeafstyTerminal
              isOpen={showTerminal}
              onClose={() => setShowTerminal(false)}
              currentUserId={currentUserId}
              activeChannelId={activeChannel?.id}
            />

            {activeCall && (
              <LeafstyCallStage
                channel={activeCall.channel}
                currentUserId={currentUserId}
                currentUserImage={(client?.user as any)?.image}
                peerName={activeCall.peerName}
                peerImage={activeCall.peerImage}
                roomLabel={activeCall.roomLabel}
                startWithVideo={activeCall.video}
                minimized={callMinimized}
                onToggleMinimize={() => setCallMinimized((v) => !v)}
                onLeave={() => {
                  setActiveCall(null);
                  setCallMinimized(false);
                }}
              />
            )}
          </main>

      {typeof document !== "undefined" &&
        createPortal(
          <>
            <SleepCurfewOverlay />
            <IncomingCallBanner
              currentUserId={currentUserId}
              activeCallChannelId={
                activeCall ? String(activeCall.channel?.id || "") : null
              }
              onAccept={async (alert: IncomingCallAlert) => {
                let targetCh = activeChannel;
                if (client && alert.channelId) {
                  targetCh = client.channel(
                    alert.channelType || "messaging",
                    alert.channelId
                  );
                  await targetCh.watch?.().catch(() => {});
                  discordCtx?.setActiveChannel?.(targetCh);
                }
                const alertAny = alert as any;
                setCallMinimized(false);
                setActiveCall({
                  channel: targetCh,
                  video: Boolean(alertAny.video ?? alertAny.isVideo),
                  roomLabel:
                    alertAny.channelName ||
                    alertAny.roomLabel ||
                    alertAny.callerName ||
                    "Call",
                  peerName: alertAny.callerName,
                  peerImage: alertAny.callerImage || alertAny.fromImage,
                });
              }}
            />

            {showCreateServerModal && (
              <CreateServerForm
                onClose={() => setShowCreateServerModal(false)}
              />
            )}

            <UserContextMenu
              user={targetUserMenu?.user || null}
              position={targetUserMenu?.position || null}
              onClose={() => setTargetUserMenu(null)}
              onViewProfile={(u) =>
                setProfileUser({
                  id: u.id,
                  name: u.name,
                  image: u.image,
                  isCurrentUser: u.id === currentUserId,
                })
              }
              onMessage={handleOpenDmWithUser}
              onPoke={handlePokeUser}
            />

{profileUser && (
              <UserProfilePopover
                user={profileUser}
                onClose={() => setProfileUser(null)}
                onEditProfile={() => {
                  setProfileUser(null);
                  setSettingsInitialTab("profile");
                  setShowSettings(true);
                }}
                onSendQuickMessage={async (text) => {
                  const target = profileUser;
                  setProfileUser(null);
                  await handleOpenDmWithUser({
                    id: target.id,
                    name: target.name || target.id,
                    image: target.image,
                  });
                  if (text.trim()) {
                    const sorted = [currentUserId, target.id].sort();
                    const dmId = `dm-${sorted.join("-")}`;
                    await fetch("/api/messages", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({
                        channelType: "messaging",
                        channelId: dmId,
                        userId: currentUserId,
                        text: text.trim(),
                      }),
                    }).catch(() => {});
                  }
                }}
              />
            )}

            <UserSettingsModal
              isOpen={showSettings}
              initialTab={settingsInitialTab}
              onClose={() => setShowSettings(false)}
              onLogout={handleLogout}
            />

            <DmSettingsModal
              isOpen={showDmSettings}
              channel={activeChannel}
              isGroupDm={isGroupDm}
              currentUserId={currentUserId}
              onClose={() => setShowDmSettings(false)}
              onLeaveOrCloseChannel={() => discordCtx?.setActiveChannel?.(null)}
            />

            <LeafstyNewsModal
              isOpen={showNews}
              onClose={() => setShowNews(false)}
              currentUserId={currentUserId}
            />

            <LeafstyDialogHost />

            <RejoinCallPrompt
              hasActiveCall={Boolean(activeCall)}
              onRejoin={async (session) => {
                if (!client || !session.channelId) return;
                const targetCh = client.channel(
                  session.channelType || "messaging",
                  session.channelId
                );
                await targetCh.watch?.({ state: true }).catch(() => {});
                discordCtx?.setActiveChannel?.(targetCh);
                setCallMinimized(false);
                setActiveCall({
                  channel: targetCh,
                  video: session.video,
                  roomLabel: session.roomLabel,
                  peerName: session.peerName,
                  peerImage: session.peerImage,
                });
              }}
            />

<LeafstyShopModal
  isOpen={showShop}
  currentUserId={currentUserId}
  onClose={() => setShowShop(false)}
/>

<LeafstyModPanel
        isOpen={showModPanel}
        onClose={() => setShowModPanel(false)}
        currentUserId={currentUserId}
        activeChannel={activeChannel}
      />
<QuickSwitcherModal
  isOpen={showQuickSwitcher}
  onClose={() => setShowQuickSwitcher(false)}
  onOpenDm={(targetUserId) => handleOpenDirectMessage(targetUserId)}
/>
{showMarketModal && (
        <LeafstyShopModal
          isOpen={showMarketModal}
          onClose={() => setShowMarketModal(false)}
          currentUserId={currentUserId}
        />
      )}

{showGamesModal && (
        <div
          onClick={() => setShowGamesModal(false)}
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div onClick={(e) => e.stopPropagation()}>
            <LeafstyGamesModal
              onClose={() => setShowGamesModal(false)}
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


            {msgMenu && (
              <div
                style={{ top: msgMenu.y, left: msgMenu.x }}
                onClick={(e) => e.stopPropagation()}
                className="fixed z-50 w-48 rounded-xl bg-[#061410] border border-emerald-500/30 shadow-2xl py-1.5 text-xs text-emerald-50 select-none"
              >
                <button
                  type="button"
                  onClick={() => {
                    setReplyTo({
                      id: msgMenu.msg.id,
                      text: msgMenu.msg.text || "",
                      userName:
                        msgMenu.msg.user?.name ||
                        msgMenu.msg.user?.id ||
                        "User",
                    });
                    setMsgMenu(null);
                  }}
                  className="w-full px-3 py-1.5 text-left hover:bg-emerald-500/20 cursor-pointer"
                >
                  Reply
                </button>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(String(msgMenu.msg.text || ""));
                    setMsgMenu(null);
                  }}
                  className="w-full px-3 py-1.5 text-left hover:bg-emerald-500/20 cursor-pointer"
                >
                  Copy Message Text
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const u = msgMenu.msg.user || {};
                    setProfileUser({
                      id: String(u.id || ""),
                      name: u.name || String(u.id || "User"),
                      image: u.image,
                      isCurrentUser: String(u.id || "") === currentUserId,
                    });
                    setMsgMenu(null);
                  }}
                  className="w-full px-3 py-1.5 text-left hover:bg-emerald-500/20 text-emerald-300 cursor-pointer"
                >
                  View Profile Card
                </button>
                {String(msgMenu.msg.user?.id) === currentUserId && (
                  <button
                    type="button"
                    onClick={async () => {
                      const msgId = msgMenu.msg.id;
                      setMsgMenu(null);
                      setLocalMessages((prev) =>
                        prev.filter((m) => m.id !== msgId)
                      );
                      try {
                        await (client as any)?.deleteMessage?.(msgId);
                      } catch {}
                    }}
                    className="w-full px-3 py-1.5 text-left text-red-300 hover:bg-red-500/20 cursor-pointer"
                  >
                    Delete Message
                  </button>
                )}
              </div>
            )}
          </>,
          document.body
        )}
    </div>
  );
}