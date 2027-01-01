"use client";

import React, { useEffect, useState } from "react";
import { useChatContext } from "stream-chat-react";
import { useDiscordContext } from "../../../types/DiscordContext";
import * as e2ee from "../../../lib/e2ee";
import { isLeafstyAdmin } from "../../../lib/admins";
import VoiceNotePlayer from "../VoiceNotePlayer";
import PollCard from "../PollCard";
import { leafstyConfirm } from "../../LeafstyDialog";
import LeafDropCard from "../LeafDropCard";
import TwemojiText, { TwemojiImg } from "../../Twemoji";
import YouTubeEmbedCard, {
  extractYouTubeId,
  extractYouTubeUrl,
} from "../../YouTubeEmbedCard";
import LinkPreviewCard, { extractFirstUrl } from "../../LinkPreviewCard";
import {
  CornerUpLeft,
  Lock,
  Pencil,
  SmilePlus,
  Check,
  CheckCheck,
  X,
  FileText,
  Download,
  Ban,
  Flag,
  Trash2,
} from "lucide-react";
import { useFriendNicknames } from "@/lib/friendNicknames";
import { getMemberTopRole } from "@/lib/serverRoles";

const QUICK_REACTIONS = ["👍", "❤️", "😂", "🔥", "👀", "💀"];

export interface ReplyTarget {
  id: string;
  text: string;
  userName?: string;
}

export interface ReadReceiptUser {
  id: string;
  name: string;
  image?: string;
}

export interface CustomMessageProps {
  message: any;
  onReply?: (target: ReplyTarget) => void;
  onSelectUser?: (user: { id: string; name: string; image?: string }) => void;
  readBy?: ReadReceiptUser[];
}

function formatMessageDateTime(rawDate: any): string {
  if (rawDate === undefined || rawDate === null || rawDate === "") return "";

  let parsed: Date | null = null;

  if (rawDate instanceof Date) {
    parsed = rawDate;
  } else if (typeof rawDate === "object") {
    const inner =
      rawDate.created_at ??
      rawDate.createdAt ??
      rawDate.seconds ??
      rawDate.$date ??
      "";
    return formatMessageDateTime(inner);
  } else {
    const str = String(rawDate).trim();
    const asNum = Number(str);
    if (!Number.isNaN(asNum) && str !== "") {
      let ms = asNum;
      if (ms > 1e16) ms = Math.floor(ms / 1e6);
      else if (ms > 1e13) ms = Math.floor(ms / 1e3);
      else if (ms < 1e11) ms = ms * 1000;
      parsed = new Date(ms);
    } else {
      parsed = new Date(str);
    }
  }

  if (!parsed || Number.isNaN(parsed.getTime())) return "";

  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startOfMsg = new Date(
    parsed.getFullYear(),
    parsed.getMonth(),
    parsed.getDate()
  );
  const diffDays = Math.round(
    (startOfToday.getTime() - startOfMsg.getTime()) / (1000 * 60 * 60 * 24)
  );

  const timeStr = parsed.toLocaleTimeString([], {
    hour: "numeric",
    minute: "2-digit",
  });

  if (diffDays === 0) return `Today at ${timeStr}`;
  if (diffDays === 1) return `Yesterday at ${timeStr}`;

  const dateStr = parsed.toLocaleDateString([], {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
  return `${dateStr} ${timeStr}`;
}

function ChunkedVideoPlayer({
  chunkUrls,
  mimeType,
  title,
  onExpand,
}: {
  chunkUrls: string[];
  mimeType: string;
  title: string;
  onExpand: (blobUrl: string) => void;
}) {
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let cancelled = false;
    let createdUrl = "";

    (async () => {
      try {
        const buffers = await Promise.all(
          chunkUrls.map(async (u) => {
            const r = await fetch(u);
            if (!r.ok) throw new Error("Chunk fetch failed");
            return r.arrayBuffer();
          })
        );
        if (cancelled) return;
        const merged = new Blob(buffers, { type: mimeType || "video/mp4" });
        createdUrl = URL.createObjectURL(merged);
        setBlobUrl(createdUrl);
      } catch {
        if (!cancelled) setError(true);
      }
    })();

    return () => {
      cancelled = true;
      if (createdUrl) URL.revokeObjectURL(createdUrl);
    };
  }, [chunkUrls.join("|"), mimeType]);

  if (error) {
    return (
      <div className="px-3.5 py-2.5 rounded-2xl bg-red-950/40 border border-red-500/30 text-xs text-red-200">
        Could not load video parts for &ldquo;{title}&rdquo;.
      </div>
    );
  }

  if (!blobUrl) {
    return (
      <div className="px-4 py-6 rounded-2xl bg-[#04120e] border border-emerald-500/25 text-xs text-emerald-300 font-semibold max-w-xs sm:max-w-md">
        Assembling full-quality video ({chunkUrls.length} parts)...
      </div>
    );
  }

  return (
    <div className="max-w-xs sm:max-w-md rounded-2xl overflow-hidden border border-emerald-500/25 bg-[#04120e] shadow-lg">
      <video
        src={blobUrl}
        controls
        playsInline
        preload="metadata"
        className="w-full max-h-80 bg-black"
      />
      <div className="px-3 py-1.5 flex items-center justify-between gap-2 text-[11px] text-emerald-200/80 border-t border-emerald-500/15">
        <span className="truncate font-semibold">{title}</span>
        <button
          type="button"
          onClick={() => onExpand(blobUrl)}
          className="text-emerald-300 hover:underline font-bold shrink-0 cursor-pointer"
        >
          Expand
        </button>
      </div>
    </div>
  );
}

function ChunkedFileDownloadCard({
  chunkUrls,
  mimeType,
  title,
  sizeLabel,
}: {
  chunkUrls: string[];
  mimeType: string;
  title: string;
  sizeLabel: string;
}) {
  const [downloading, setDownloading] = useState(false);

  const handleAssembleAndDownload = async () => {
    if (downloading) return;
    setDownloading(true);
    try {
      const buffers = await Promise.all(
        chunkUrls.map(async (u) => {
          const r = await fetch(u);
          if (!r.ok) throw new Error("Chunk download failed");
          return r.arrayBuffer();
        })
      );
      const merged = new Blob(buffers, {
        type: mimeType || "application/octet-stream",
      });
      const url = URL.createObjectURL(merged);
      const a = document.createElement("a");
      a.href = url;
      a.download = title || "download";
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
    } catch {
      alert(`Could not assemble "${title}".`);
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="flex items-center gap-3 px-3.5 py-2.5 rounded-2xl bg-[#0d261e] border border-emerald-500/25 hover:border-emerald-400/60 transition max-w-xs sm:max-w-sm">
      <div className="w-9 h-9 rounded-xl bg-emerald-500/15 text-emerald-300 flex items-center justify-center shrink-0">
        <FileText className="w-5 h-5" />
      </div>
      <div className="min-w-0 flex-1">
        <div className="text-xs font-bold text-emerald-100 truncate">
          {title}
        </div>
        <div className="text-[10px] text-emerald-400/70">
          {sizeLabel} • {chunkUrls.length} parts
        </div>
      </div>
      <button
        type="button"
        onClick={handleAssembleAndDownload}
        disabled={downloading}
        title="Assemble & Download"
        className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-[11px] font-extrabold inline-flex items-center gap-1 shrink-0 cursor-pointer"
      >
        <Download className="w-3.5 h-3.5" />
        <span>{downloading ? "Saving..." : "Download"}</span>
      </button>
    </div>
  );
}

export default function CustomMessage(
{ 
  message, 
  onReply, 
  onSelectUser, 
  readBy = []}: CustomMessageProps) {
  const { client } = useChatContext() as any;
  const discordCtx = useDiscordContext() as any;
  const activeChannel = discordCtx?.activeChannel || null;

  const [decryptedText, setDecryptedText] = useState<string>("");
  const [isEditing, setIsEditing] = useState(false);
  const [editDraft, setEditDraft] = useState("");
  const [showReactBar, setShowReactBar] = useState(false);
  const [previewMedia, setPreviewMedia] = useState<{
    kind: "image" | "video" | "pdf";
    url: string;
    title: string;
  } | null>(null);
  const [localReactions, setLocalReactions] = useState<Record<string, number>>(
    {}
  );
  const [myReactions, setMyReactions] = useState<Record<string, boolean>>({});
  const [, setReadTick] = useState(0);
  const [, setProfileTick] = useState(0);

  useEffect(() => {
    const bumpProfile = () => setProfileTick((t) => t + 1);
    window.addEventListener("leafsty:profile-updated", bumpProfile);
    const sub = client?.on?.("user.updated", bumpProfile);
    return () => {
      window.removeEventListener("leafsty:profile-updated", bumpProfile);
      sub?.unsubscribe?.();
    };
  }, [client]);

  const currentUserId = String(client?.userID || client?.user?.id || "");
  const myUsername = String(
    (client?.user as any)?.name || currentUserId || ""
  ).toLowerCase();

  const msgUser = message?.user || {};
  const senderId = String(msgUser.id || "");
  const isOwn = senderId === currentUserId;
  const isAdmin = isLeafstyAdmin(currentUserId);

  const liveMemberUser =
    senderId && activeChannel?.state?.members?.[senderId]?.user
      ? activeChannel.state.members[senderId].user
      : null;

  const liveSelfUser = isOwn && client?.user ? (client.user as any) : null;

  const senderName =
    liveSelfUser?.displayName ||
    liveSelfUser?.name ||
    liveMemberUser?.displayName ||
    liveMemberUser?.name ||
    msgUser.displayName ||
    msgUser.name ||
    senderId ||
    "LeafyUser";

  const senderImage =
    liveSelfUser?.image ||
    liveMemberUser?.image ||
    msgUser.image ||
    "";

  const [isBlocked, setIsBlocked] = useState<boolean>(() => {
    try {
      const list: string[] = JSON.parse(
        localStorage.getItem("leafsty_blocked_users") || "[]"
      );
      return Boolean(senderId) && list.includes(senderId.toLowerCase());
    } catch {
      return false;
    }
  });
  const [showBlockedMsg, setShowBlockedMsg] = useState(false);
  const [showReportModal, setShowReportModal] = useState(false);
  const [reportReason, setReportReason] = useState("Harassment or bullying");
  const [reportDetails, setReportDetails] = useState("");
  const [reportSubmitting, setReportSubmitting] = useState(false);
  const myUserId = String(
    client?.userID || (client?.user as any)?.id || ""
  ).toLowerCase();
  const friendNicknames = useFriendNicknames(myUserId);
  const customFriendNick = senderId
    ? friendNicknames[senderId.toLowerCase()] || ""
    : "";
  const effectiveSenderName = customFriendNick || senderName;
  const discordCtx = useDiscordContext() as any;
  const activeServer = discordCtx?.activeServer || null;
  const senderTopRole = useMemo(
  () => getMemberTopRole(activeServer, senderId),
  [activeServer, senderId]
  );
  const isServerOwner = Boolean(
  activeServer &&
    senderId &&
    String(activeServer.ownerId || "").toLowerCase() ===
      senderId.toLowerCase()
);
  useEffect(() => {
    const syncBlocked = () => {
      try {
        const list: string[] = JSON.parse(
          localStorage.getItem("leafsty_blocked_users") || "[]"
        );
        setIsBlocked(Boolean(senderId) && list.includes(senderId.toLowerCase()));
      } catch {}
    };
    window.addEventListener("leafsty:blocked-updated", syncBlocked);
    return () =>
      window.removeEventListener("leafsty:blocked-updated", syncBlocked);
  }, [senderId]);

  const handleToggleBlockUser = async () => {
    if (!senderId || isOwn) return;
    const targetLower = senderId.toLowerCase();
    const nextBlocked = !isBlocked;
    try {
      const prev: string[] = JSON.parse(
        localStorage.getItem("leafsty_blocked_users") || "[]"
      );
      const next = nextBlocked
        ? Array.from(new Set([...prev, targetLower]))
        : prev.filter((id) => id !== targetLower);
      localStorage.setItem("leafsty_blocked_users", JSON.stringify(next));
      setIsBlocked(nextBlocked);
      window.dispatchEvent(new Event("leafsty:blocked-updated"));
    } catch {}

    await fetch("/api/moderation", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: nextBlocked ? "block" : "unblock",
        userId: currentUserId,
        targetUserId: targetLower,
      }),
    }).catch(() => {});
  };

  const handleSubmitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!senderId || reportSubmitting) return;
    setReportSubmitting(true);
    try {
      await fetch("/api/moderation", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "report",
          userId: currentUserId,
          targetUserId: senderId.toLowerCase(),
          reason: reportReason,
          details: reportDetails.trim(),
        }),
      });
      setShowReportModal(false);
      setReportDetails("");
    } finally {
      setReportSubmitting(false);
    }
  };

  const handleDeleteMessage = async () => {
    const ok = await leafstyConfirm({
      title: "Delete Message",
      danger: true,
      message: "Are you sure you want to permanently delete this message?",
    });
    if (!ok) return;

    const msgId = String(message.id || "");
    window.dispatchEvent(
      new CustomEvent("leafsty:message-deleted", { detail: { id: msgId } })
    );

    try {
      await client?.deleteMessage?.(msgId);
    } catch {}

    await fetch("/api/moderation", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "delete-message",
        userId: currentUserId,
        targetUserId: senderId || currentUserId,
        senderId,
        messageId: msgId,
      }),
    }).catch(() => {});
  };

  const handleAdminDeleteUser = async () => {
    if (!senderId || !isAdmin) return;
    const ok = await leafstyConfirm({
      title: "Delete User Account",
      danger: true,
      message: `Admin Action: Permanently delete user @${senderName} and their messages?`,
    });
    if (!ok) return;
    const res = await fetch("/api/moderation", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "delete-user",
        userId: currentUserId,
        targetUserId: senderId.toLowerCase(),
      }),
    });
    if (res.ok) {
      window.dispatchEvent(new Event("leafsty:channels-updated"));
    }
  };
  const rawText = typeof message?.text === "string" ? message.text : "";
  const cidParts = String(message?.cid || "").split(":");
  const roomId = cidParts.at(1) || "leafsty-default-room";

  useEffect(() => {
    if (!activeChannel?.on) return;
    const bump = () => setReadTick((t) => t + 1);
    const sub = activeChannel.on("message.read", bump);
    return () => sub?.unsubscribe?.();
  }, [activeChannel]);

  useEffect(() => {
    let cancelled = false;
    if (!rawText) {
      setDecryptedText("");
      return;
    }

    (async () => {
      try {
        const mod = e2ee as any;
        const decryptFn =
          mod.decryptRoomText ||
          mod.decryptMessage ||
          mod.decryptText ||
          mod.decrypt;
        const plain =
          typeof decryptFn === "function"
            ? await decryptFn(rawText, roomId)
            : rawText;
        if (!cancelled) {
          setDecryptedText(typeof plain === "string" && plain ? plain : rawText);
        }
      } catch {
        if (!cancelled) {
          setDecryptedText(rawText);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [rawText, roomId]);

  useEffect(() => {
    const counts: Record<string, number> = {};
    const mine: Record<string, boolean> = {};

    if (
      message?.reaction_counts &&
      typeof message.reaction_counts === "object"
    ) {
      for (const [k, v] of Object.entries(message.reaction_counts)) {
        if (k.startsWith("poll_vote_")) continue;
        if (typeof v === "number" && v > 0) counts[k] = v;
      }
    }
    if (Array.isArray(message?.own_reactions)) {
      for (const r of message.own_reactions) {
        if (r?.type && !String(r.type).startsWith("poll_vote_")) {
          mine[String(r.type)] = true;
        }
      }
    }
    setLocalReactions(counts);
    setMyReactions(mine);
  }, [message?.id, message?.reaction_counts, message?.own_reactions]);

  if (!message) return null;

  if (isBlocked && !isOwn && !showBlockedMsg) {
    return (
      <div className="px-3 py-1.5 my-0.5 rounded-xl bg-[#081914]/70 border border-emerald-500/15 flex items-center justify-between text-[11px] text-emerald-300/60">
        <span className="inline-flex items-center gap-1.5">
          <Ban className="w-3.5 h-3.5 text-amber-400/80" />
          <span>Message from blocked user @{senderName}</span>
        </span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowBlockedMsg(true)}
            className="hover:text-emerald-200 underline cursor-pointer"
          >
            Show
          </button>
          <button
            type="button"
            onClick={handleToggleBlockUser}
            className="text-amber-300 hover:underline font-bold cursor-pointer"
          >
            Unblock
          </button>
        </div>
      </div>
    );
  }

  const formattedDateTime = formatMessageDateTime(
    message.created_at ??
      message.createdAt ??
      message.updated_at ??
      message.updatedAt ??
      message.timestamp
  );

  const seenByUsers = (() => {
    if (!isOwn || !activeChannel?.state?.read || !message.created_at) return [];
    const msgTime = new Date(message.created_at).getTime();
    if (Number.isNaN(msgTime)) return [];

    const stateMessages: any[] = Array.isArray(activeChannel.state.messages)
      ? activeChannel.state.messages
      : [];
    const nextOwnMsg = stateMessages.find(
      (m: any) =>
        String(m?.user?.id || "") === currentUserId &&
        new Date(m?.created_at || 0).getTime() > msgTime
    );
    const nextOwnTime = nextOwnMsg
      ? new Date(nextOwnMsg.created_at).getTime()
      : Infinity;

    const readers: Array<{ id: string; name: string; image?: string }> = [];
    for (const [uid, entry] of Object.entries(
      activeChannel.state.read as Record<string, any>
    )) {
      if (!uid || uid === currentUserId) continue;
      const readTime = entry?.last_read
        ? new Date(entry.last_read).getTime()
        : 0;
      if (readTime >= msgTime && readTime < nextOwnTime) {
        readers.push({
          id: uid,
          name: entry?.user?.name || uid,
          image: entry?.user?.image,
        });
      }
    }
    return readers;
  })();

  const attachments = Array.isArray(message.attachments)
    ? message.attachments
    : [];

    const hasMediaAttachment = attachments.some((att: any) =>
    Boolean(
      att?.image_url ||
        att?.thumb_url ||
        att?.asset_url ||
        att?.type === "leafsty_poll" ||
        att?.type === "leafsty_voice" ||
        att?.type === "leafsty_sticker" ||
        att?.type === "leafsty_drop"
    )
  );

  const hasPollAttachment = attachments.some(
    (att: any) => att?.type === "leafsty_poll"
  );

  const displayBody = (decryptedText || rawText).trim();
  const youtubeVideoId = extractYouTubeId(displayBody);
  const youtubeOriginalUrl = extractYouTubeUrl(displayBody);
  const firstUrl = !youtubeVideoId ? extractFirstUrl(displayBody) : null;

  const shouldShowText =
    Boolean(displayBody) &&
    !hasPollAttachment &&
    !(displayBody.toUpperCase() === "GIF" && hasMediaAttachment);

  const isEdited = Boolean(
    message.message_text_updated_at ||
      (message.updated_at &&
        message.created_at &&
        new Date(message.updated_at).getTime() -
          new Date(message.created_at).getTime() >
          2000)
  );

  const handleToggleReaction = async (emoji: string) => {
    setShowReactBar(false);
    const already = Boolean(myReactions[emoji]);

    setMyReactions((prev) => ({ ...prev, [emoji]: !already }));
    setLocalReactions((prev) => {
      const nextCount = Math.max(0, (prev[emoji] || 0) + (already ? -1 : 1));
      const copy = { ...prev };
      if (nextCount === 0) delete copy[emoji];
      else copy[emoji] = nextCount;
      return copy;
    });

    try {
      if (already) {
        await activeChannel?.deleteReaction?.(message.id, emoji);
      } else {
        await activeChannel?.sendReaction?.(message.id, { type: emoji });
      }
    } catch {}
  };

  const handleSaveEdit = async () => {
    const nextText = editDraft.trim();
    if (!nextText || nextText === displayBody) {
      setIsEditing(false);
      return;
    }
    setDecryptedText(nextText);
    setIsEditing(false);
    try {
      await client?.updateMessage?.({
        id: message.id,
        text: nextText,
      });
    } catch {}
  };

  const renderFormattedText = (text: string) => {
    const tokenRegex =
      /(https?:\/\/[^\s]+|@[a-zA-Z0-9_.-]+|\*\*\*[^*\n]+?\*\*\*|\*\*[^*\n]+?\*\*|\*[^*\n]+?\*|~~[^~\n]+?~~|`[^`\n]+?`|\|\|[^|\n]+?\|\|)/g;

    const tokens = text.split(tokenRegex);
    return tokens.map((part, i) => {
      if (!part) return null;

      if (/^https?:\/\//.test(part)) {
        return (
          <a
            key={i}
            href={part}
            target="_blank"
            rel="noopener noreferrer"
            className="text-emerald-300 underline hover:text-emerald-200 break-all"
          >
            {part}
          </a>
        );
      }

      if (/^@[a-zA-Z0-9_.-]+$/.test(part)) {
        const handle = part.slice(1).toLowerCase();
        const isMe =
          handle === "everyone" ||
          handle === "here" ||
          (myUsername && handle === myUsername) ||
          (currentUserId && handle === currentUserId.toLowerCase());

        return (
          <span
            key={i}
            className={`inline-block px-1.5 py-0.2 rounded-md font-bold transition ${
              isMe
                ? "bg-amber-400/25 text-amber-200 border border-amber-400/40"
                : "bg-emerald-500/20 text-emerald-200 hover:bg-emerald-500/30"
            }`}
          >
            {part}
          </span>
        );
      }

      if (part.startsWith("***") && part.endsWith("***") && part.length > 6) {
        return (
          <strong key={i} className="font-extrabold italic text-white">
            {part.slice(3, -3)}
          </strong>
        );
      }

      if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
        return (
          <strong key={i} className="font-extrabold text-white">
            {part.slice(2, -2)}
          </strong>
        );
      }

      if (part.startsWith("*") && part.endsWith("*") && part.length > 2) {
        return (
          <em key={i} className="italic text-emerald-100">
            {part.slice(1, -1)}
          </em>
        );
      }

      if (part.startsWith("~~") && part.endsWith("~~") && part.length > 4) {
        return (
          <del key={i} className="line-through text-emerald-300/60">
            {part.slice(2, -2)}
          </del>
        );
      }

      if (part.startsWith("`") && part.endsWith("`") && part.length > 2) {
        return (
          <code
            key={i}
            className="px-1.5 py-0.5 rounded-md bg-[#04120e] border border-emerald-500/25 font-mono text-xs text-emerald-200"
          >
            {part.slice(1, -1)}
          </code>
        );
      }

      if (part.startsWith("||") && part.endsWith("||") && part.length > 4) {
        return (
          <span
            key={i}
            onClick={(e) => {
              e.currentTarget.classList.remove(
                "bg-emerald-950",
                "text-transparent"
              );
              e.currentTarget.classList.add(
                "bg-emerald-500/20",
                "text-emerald-100"
              );
            }}
            title="Click to reveal spoiler"
            className="px-1.5 py-0.5 rounded-md bg-emerald-950 text-transparent select-none cursor-pointer transition"
          >
            {part.slice(2, -2)}
          </span>
        );
      }

      return <React.Fragment key={i}>{part}</React.Fragment>;
    });
  };
  return (
    <div
      id={`msg-${message.id}`}
      className="group relative flex items-start gap-3 px-2 py-1.5 rounded-xl hover:bg-emerald-500/5 transition-colors duration-300"
    >
      <button
        type="button"
        onClick={() =>
          senderId &&
          onSelectUser?.({
            id: senderId,
            name: senderName,
            image: senderImage || undefined,
          })
        }
        className="w-9 h-9 rounded-full bg-emerald-600 text-white font-extrabold text-xs flex items-center justify-center overflow-hidden shrink-0 mt-0.5 cursor-pointer hover:ring-2 hover:ring-emerald-400/50 transition"
      >
        {senderImage ? (
          <img
            src={senderImage}
            alt={senderName}
            className="w-full h-full object-cover"
          />
        ) : (
          senderName.charAt(0).toUpperCase()
        )}
      </button>

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() =>
              senderId &&
              onSelectUser?.({
                id: senderId,
                name: senderName,
                image: senderImage || undefined,
              })
            }
            className={`text-xs font-extrabold hover:underline cursor-pointer ${
              isOwn ? "text-emerald-300" : "text-emerald-50"
            }`}
          >
              {effectiveSenderName}
          </button>
          <span
            style={{ display: "inline-flex" }}
            className="items-center gap-1.5 shrink-0 min-w-fit text-[10px] text-emerald-300/75 font-medium whitespace-nowrap"
          >
            <span>{formattedDateTime}</span>
            <Lock className="w-2.5 h-2.5 text-emerald-400/50 shrink-0" />
          </span>
          {isOwn && seenByUsers.length > 0 && (
            <span
              title={`Seen by ${seenByUsers.map((u) => u.name).join(", ")}`}
              className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-400"
            >
              <CheckCheck className="w-3 h-3" />
              <span>Seen</span>
            </span>
          )}
          <div className="opacity-0 group-hover:opacity-100 flex items-center gap-0.5 ml-auto bg-[#081914] border border-emerald-500/20 rounded-lg px-1 py-0.5 transition">
            <button
              type="button"
              onClick={() => setShowReactBar((v) => !v)}
              title="Add Reaction"
              className="p-1 rounded text-emerald-300/75 hover:text-emerald-50 hover:bg-emerald-500/15 cursor-pointer"
            >
              <SmilePlus className="w-3.5 h-3.5" />
            </button>

            {onReply && (
              <button
                type="button"
                onClick={() =>
                  onReply({
                    id: String(message.id),
                    text: shouldShowText
                      ? displayBody
                      : hasPollAttachment
                      ? "Live Poll"
                      : "Attachment",
                    userName: senderName,
                  })
                }
                title="Reply"
                className="p-1 rounded text-emerald-300/75 hover:text-emerald-50 hover:bg-emerald-500/15 cursor-pointer"
              >
                <CornerUpLeft className="w-3.5 h-3.5" />
              </button>
            )}

            {isOwn && shouldShowText && !isEditing && (
              <button
                type="button"
                onClick={() => {
                  setEditDraft(displayBody);
                  setIsEditing(true);
                }}
                title="Edit Message"
                className="p-1 rounded text-emerald-300/75 hover:text-emerald-50 hover:bg-emerald-500/15 cursor-pointer"
              >
                <Pencil className="w-3.5 h-3.5" />
              </button>
            )}
            {!isOwn && senderId && (
              <>
                <button
                  type="button"
                  onClick={handleToggleBlockUser}
                  title={isBlocked ? `Unblock ${senderName}` : `Block ${senderName}`}
                  className={`p-1 rounded cursor-pointer ${
                    isBlocked
                      ? "text-amber-300 bg-amber-500/15"
                      : "text-emerald-300/75 hover:text-amber-300 hover:bg-amber-500/15"
                  }`}
                >
                  <Ban className="w-3.5 h-3.5" />
                </button>

                <button
                  type="button"
                  onClick={() => setShowReportModal(true)}
                  title={`Report ${senderName}`}
                  className="p-1 rounded text-emerald-300/75 hover:text-orange-300 hover:bg-orange-500/15 cursor-pointer"
                >
                  <Flag className="w-3.5 h-3.5" />
                </button>
              </>
            )}

            {(isOwn || isAdmin) && (
              <button
                type="button"
                onClick={handleDeleteMessage}
                title="Delete Message"
                className="p-1 rounded text-emerald-300/75 hover:text-red-300 hover:bg-red-500/15 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}

            {!isOwn && isAdmin && senderId && (
              <button
                type="button"
                onClick={handleAdminDeleteUser}
                title={`Admin: Delete User @${senderName}`}
                className="px-1.5 py-0.5 rounded bg-red-500/15 hover:bg-red-500/30 text-[10px] font-extrabold text-red-300 cursor-pointer"
              >
                Ban/Del
              </button>
            )}
            {isServerOwner && (
  <span className="px-1.5 py-0.5 rounded-md bg-amber-500/20 border border-amber-400/40 text-[9px] font-black uppercase tracking-wider text-amber-300 leading-none shrink-0">
    👑 Owner
  </span>
)}
{senderTopRole && (
  <span
    style={{
      color: senderTopRole.color || "#6ee7b7",
      borderColor: `${senderTopRole.color || "#34d399"}55`,
      backgroundColor: `${senderTopRole.color || "#10b981"}18`,
    }}
    className="px-1.5 py-0.5 rounded-md border text-[9px] font-black uppercase tracking-wider leading-none shrink-0 inline-flex items-center gap-1"
  >
    {senderTopRole.icon && <span>{senderTopRole.icon}</span>}
    <span>{senderTopRole.name}</span>
  </span>
)}
          </div>
        </div>

        {showReactBar && (
          <div className="mt-1 inline-flex items-center gap-1 px-2 py-1 rounded-xl bg-[#061410] border border-emerald-500/30 shadow-lg">
            {QUICK_REACTIONS.map((emoji) => (
              <button
                key={emoji}
                type="button"
                onClick={() => handleToggleReaction(emoji)}
                className="text-base hover:scale-125 transition-transform px-1 cursor-pointer"
              >
                <TwemojiImg emoji={emoji} className="w-4 h-4 inline-block select-none" />
              </button>
            ))}
          </div>
        )}

        {message.quoted_message && (
          <button
            type="button"
            onClick={() => {
              const targetEl = document.getElementById(
                `msg-${message.quoted_message.id}`
              );
              if (targetEl) {
                targetEl.scrollIntoView({
                  behavior: "smooth",
                  block: "center",
                });
                targetEl.classList.add("bg-emerald-500/20");
                setTimeout(
                  () => targetEl.classList.remove("bg-emerald-500/20"),
                  1400
                );
              }
            }}
            className="mt-1 mb-1.5 flex items-center gap-1.5 pl-2.5 py-1 pr-3 rounded-lg bg-[#0d261e]/80 border-l-2 border-emerald-400 text-[11px] text-emerald-300/80 hover:text-emerald-100 hover:bg-[#0d261e] max-w-full transition cursor-pointer text-left"
          >
            <CornerUpLeft className="w-3 h-3 text-emerald-400 shrink-0" />
            <span className="font-extrabold text-emerald-200 shrink-0">
              @{message.quoted_message.user?.name || "Reply"}
            </span>
            <span className="truncate opacity-85">
              {message.quoted_message.text || "Attachment"}
            </span>
          </button>
        )}

        {isEditing ? (
          <div className="mt-1.5 flex items-center gap-1.5">
            <input
              type="text"
              value={editDraft}
              onChange={(e) => setEditDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") handleSaveEdit();
                if (e.key === "Escape") setIsEditing(false);
              }}
              autoFocus
              className="flex-1 px-3 py-1.5 rounded-lg bg-[#0d261e] border border-emerald-400 text-sm text-emerald-50 focus:outline-none"
            />
            <button
              type="button"
              onClick={handleSaveEdit}
              title="Save Edit"
              className="p-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setIsEditing(false)}
              title="Cancel"
              className="p-1.5 rounded-lg bg-[#0d261e] text-emerald-300 hover:text-white cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        ) : (
          shouldShowText && (
            <p className="mt-0.5 text-sm text-emerald-50/95 whitespace-pre-wrap break-words leading-relaxed">
              {renderFormattedText(displayBody)}
              {isEdited && (
                <span className="ml-1.5 text-[10px] text-emerald-300/45">
                  (edited)
                </span>
              )}
            </p>
          )
        )}

        {!isEditing && youtubeVideoId && (
          <YouTubeEmbedCard
            videoId={youtubeVideoId}
            originalUrl={youtubeOriginalUrl || undefined}
            messageId={String(message.id)}
            activeChannel={activeChannel}
          />
        )}

        {!isEditing && !youtubeVideoId && firstUrl && (
          <LinkPreviewCard url={firstUrl} />
        )}
        {attachments.length > 0 && (
          <div className="mt-1.5 flex flex-wrap gap-2">
            {attachments.map((att: any, idx: number) => {
              if (
                youtubeVideoId &&
                (att?.og_scrape_url || att?.title_link) &&
                extractYouTubeId(String(att.og_scrape_url || att.title_link))
              ) {
                return null;
              }

              if (att?.type === "leafsty_poll") {
                let parsedPoll: { question?: string; options?: string[] } = {};
                if (typeof att?.text === "string" && att.text.startsWith("{")) {
                  try {
                    parsedPoll = JSON.parse(att.text);
                  } catch {}
                }
                const pollQuestion = String(
                  att.question || parsedPoll.question || att.title || "Poll"
                );
                const pollOptions = Array.isArray(att.options)
                  ? att.options.map(String)
                  : Array.isArray(parsedPoll.options)
                  ? parsedPoll.options.map(String)
                  : [];

                if (pollOptions.length >= 2) {
                  return (
                    <PollCard
                      key={idx}
                      message={message}
                      question={pollQuestion}
                      options={pollOptions}
                      activeChannel={activeChannel}
                    />
                  );
                }
              }

              if (att?.type === "leafsty_drop" && att?.dropId) {
                return (
                  <LeafDropCard
                    key={idx}
                    dropId={String(att.dropId)}
                    amount={Number(att.amount || 0)}
                    senderName={String(att.senderName || senderName)}
                    createdAt={Number(att.createdAt || 0)}
                    activeChannel={activeChannel}
                  />
                );
              }

              if (att?.type === "leafsty_voice" && att?.asset_url) {
                return (
                  <VoiceNotePlayer
                    key={idx}
                    src={att.asset_url}
                    duration={Number(att.duration || 0)}
                    waveform={att.waveform}
                  />
                );
              }

              if (
                att?.type === "leafsty_sticker" &&
                (att?.image_url || att?.thumb_url)
              ) {
                const stickerUrl = att.image_url || att.thumb_url;
                return (
                  <div key={idx} className="py-0.5">
                    <img
                      src={stickerUrl}
                      alt={att?.title || "Sticker"}
                      title={att?.title || "Sticker"}
                      referrerPolicy="no-referrer"
                      className="w-32 h-32 sm:w-36 sm:h-36 object-contain hover:scale-105 transition-transform select-none"
                    />
                  </div>
                );
              }                

              if (att?.type === "leafsty_call") {
                return (
                  <div
                    key={idx}
                    className="inline-flex items-center gap-2.5 px-3.5 py-2 rounded-2xl bg-emerald-500/15 border border-emerald-400/35 text-xs font-bold text-emerald-100"
                  >
                    <span>
                      {att.callerName || senderName} started a{" "}
                      {att.withVideo ? "video" : "voice"} call
                    </span>
                  </div>
                );
              }

              const imgSrc = att?.image_url || att?.thumb_url;
              const fileHref = att?.asset_url || imgSrc;
              if (!fileHref) return null;

              const mime = String(att?.mime_type || "").toLowerCase();
              const titleLower = String(att?.title || fileHref).toLowerCase();

              const isVideo =
                att?.type === "video" ||
                mime.startsWith("video/") ||
                /\.(mp4|webm|mov|m4v|ogg)(\?|$)/i.test(titleLower);

              const isAudio =
                att?.type === "audio" ||
                mime.startsWith("audio/") ||
                /\.(mp3|wav|m4a|aac|flac)(\?|$)/i.test(titleLower);

              const isPdf =
                mime === "application/pdf" || /\.pdf(\?|$)/i.test(titleLower);

              const chunkMarker = "#leafsty_chunks=";
              const chunkIdx = String(fileHref).indexOf(chunkMarker);
              if (chunkIdx !== -1) {
                let parsedChunks: string[] = [];
                try {
                  parsedChunks = JSON.parse(
                    decodeURIComponent(
                      String(fileHref).slice(chunkIdx + chunkMarker.length)
                    )
                  );
                } catch {}

                if (Array.isArray(parsedChunks) && parsedChunks.length > 0) {
                  if (isVideo) {
                    return (
                      <ChunkedVideoPlayer
                        key={idx}
                        chunkUrls={parsedChunks}
                        mimeType={att?.mime_type || "video/mp4"}
                        title={att?.title || "Video"}
                        onExpand={(url: string) =>
                          setPreviewMedia({
                            kind: "video",
                            url,
                            title: att?.title || "Video",
                          })
                        }
                      />
                    );
                  }
   
                  const sizeBytes = Number(att?.file_size || 0);
                  const sizeLabel =
                    sizeBytes >= 1024 * 1024 * 1024
                      ? `${(sizeBytes / (1024 * 1024 * 1024)).toFixed(2)} GB`
                      : sizeBytes >= 1024 * 1024
                      ? `${(sizeBytes / (1024 * 1024)).toFixed(1)} MB`
                      : sizeBytes > 0
                      ? `${(sizeBytes / 1024).toFixed(1)} KB`
                      : "Large File";
   
                  return (
                    <ChunkedFileDownloadCard
                      key={idx}
                      chunkUrls={parsedChunks}
                      mimeType={att?.mime_type || "application/octet-stream"}
                      title={att?.title || "Attachment"}
                      sizeLabel={sizeLabel}
                    />
                  );
                }   
              }

              if (isVideo) {
                return (
                  <div
                    key={idx}
                    className="max-w-xs sm:max-w-md rounded-2xl overflow-hidden border border-emerald-500/25 bg-[#04120e] shadow-lg"
                  >
                    <video
                      src={fileHref}
                      controls
                      playsInline
                      preload="metadata"
                      className="w-full max-h-80 bg-black"
                    />
                    <div className="px-3 py-1.5 flex items-center justify-between gap-2 text-[11px] text-emerald-200/80 border-t border-emerald-500/15">
                      <span className="truncate font-semibold">
                        {att?.title || "Video"}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setPreviewMedia({
                            kind: "video",
                            url: fileHref,
                            title: att?.title || "Video",
                          })
                        }
                        className="text-emerald-300 hover:underline font-bold shrink-0 cursor-pointer"
                      >
                        Expand
                      </button>
                    </div>
                  </div>
                );
              }

              if (isAudio) {
                return (
                  <div
                    key={idx}
                    className="p-3 rounded-2xl bg-[#0d261e] border border-emerald-500/25 max-w-xs sm:max-w-sm space-y-1.5"
                  >
                    <div className="text-xs font-bold text-emerald-100 truncate">
                      {att?.title || "Audio File"}
                    </div>
                    <audio
                      src={fileHref}
                      controls
                      preload="metadata"
                      className="w-full h-8"
                    />
                  </div>
                );
              }

              const isGif =
                mime === "image/gif" || /\.gif(\?|$)/i.test(titleLower);

              if (isGif) {
                const gifBytes = Number(att?.file_size || 0);
                const gifSizeLabel =
                  gifBytes >= 1024 * 1024 * 1024
                    ? `${(gifBytes / (1024 * 1024 * 1024)).toFixed(2)} GB`
                    : gifBytes >= 1024 * 1024
                    ? `${(gifBytes / (1024 * 1024)).toFixed(1)} MB`
                    : gifBytes > 0
                    ? `${(gifBytes / 1024).toFixed(1)} KB`
                    : "";

                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() =>
                      setPreviewMedia({
                        kind: "image",
                        url: fileHref,
                        title: att?.title || "Animated GIF",
                      })
                    }
                    className="relative block rounded-2xl overflow-hidden border border-emerald-500/25 hover:border-emerald-400/60 transition bg-[#061410] cursor-zoom-in"
                  >
                    <img
                      src={fileHref}
                      alt={att?.title || "GIF"}
                      className="max-w-xs sm:max-w-sm max-h-72 object-contain"
                    />
                    <span className="absolute bottom-2 left-2 px-1.5 py-0.5 rounded-md bg-black/70 text-[10px] font-extrabold text-emerald-200 backdrop-blur-xs">
                      GIF{gifSizeLabel ? ` · ${gifSizeLabel}` : ""}
                    </span>
                  </button>
                );
              }

              const isFileCard =
                att?.type === "file" || (!imgSrc && Boolean(att?.asset_url));

              if (isFileCard) {
                const sizeBytes = Number(att?.file_size || 0);
                const sizeLabel =
                  sizeBytes >= 1024 * 1024 * 1024
                    ? `${(sizeBytes / (1024 * 1024 * 1024)).toFixed(2)} GB`
                    : sizeBytes >= 1024 * 1024
                    ? `${(sizeBytes / (1024 * 1024)).toFixed(1)} MB`
                    : sizeBytes > 0
                    ? `${(sizeBytes / 1024).toFixed(1)} KB`
                    : "Attachment";

                    return (
                      <div
                        key={idx}
                        className="flex items-center gap-3 px-3.5 py-2.5 rounded-2xl bg-[#0d261e] border border-emerald-500/25 hover:border-emerald-400/60 transition max-w-xs sm:max-w-sm"
                      >
                        <div className="w-9 h-9 rounded-xl bg-emerald-500/15 text-emerald-300 flex items-center justify-center shrink-0">
                          <FileText className="w-5 h-5" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-bold text-emerald-100 truncate">
                            {att?.title || "File Attachment"}
                          </div>
                          <div className="text-[10px] text-emerald-400/70">
                            {sizeLabel}
                          </div>
                        </div>
                        {isPdf && (
                          <button
                            type="button"
                            onClick={() =>
                              setPreviewMedia({
                                kind: "pdf",
                                url: fileHref,
                                title: att?.title || "Document.pdf",
                              })
                            }
                            className="px-2 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[10px] font-extrabold cursor-pointer shrink-0"
                          >
                            View
                          </button>
                        )}
                        <a
                          href={fileHref}
                          download={att?.title || "attachment"}
                          title="Download"
                          className="p-1.5 rounded-lg hover:bg-emerald-500/20 text-emerald-300/75 hover:text-white shrink-0"
                        >
                          <Download className="w-4 h-4" />
                        </a>
                      </div>
                    );
                  }
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() =>
                        setPreviewMedia({
                          kind: "image",
                          url: imgSrc,
                          title: att?.title || "Image",
                        })
                      }
                      className="block rounded-2xl overflow-hidden border border-emerald-500/20 hover:border-emerald-400/60 transition bg-[#061410] cursor-zoom-in"
                    >
                      <img
                        src={imgSrc}
                        alt={att?.title || "Attachment"}
                        loading="lazy"
                        className="max-w-xs sm:max-w-sm max-h-72 object-contain"
                      />
                    </button>
                  );
                })}
              </div>
            )}
    
            {Object.keys(localReactions).length > 0 && (
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {Object.entries(localReactions).map(([emoji, count]) => (
                  <button
                    key={emoji}
                    type="button"
                    onClick={() => handleToggleReaction(emoji)}
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-bold border transition cursor-pointer ${
                      myReactions[emoji]
                        ? "bg-emerald-500/25 border-emerald-400/50 text-emerald-100"
                        : "bg-[#0d261e] border-emerald-500/20 text-emerald-200/80 hover:border-emerald-400/40"
                    }`}
                  >
                    <span><TwemojiImg emoji={emoji} className="w-4 h-4 inline-block select-none" /></span>
                    <span className="text-[11px]">{count}</span>
                  </button>
                ))}
              </div>
            )}
    
            {isOwn && seenByUsers.length > 0 && (
              <div className="mt-1 flex items-center justify-end gap-1">
                {seenByUsers.map((reader) => (
                  <div
                    key={reader.id}
                    title={`Seen by ${reader.name}`}
                    className="w-4 h-4 rounded-full bg-emerald-600 text-white text-[8px] font-extrabold flex items-center justify-center overflow-hidden ring-1 ring-[#0a1d17]"
                  >
                    {reader.image ? (
                      <img
                        src={reader.image}
                        alt={reader.name}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      reader.name.charAt(0).toUpperCase()
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
    
          {previewMedia && (
            <div
              onClick={() => setPreviewMedia(null)}
              className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4"
            >
              <div
                onClick={(e) => e.stopPropagation()}
                className="relative max-w-4xl w-full max-h-[90vh] rounded-2xl bg-[#081914] border border-emerald-500/30 p-3 flex flex-col gap-2.5 shadow-2xl"
              >
                <div className="flex items-center justify-between px-2">
                  <span className="text-xs font-extrabold text-emerald-100 truncate">
                    {previewMedia.title}
                  </span>
                  <div className="flex items-center gap-2">
                    <a
                      href={previewMedia.url}
                      download={previewMedia.title}
                      className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold inline-flex items-center gap-1"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Save</span>
                    </a>
                    <button
                      type="button"
                      onClick={() => setPreviewMedia(null)}
                      className="p-1.5 rounded-lg bg-[#0d261e] text-emerald-200 hover:text-white cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>
    
                <div className="flex-1 min-h-0 flex items-center justify-center overflow-auto rounded-xl bg-black/60">
                  {previewMedia.kind === "image" && (
                    <img
                      src={previewMedia.url}
                      alt={previewMedia.title}
                      className="max-h-[78vh] max-w-full object-contain"
                    />
                  )}
                  {previewMedia.kind === "video" && (
                    <video
                      src={previewMedia.url}
                      controls
                      autoPlay
                      className="max-h-[78vh] max-w-full"
                    />
                  )}
                  {previewMedia.kind === "pdf" && (
                    <iframe
                      src={previewMedia.url}
                      title={previewMedia.title}
                      className="w-full h-[78vh] rounded-xl bg-white"
                    />
                  )}
                </div>
              </div>
            </div>
          )}
    
          {showReportModal && (
            <div
              onClick={() => setShowReportModal(false)}
              className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
            >
              <form
                onClick={(e) => e.stopPropagation()}
                onSubmit={handleSubmitReport}
                className="w-full max-w-sm rounded-2xl bg-[#081914] border border-emerald-500/30 p-5 text-emerald-50 shadow-2xl space-y-3.5"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Flag className="w-4 h-4 text-orange-400" />
                    <h3 className="text-sm font-extrabold text-white">
                      Report @{senderName}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowReportModal(false)}
                    className="p-1 rounded-lg text-emerald-300/70 hover:text-white cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
    
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-emerald-300/75 mb-1">
                    Reason
                  </label>
                  <select
                    value={reportReason}
                    onChange={(e) => setReportReason(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-[#0d261e] border border-emerald-500/25 text-xs text-emerald-50 focus:outline-none focus:border-emerald-400"
                  >
                    <option value="Harassment or bullying">Harassment or bullying</option>
                    <option value="Spam or scam links">Spam or scam links</option>
                    <option value="Inappropriate or NSFW content">Inappropriate or NSFW content</option>
                    <option value="Hate speech or threats">Hate speech or threats</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
    
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-emerald-300/75 mb-1">
                    Additional Details (Optional)
                  </label>
                  <textarea
                    rows={3}
                    value={reportDetails}
                    onChange={(e) => setReportDetails(e.target.value)}
                    placeholder="Describe what happened..."
                    className="w-full px-3 py-2 rounded-xl bg-[#0d261e] border border-emerald-500/25 text-xs text-emerald-50 placeholder:text-emerald-300/40 focus:outline-none focus:border-emerald-400 resize-none"
                  />
                </div>
    
                <div className="flex items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setShowReportModal(false)}
                    className="px-3.5 py-1.5 rounded-xl bg-[#0d261e] border border-emerald-500/25 text-xs font-bold text-emerald-200 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={reportSubmitting}
                    className="px-4 py-1.5 rounded-xl bg-orange-600 hover:bg-orange-500 disabled:opacity-50 text-white text-xs font-extrabold cursor-pointer"
                  >
                    {reportSubmitting ? "Submitting..." : "Submit Report"}
                  </button>
                </div>
              </form>
            </div>
          )}

{readBy.length > 0 && (
        <div
          title={`Seen by ${readBy.map((u) => u.name).join(", ")}`}
          className="absolute bottom-1 right-2.5 flex items-center -space-x-1.5 pointer-events-auto select-none z-10"
        >
          {readBy.slice(0, 5).map((reader) => (
            <div
              key={reader.id}
              title={`Seen by ${reader.name}`}
              className="w-4 h-4 rounded-full ring-2 ring-[#0a1d17] bg-emerald-600 text-white text-[8px] font-black flex items-center justify-center overflow-hidden shadow-sm transition-transform hover:scale-125"
            >
              {reader.image ? (
                <img
                  src={reader.image}
                  alt={reader.name}
                  className="w-full h-full object-cover"
                />
              ) : (
                reader.name.charAt(0).toUpperCase()
              )}
            </div>
          ))}
          {readBy.length > 5 && (
            <span className="px-1 h-4 rounded-full ring-2 ring-[#0a1d17] bg-[#0d261e] text-[8px] font-extrabold text-emerald-200 flex items-center justify-center">
              +{readBy.length - 5}
            </span>
          )}
        </div>
      )}
        </div>
      );
    }
        