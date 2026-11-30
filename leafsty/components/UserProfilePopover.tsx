"use client";

import React, { useEffect, useState } from "react";
import { useChatContext } from "stream-chat-react";
import { useDiscordContext } from "../types/DiscordContext";
import { resolveConnectedSocials } from "../utils/leafstySocials";
import { SocialBrandIcon } from "./SocialBrandIcon";
import { X, Send, Pencil, ShieldCheck, Calendar } from "lucide-react";
import {
  ACTIVITY_META,
  formatElapsed,
  LeafstyActivity,
} from "./LeafstyActivityEditor";
import {
  LeafstyStatusDot,
  PRESENCE_META,
  LeafstyPresence,
  getStoredPresence,
} from "./LeafstyStatusBadge";

export interface UserProfilePopoverProps {
  user: any;
  onClose?: () => void;
  onEditProfile?: () => void;
  onSendQuickMessage?: (text: string) => Promise<void> | void;
}

export interface LeafstyProfileUser {
  id: string;
  name?: string;
  image?: string;
  pronouns?: string;
  bio?: string;
  aboutMe?: string;
  status?: string;
  statusText?: string;
  isCurrentUser?: boolean;
  created_at?: string;
  roles?: string[];
  custom?: Record<string, any>;
  [key: string]: any;
}

const BADGE_META: Record<string, { label: string; style: string }> = {
  founder: {
    label: "🌿 Founder",
    style: "bg-emerald-50 text-emerald-800 border-emerald-300",
  },
  staff: {
    label: "🛡️ Leafsty Staff",
    style: "bg-teal-50 text-teal-800 border-teal-300",
  },
  vip: {
    label: "👑 VIP",
    style: "bg-amber-50 text-amber-800 border-amber-300",
  },
  og: {
    label: "⚡ Early Supporter",
    style: "bg-purple-50 text-purple-800 border-purple-300",
  },
  bug_hunter: {
    label: "🐛 Bug Hunter",
    style: "bg-lime-50 text-lime-800 border-lime-300",
  },
  verified: {
    label: "✅ Verified",
    style: "bg-sky-50 text-sky-800 border-sky-300",
  },
  dev: {
    label: "💻 Developer",
    style: "bg-indigo-50 text-indigo-800 border-indigo-300",
  },
};

function parseProfileDate(raw: any): Date | null {
  if (raw === undefined || raw === null || raw === "") return null;
  if (raw instanceof Date) return Number.isNaN(raw.getTime()) ? null : raw;
  const str = String(raw).trim();
  const num = Number(str);
  if (!Number.isNaN(num) && str !== "") {
    let ms = num;
    if (ms > 1e16) ms = Math.floor(ms / 1e6);
    else if (ms > 1e13) ms = Math.floor(ms / 1e3);
    else if (ms < 1e11) ms = ms * 1000;
    const d = new Date(ms);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  const d = new Date(str);
  return Number.isNaN(d.getTime()) ? null : d;
}

export default function UserProfilePopover({
  user,
  onClose,
  onEditProfile,
  onSendQuickMessage,
}: UserProfilePopoverProps) {
  const { client } = useChatContext() as any;
  const [friendReqState, setFriendReqState] = useState<
    "idle" | "sending" | "sent" | "error"
  >("idle");
  const [friendReqMsg, setFriendReqMsg] = useState("");
  const [friendStatus, setFriendStatus] = useState<
    "loading" | "none" | "friends" | "outgoing" | "incoming"
  >("loading");
  const discordCtx = useDiscordContext() as any;
  const activeChannel = discordCtx?.activeChannel || null;

  const [quickMessage, setQuickMessage] = useState("");
  const [sending, setSending] = useState(false);

  const myUserId = String(client?.user?.id || client?.userID || "")
    .trim()
    .toLowerCase();
  const targetProfileId = String(user?.id || "").trim().toLowerCase();
  const isViewingSelf = Boolean(myUserId) && myUserId === targetProfileId;

  useEffect(() => {
    let active = true;
    setFriendReqState("idle");
    setFriendReqMsg("");

    if (!myUserId || !targetProfileId || isViewingSelf) {
      setFriendStatus("none");
      return;
    }

    setFriendStatus("loading");
    (async () => {
      try {
        const res = await fetch("/api/friends", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "list", userId: myUserId }),
        });
        const data = await res.json().catch(() => ({}));
        if (!active) return;

        const isFriend = (data?.friends || []).some(
          (u: any) => String(u?.id || "").toLowerCase() === targetProfileId
        );
        const isOutgoing = (data?.outgoing || []).some(
          (u: any) => String(u?.id || "").toLowerCase() === targetProfileId
        );
        const isIncoming = (data?.incoming || []).some(
          (u: any) => String(u?.id || "").toLowerCase() === targetProfileId
        );

        if (isFriend) setFriendStatus("friends");
        else if (isIncoming) setFriendStatus("incoming");
        else if (isOutgoing) setFriendStatus("outgoing");
        else setFriendStatus("none");
      } catch {
        if (active) setFriendStatus("none");
      }
    })();

    return () => {
      active = false;
    };
  }, [myUserId, targetProfileId, isViewingSelf]);

  if (!user) return null;

  const displayName = user.name || user.id || "Leafsty User";
  const initial = String(displayName).charAt(0).toUpperCase();

  const liveMemberUser =
    activeChannel?.state?.members?.[String(user.id)]?.user ||
    (String(client?.user?.id || "") === String(user.id) ? client?.user : null);

  const savedLocal = (() => {
    if (typeof window === "undefined") return {};
    try {
      const raw = JSON.parse(localStorage.getItem("leafsty_user") || "{}");
      return String(raw?.id || "") === String(user?.id || "") ? raw : {};
    } catch {
      return {};
    }
  })();

    const resolvedDisplayName =
    (user?.displayName && user.displayName !== user?.id ? user.displayName : "") ||
    (user?.name && user.name !== user?.id ? user.name : "") ||
    (liveMemberUser?.displayName && liveMemberUser.displayName !== user?.id
      ? liveMemberUser.displayName
      : "") ||
    (liveMemberUser?.name && liveMemberUser.name !== user?.id
      ? liveMemberUser.name
      : "") ||
    (user?.custom?.displayName || user?.custom?.name || "") ||
    (savedLocal?.displayName && savedLocal.displayName !== user?.id
      ? savedLocal.displayName
      : "") ||
    (savedLocal?.name && savedLocal.name !== user?.id ? savedLocal.name : "") ||
    user?.name ||
    user?.id ||
    "Leafsty User";

  const displayName = resolvedDisplayName;
  const initial = String(displayName).charAt(0).toUpperCase();

  const handleAddFriendFromProfile = async () => {
    if (!myUserId || !targetProfileId || isViewingSelf) return;
    if (friendStatus === "friends" || friendStatus === "outgoing") return;

    setFriendReqState("sending");
    setFriendReqMsg("");
    const action = friendStatus === "incoming" ? "accept" : "send";

    try {
      const res = await fetch("/api/friends", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          userId: myUserId,
          targetId: targetProfileId,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFriendReqState("error");
        setFriendReqMsg(data?.error || "Could not update friend status");
      } else {
        setFriendReqState("sent");
        if (action === "accept" || data?.autoAccepted) {
          setFriendStatus("friends");
          setFriendReqMsg("You are now friends!");
        } else {
          setFriendStatus("outgoing");
          setFriendReqMsg("Friend request sent!");
        }
      }
    } catch {
      setFriendReqState("error");
      setFriendReqMsg("Network error");
    }
  };

  const resolvedHandle =
    user?.username ||
    user?.handle ||
    liveMemberUser?.username ||
    liveMemberUser?.handle ||
    user?.custom?.username ||
    savedLocal?.username ||
    savedLocal?.handle ||
    user.id;

  const resolvedPronouns =
    user?.pronouns ||
    liveMemberUser?.pronouns ||
    user?.custom?.pronouns ||
    savedLocal?.pronouns ||
    "";
  const resolvedStatus =
    user?.statusText ||
    user?.status ||
    liveMemberUser?.status ||
    user?.custom?.status ||
    savedLocal?.statusText ||
    savedLocal?.status ||
    "";
  const resolvedBio =
    user?.aboutMe ||
    user?.bio ||
    liveMemberUser?.bio ||
    user?.custom?.bio ||
    savedLocal?.aboutMe ||
    savedLocal?.bio ||
    "";

      const resolvedImage =
    user?.image ||
    liveMemberUser?.image ||
    user?.custom?.image ||
    savedLocal?.image ||
    "";

  const resolvedBanner =
    user?.banner ||
    user?.bannerColor ||
    liveMemberUser?.banner ||
    liveMemberUser?.bannerColor ||
    user?.custom?.banner ||
    user?.custom?.bannerColor ||
    savedLocal?.banner ||
    savedLocal?.bannerColor ||
    "";

    const resolvedActivity: LeafstyActivity | null =
  user?.activity?.title
    ? user.activity
    : liveMemberUser?.activity?.title
    ? liveMemberUser.activity
    : user?.custom?.activity?.title
    ? user.custom.activity
    : savedLocal?.activity?.title
    ? savedLocal.activity
    : null;


  const resolvedSocials: Record<string, string> = {
    ...(user?.custom?.socials || {}),
    ...(liveMemberUser?.socials || {}),
    ...(user?.socials || {}),
    ...(savedLocal?.socials || {}),
  };

  const resolvedBadges: string[] = Array.isArray(user?.badges)
    ? user.badges
    : Array.isArray(liveMemberUser?.badges)
    ? liveMemberUser.badges
    : Array.isArray(user?.custom?.badges)
    ? user.custom.badges
    : Array.isArray(savedLocal?.badges)
    ? savedLocal.badges
    : [];

    const socialLinks = resolveConnectedSocials(resolvedSocials);

   

  const parsedDate =
    parseProfileDate(user?.created_at) ||
    parseProfileDate(user?.createdAt) ||
    parseProfileDate(liveMemberUser?.created_at) ||
    parseProfileDate(liveMemberUser?.createdAt) ||
    parseProfileDate(savedLocal?.created_at);

  const memberSince = parsedDate
    ? parsedDate.toLocaleDateString(undefined, {
        month: "short",
        day: "numeric",
        year: "numeric",
      })
    : "Recently joined";

  const rawPresence: LeafstyPresence = isViewingSelf
    ? getStoredPresence()
    : liveMemberUser?.invisible || user?.invisible
    ? "offline"
    : ((liveMemberUser?.presence_status ||
        user?.presence_status ||
        (liveMemberUser?.online || user?.online
          ? "online"
          : "offline")) as LeafstyPresence);

  const roles = user.roles?.length
    ? user.roles
    : ["Leafsty Member", "E2EE Verified"];

  const handleQuickSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickMessage.trim() || sending) return;
    setSending(true);
    try {
      await onSendQuickMessage?.(quickMessage.trim());
      setQuickMessage("");
    } finally {
      setSending(false);
    }
  };
  return (
    <div className="w-80 rounded-2xl bg-white text-zinc-800 shadow-xl border border-emerald-100 overflow-hidden select-none">
           {/* Botanical Leafsty Header Banner */}
      <div
        className="relative h-20 bg-gradient-to-r from-emerald-500 via-teal-500 to-green-400 overflow-hidden"
        style={
          resolvedBanner
            ? resolvedBanner.startsWith("http") ||
              resolvedBanner.startsWith("data:") ||
              resolvedBanner.startsWith("/")
              ? {
                  backgroundImage: `url(${resolvedBanner})`,
                  backgroundSize: "cover",
                  backgroundPosition: "center",
                }
              : { background: resolvedBanner }
            : undefined
        }
      >
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            title="Close Profile"
            className="absolute top-2.5 right-2.5 p-1.5 rounded-full bg-black/25 hover:bg-black/40 text-white transition cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>


      <div className="px-4 pb-4">
        <div className="-mt-10 mb-3 flex items-end justify-between">
          <div className="relative">
                        {resolvedImage ? (
              <img
                src={resolvedImage}
                alt={displayName}
                className="w-18 h-18 rounded-2xl border-4 border-white object-cover bg-emerald-600 shadow-md"
              />
            ) : (
              <div className="w-18 h-18 rounded-2xl border-4 border-white bg-emerald-600 flex items-center justify-center text-white text-2xl font-extrabold shadow-md">
                {initial}
              </div>
            )}
            <span
              title={PRESENCE_META[rawPresence]?.label || "Online"}
              className="absolute -bottom-1 -right-1"
            >
              <LeafstyStatusDot
                status={rawPresence}
                size="md"
                ringColor="#ffffff"
              />
            </span>
          </div>

          <div className="flex items-center gap-1.5 bg-emerald-50/90 border border-emerald-200/80 px-2.5 py-1 rounded-full">
            <span title="End-to-End Encrypted" className="text-xs cursor-help">
              🔒
            </span>
            <span title="Early Leafsty Sprout" className="text-xs cursor-help">
              🌿
            </span>
            <span title="Verified Account" className="text-xs cursor-help">
              ✨
            </span>
          </div>
        </div>

        <div className="mb-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-base font-bold text-zinc-900 leading-tight truncate">
              {displayName}
            </h3>
            {isViewingSelf && onEditProfile && (
              <button
                type="button"
                onClick={onEditProfile}
                title="Edit Profile"
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-[11px] font-bold transition cursor-pointer shrink-0"
              >
                <Pencil className="w-3 h-3" />
                <span>Edit</span>
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
            <p className="text-xs text-zinc-500">@{resolvedHandle}</p>
            <span className="text-zinc-300">•</span>
            <span className="text-xs font-semibold text-zinc-600">
              {rawPresence === "offline"
                ? "Offline"
                : PRESENCE_META[rawPresence]?.label || "Online"}
            </span>
            {resolvedPronouns && (
              <>
                <span className="text-zinc-300">•</span>
                <span className="text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200/80 px-2 py-0.2 rounded-full">
                  {resolvedPronouns}
                </span>
              </>
            )}
          </div>

          {resolvedStatus && (
            <div className="mt-1.5 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-800 text-xs font-medium">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
              <span>{resolvedStatus}</span>
            </div>
          )}
        </div>

        <div className="rounded-xl bg-[#f7faf8] border border-emerald-100/80 p-3 space-y-3">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 mb-0.5">
              About Me
            </p>
            <p className="text-xs text-zinc-600 leading-relaxed">
              {resolvedBio ||
                "Chatting securely with end-to-end encryption on Leafsty."}
            </p>
          </div>

          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 mb-0.5">
              Leafsty Member Since
            </p>
            <p className="text-xs text-zinc-600 flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-emerald-600" />
              <span>{memberSince}</span>
            </p>
          </div>

          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 mb-1">
              Roles
            </p>
            <div className="flex flex-wrap gap-1.5">
              {roles.map((role: string, idx: number) => (
                <span
                  key={idx}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white border border-emerald-200 text-[11px] font-semibold text-emerald-800"
                >
                  <ShieldCheck className="w-3 h-3 text-emerald-600" />
                  <span>{role}</span>
                </span>
              ))}
            </div>
          </div>
          {resolvedBadges.length > 0 && (
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 mb-1">
                Badges
              </p>
              <div className="flex flex-wrap gap-1.5">
                {resolvedBadges.map((bId) => {
                  const meta = BADGE_META[bId];
                  if (!meta) return null;
                  return (
                    <span
                      key={bId}
                      className={`inline-flex items-center px-2 py-0.5 rounded-md border text-[11px] font-bold ${meta.style}`}
                    >
                      {meta.label}
                    </span>
                  );
                })}
              </div>
            </div>
          )}

                   {resolvedActivity && resolvedActivity.title && (
            <div className="rounded-xl bg-emerald-950 text-emerald-50 p-2.5 border border-emerald-500/30 space-y-0.5">
              <div className="flex items-center justify-between text-[10px] font-extrabold uppercase tracking-wider text-emerald-300">
                <span>
                  {ACTIVITY_META[resolvedActivity.type]?.badge || "✨ Activity"}
                </span>
                {resolvedActivity.startedAt && (
                  <span className="font-mono text-emerald-200/80">
                    {formatElapsed(resolvedActivity.startedAt)}
                  </span>
                )}
              </div>
              <div className="text-xs font-extrabold text-white truncate">
                {resolvedActivity.title}
              </div>
              {resolvedActivity.details && (
                <div className="text-[11px] text-emerald-200/80 truncate">
                  {resolvedActivity.details}
                </div>
              )}
            </div>
          )}

          {socialLinks.length > 0 && (
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 mb-1.5">
                Connections ({socialLinks.length})
              </p>
              <div className="grid grid-cols-2 gap-1.5">
                {socialLinks.map((s) =>
                  s.href ? (
                    <a
                      key={s.key}
                      href={s.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      title={`${s.label}: ${s.value}`}
                      className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-white hover:bg-emerald-50 border border-emerald-200 text-[11px] font-bold text-emerald-800 truncate transition"
                    >
                      <SocialBrandIcon
                        platform={s.key}
                        className="w-3.5 h-3.5 text-emerald-700 shrink-0"
                      />
                      <span className="truncate">{s.value}</span>
                    </a>
                  ) : (
                    <div
                      key={s.key}
                      title={`${s.label}: ${s.value}`}
                      className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-white border border-emerald-200 text-[11px] font-bold text-emerald-800 truncate"
                    >
                      <SocialBrandIcon
                        platform={s.key}
                        className="w-3.5 h-3.5 text-emerald-700 shrink-0"
                      />
                      <span className="truncate">{s.value}</span>
                    </div>
                  )
                )}
              </div>
            </div>
          )}
        </div>

        {!isViewingSelf && targetProfileId && (
          <div className="mt-3 space-y-1.5">
            {friendStatus === "friends" ? (
              <div className="w-full py-2 px-3 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-800 font-extrabold text-xs text-center">
                ✓ Friends
              </div>
            ) : friendStatus === "outgoing" ? (
              <div className="w-full py-2 px-3 rounded-xl bg-zinc-100 border border-zinc-200 text-zinc-600 font-extrabold text-xs text-center">
                Friend Request Pending
              </div>
            ) : (
              <button
                type="button"
                disabled={
                  friendStatus === "loading" || friendReqState === "sending"
                }
                onClick={handleAddFriendFromProfile}
                className="w-full py-2 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white font-extrabold text-xs transition cursor-pointer"
              >
                {friendStatus === "loading"
                  ? "Checking..."
                  : friendReqState === "sending"
                  ? "Sending..."
                  : friendStatus === "incoming"
                  ? "✓ Accept Friend Request"
                  : "+ Add Friend"}
              </button>
            )}
            {friendReqState === "error" && friendReqMsg && (
              <p className="text-[11px] font-semibold text-red-600 text-center">
                {friendReqMsg}
              </p>
            )}
          </div>
        )}

        {onSendQuickMessage && (
          <form onSubmit={handleQuickSubmit} className="mt-3 flex gap-1.5">
            <input
              type="text"
              value={quickMessage}
              onChange={(e) => setQuickMessage(e.target.value)}
              placeholder={`Message @${resolvedHandle}...`}
              className="flex-1 px-3 py-1.5 rounded-xl bg-zinc-50 border border-zinc-200 text-xs text-zinc-800 placeholder:text-zinc-400 focus:outline-none focus:border-emerald-500"
            />
            <button
              type="submit"
              disabled={!quickMessage.trim() || sending}
              title="Send Direct Message"
              className="p-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white transition cursor-pointer shrink-0"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
