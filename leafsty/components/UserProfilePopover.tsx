"use client";

import React, { useEffect, useState } from "react";
import { useChatContext } from "stream-chat-react";
import {
  useFriendNicknames,
  setCachedFriendNicknames,
} from "@/lib/friendNicknames";
import {
  X,
  MessageSquare,
  Sparkles,
  Pencil,
  ExternalLink,
  Calendar,
} from "lucide-react";
import {
  LeafstyAvatarWithStatus,
  getStoredPresence,
  resolveUserPresence,
} from "./LeafstyStatusBadge";
import { LEAFSTY_SOCIAL_PLATFORMS } from "../utils/leafstySocials";
import LeafstyFontPicker from "./LeafstyFontPicker";

export interface ProfilePopoverUser {
  id: string;
  name?: string;
  displayName?: string;
  image?: string;
  status?: string;
  statusText?: string;
  presenceStatus?: string;
  pronouns?: string;
  bio?: string;
  aboutMe?: string;
  banner?: string;
  bannerColor?: string;
  frameUrl?: string;
  equippedAvatarDeco?: string;
  createdAt?: string | number | Date;
  isCurrentUser?: boolean;
  socials?: Record<string, string>;
  custom?: Record<string, any>;
  [key: string]: any;
}

export type LeafstyProfileUser = ProfilePopoverUser;

interface UserProfilePopoverProps {
  user: ProfilePopoverUser | null;
  onClose: () => void;
  onStartDm?: (userId: string) => void;
  onEditProfile?: () => void;
  onSendQuickMessage?: (text: string) => Promise<void> | void;
}

function detectDarkMode(): boolean {
  if (typeof window === "undefined") return true;
  const html = document.documentElement;
  const body = document.body;
  const dataTheme = (
    html.getAttribute("data-theme") ||
    body?.getAttribute("data-theme") ||
    ""
  ).toLowerCase();

  if (dataTheme === "light") return false;
  if (dataTheme === "dark") return true;
  if (html.classList.contains("light") || body?.classList.contains("light")) {
    return false;
  }
  if (html.classList.contains("dark") || body?.classList.contains("dark")) {
    return true;
  }
  try {
    const saved = (
      localStorage.getItem("leafsty_theme") ||
      localStorage.getItem("theme") ||
      ""
    ).toLowerCase();
    if (saved === "light") return false;
    if (saved === "dark") return true;
  } catch {}
  return true;
}
export default function UserProfilePopover({
  user,
  onClose,
  onStartDm,
  onEditProfile,
  onSendQuickMessage,
}: UserProfilePopoverProps) {
  const { client } = useChatContext() as any;
  const [hydrated, setHydrated] = useState<ProfilePopoverUser | null>(user);
  const [isDark, setIsDark] = useState<boolean>(true);
  const [quickMsg, setQuickMsg] = useState("");

  useEffect(() => {
    const syncTheme = () => setIsDark(detectDarkMode());
    syncTheme();

    const observer = new MutationObserver(syncTheme);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class", "data-theme"],
    });
    if (document.body) {
      observer.observe(document.body, {
        attributes: true,
        attributeFilter: ["class", "data-theme"],
      });
    }
    window.addEventListener("storage", syncTheme);
    window.addEventListener("leafsty:theme-changed", syncTheme);

    return () => {
      observer.disconnect();
      window.removeEventListener("storage", syncTheme);
      window.removeEventListener("leafsty:theme-changed", syncTheme);
    };
  }, []);

  useEffect(() => {
    setHydrated(user);
    setQuickMsg("");
    if (!user?.id) return;

    const myId = String(client?.userID || client?.user?.id || "").toLowerCase();
    if (String(user.id).toLowerCase() === myId && client?.user) {
      const cu = client.user;
      const cc = cu.custom || {};
      setHydrated((prev) => ({
        ...(prev || user),
        ...cu,
        displayName:
          cc.displayName || cu.displayName || cu.name || prev?.displayName || prev?.name,
        image: cc.image || cu.image || prev?.image,
        status: cc.status ?? cu.status ?? prev?.status,
        statusText:
          cc.statusText ??
          cc.status ??
          cu.statusText ??
          cu.status ??
          prev?.statusText ??
          prev?.status,
        presenceStatus:
          cc.presenceStatus ?? cu.presenceStatus ?? prev?.presenceStatus,
        pronouns: cc.pronouns ?? cu.pronouns ?? prev?.pronouns,
        bio: cc.bio ?? cc.aboutMe ?? cu.bio ?? cu.aboutMe ?? prev?.bio ?? prev?.aboutMe,
        aboutMe: cc.aboutMe ?? cc.bio ?? cu.aboutMe ?? cu.bio ?? prev?.aboutMe ?? prev?.bio,
        banner: cc.banner ?? cu.banner ?? prev?.banner,
        frameUrl:
          cc.equippedAvatarDeco ||
          cu.equippedAvatarDeco ||
          prev?.frameUrl ||
          prev?.equippedAvatarDeco,
        socials: { ...(prev?.socials || {}), ...(cu.socials || {}), ...(cc.socials || {}) },
        custom: cc,
      }));
    }

    if (!client?.queryUsers) return;
    let cancelled = false;
    (async () => {
      try {
        const res = await client.queryUsers({
          filter_conditions: { id: { $eq: user.id } },
          limit: 1,
        });
        const fresh = res?.users?.[0];
        if (!cancelled && fresh) {
          const c = fresh.custom || {};
          setHydrated((prev) => ({
            ...(prev || user),
            ...fresh,
            displayName:
              c.displayName ||
              fresh.displayName ||
              fresh.name ||
              prev?.displayName ||
              prev?.name,
            image: c.image || fresh.image || prev?.image,
            status: c.status ?? fresh.status ?? prev?.status,
            statusText:
              c.statusText ??
              c.status ??
              fresh.statusText ??
              fresh.status ??
              prev?.statusText ??
              prev?.status,
            presenceStatus:
              c.presenceStatus ?? fresh.presenceStatus ?? prev?.presenceStatus,
            pronouns: c.pronouns ?? fresh.pronouns ?? prev?.pronouns,
            bio:
              c.bio ??
              c.aboutMe ??
              fresh.bio ??
              fresh.aboutMe ??
              prev?.bio ??
              prev?.aboutMe,
            aboutMe:
              c.aboutMe ??
              c.bio ??
              fresh.aboutMe ??
              fresh.bio ??
              prev?.aboutMe ??
              prev?.bio,
            banner: c.banner ?? fresh.banner ?? prev?.banner,
            frameUrl:
              c.equippedAvatarDeco ||
              fresh.equippedAvatarDeco ||
              prev?.frameUrl ||
              prev?.equippedAvatarDeco,
            socials: {
              ...(prev?.socials || {}),
              ...(fresh.socials || {}),
              ...(c.socials || {}),
            },
            custom: c,
          }));
        }
      } catch {}
    })();

    return () => {
      cancelled = true;
    };
  }, [user, client]);
  if (!hydrated) return null;

  const c = hydrated.custom || {};
  const displayName =
    hydrated.displayName || c.displayName || hydrated.name || hydrated.id;
  const handle = String(hydrated.id || "").toLowerCase();
  const isMe =
    Boolean(hydrated.isCurrentUser) ||
    handle === String(client?.userID || client?.user?.id || "").toLowerCase();
    const profilePresence = isMe
    ? getStoredPresence()
    : user?.presenceStatus || resolveUserPresence(user);
    const meId = String(
      client?.userID || (client?.user as any)?.id || ""
    ).toLowerCase();
    const targetCleanId = String(user?.id || "").toLowerCase();
    const friendNicknames = useFriendNicknames(meId);
    const activeFriendNick =
      !isMe && targetCleanId ? friendNicknames[targetCleanId] || "" : "";
  
    const [editingFriendNick, setEditingFriendNick] = useState(false);
    const [friendNickDraft, setFriendNickDraft] = useState("");
    const [savingFriendNick, setSavingFriendNick] = useState(false);
  
    const handleSaveProfileNickname = async () => {
      if (!meId || !targetCleanId || savingFriendNick) return;
      setSavingFriendNick(true);
      try {
        const res = await fetch("/api/friends", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "nickname",
            userId: meId,
            targetUserId: targetCleanId,
            nickname: friendNickDraft.trim(),
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (res.ok && data?.friendNicknames) {
          setCachedFriendNicknames(data.friendNicknames);
          window.dispatchEvent(new Event("leafsty:friends-updated"));
        }
        setEditingFriendNick(false);
      } finally {
        setSavingFriendNick(false);
      }
    };  
  const pronouns = hydrated.pronouns ?? c.pronouns ?? "";
  const statusText =
    hydrated.statusText ?? hydrated.status ?? c.statusText ?? c.status ?? "";
  const bio = hydrated.bio ?? hydrated.aboutMe ?? c.bio ?? c.aboutMe ?? "";
  const banner =
    hydrated.banner || hydrated.bannerColor || c.banner || "#064e3b";
  const isBannerUrl =
    typeof banner === "string" &&
    (banner.startsWith("http") ||
      banner.startsWith("/") ||
      banner.startsWith("data:"));

  const frameUrl =
    hydrated.frameUrl ||
    hydrated.equippedAvatarDeco ||
    c.equippedAvatarDeco ||
    "";

  const cardPresence = String(
    c.presenceStatus ||
      hydrated.presenceStatus ||
      hydrated.presence_status ||
      (isMe
        ? (client?.user as any)?.custom?.presenceStatus || "online"
        : hydrated.online
        ? "online"
        : "offline")
  ).toLowerCase();

  const rawJoined = hydrated.createdAt || hydrated.created_at;
  const parsedJoined = rawJoined ? new Date(rawJoined) : null;
  const joinedLabel =
    parsedJoined && !Number.isNaN(parsedJoined.getTime())
      ? parsedJoined.toLocaleDateString(undefined, {
          month: "short",
          day: "numeric",
          year: "numeric",
        })
      : "";

  const rawSocials: Record<string, string> = {
    ...(hydrated.socials || {}),
    ...(c.socials || {}),
  };
  const linkedSocials = LEAFSTY_SOCIAL_PLATFORMS.filter((p) =>
    Boolean(String(rawSocials[p.key] || "").trim())
  );

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-4 select-none"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`w-[340px] max-w-[92vw] max-h-[90vh] overflow-y-auto rounded-3xl border shadow-2xl transition-colors ${
          isDark
            ? "bg-[#081914] border-emerald-500/30 text-emerald-50"
            : "bg-white border-emerald-200 text-zinc-900"
        }`}
      >
        <div
          className="relative h-24 w-full"
          style={
            isBannerUrl
              ? undefined
              : { backgroundColor: String(banner || "#064e3b") }
          }
        >
          {isBannerUrl && (
            <img
              src={banner}
              alt="Profile banner"
              className="w-full h-full object-cover"
            />
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close profile"
            className="absolute top-3 right-3 w-8 h-8 rounded-full bg-black/55 hover:bg-black/75 text-white flex items-center justify-center transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-5 pb-5">
          <div className="relative -mt-10 mb-3 flex items-end justify-between">
          <LeafstyAvatarWithStatus
  name={displayName}
  image={user?.image}
  frameUrl={frameUrl}
  status={profilePresence}
  dotSize="md"
  dotRingColor="#081914"
  sizeClass="w-20 h-20"
  textClass="text-2xl"
/>

            {isMe ? (
              <button
                type="button"
                onClick={() => {
                  if (onEditProfile) {
                    onEditProfile();
                  } else {
                    onClose();
                    window.dispatchEvent(
                      new CustomEvent("leafsty:open-settings", {
                        detail: { tab: "profile" },
                      })
                    );
                  }
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-extrabold inline-flex items-center gap-1.5 transition cursor-pointer ${
                  isDark
                    ? "bg-[#0d261e] hover:bg-emerald-500/20 border border-emerald-500/30 text-emerald-200"
                    : "bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-900"
                }`}
              >
                <Pencil className="w-3.5 h-3.5" />
                <span>Edit Profile</span>
              </button>
            ) : (
              onStartDm && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onStartDm(handle);
                  }}
                  className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold inline-flex items-center gap-1.5 transition cursor-pointer shadow-sm"
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  <span>Message</span>
                </button>
              )
            )}
          </div>
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-lg font-extrabold tracking-tight">
                {displayName}
              </h3>
              {pronouns && (
                <span
                  className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                    isDark
                      ? "bg-emerald-500/15 border border-emerald-400/25 text-emerald-300"
                      : "bg-emerald-100 text-emerald-800"
                  }`}
                >
                  {pronouns}
                </span>
              )}
            </div>

            <div
              className={`text-xs font-medium ${
                isDark ? "text-emerald-300/70" : "text-zinc-500"
              }`}
            >
              @{handle}
            </div>

            {statusText && (
              <div
                className={`mt-2 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-xs font-semibold ${
                  isDark
                    ? "bg-[#0d261e] border border-emerald-500/20 text-emerald-200"
                    : "bg-emerald-50 border border-emerald-200 text-emerald-900"
                }`}
              >
                <Sparkles className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                <span>{statusText}</span>
              </div>
            )}
          </div>

          <div
            className={`mt-4 p-3 rounded-2xl border ${
              isDark
                ? "bg-[#0d261e]/85 border-emerald-500/20"
                : "bg-zinc-50 border-zinc-200"
            }`}
          >
            <div
              className={`text-[10px] font-extrabold uppercase tracking-wider mb-1 ${
                isDark ? "text-emerald-300/70" : "text-zinc-500"
              }`}
            >
              About Me
            </div>
            <p
              className={`text-xs whitespace-pre-wrap leading-relaxed ${
                bio
                  ? isDark
                    ? "text-emerald-50"
                    : "text-zinc-800"
                  : isDark
                  ? "text-emerald-300/45 italic"
                  : "text-zinc-400 italic"
              }`}
            >
              {bio || "No bio set yet."}
            </p>
          </div>

          {joinedLabel && (
            <div
              className={`mt-3 px-3 py-2 rounded-2xl border flex items-center gap-2 text-[11px] font-semibold ${
                isDark
                  ? "bg-[#0d261e]/85 border-emerald-500/20 text-emerald-200/80"
                  : "bg-zinc-50 border-zinc-200 text-zinc-600"
              }`}
            >
              <Calendar className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
              <span>Member since {joinedLabel}</span>
            </div>
          )}

          {linkedSocials.length > 0 && (
            <div
              className={`mt-3 p-3 rounded-2xl border space-y-2 ${
                isDark
                  ? "bg-[#0d261e]/85 border-emerald-500/20"
                  : "bg-zinc-50 border-zinc-200"
              }`}
            >
              <div
                className={`text-[10px] font-extrabold uppercase tracking-wider ${
                  isDark ? "text-emerald-300/70" : "text-zinc-500"
                }`}
              >
                Connections
              </div>
              <div className="flex flex-wrap gap-1.5">
                {linkedSocials.map((p) => {
                  const val = String(rawSocials[p.key] || "").trim();
                  const href = val.startsWith("http")
                    ? val
                    : p.baseUrl
                    ? `${p.baseUrl}${val.replace(/^@+/, "")}`
                    : "";

                  return href ? (
                    <a
                      key={p.key}
                      href={href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`px-2.5 py-1 rounded-xl text-[11px] font-bold inline-flex items-center gap-1 transition ${
                        isDark
                          ? "bg-[#081914] hover:bg-emerald-500/20 border border-emerald-500/25 text-emerald-200"
                          : "bg-white hover:bg-emerald-50 border border-zinc-200 text-zinc-800"
                      }`}
                    >
                      <span>{p.label}:</span>
                      <span className="truncate max-w-[110px]">{val}</span>
                      <ExternalLink className="w-3 h-3 opacity-65 shrink-0" />
                    </a>
                  ) : (
                    <span
                      key={p.key}
                      className={`px-2.5 py-1 rounded-xl text-[11px] font-bold inline-flex items-center gap-1 ${
                        isDark
                          ? "bg-[#081914] border border-emerald-500/25 text-emerald-200"
                          : "bg-white border border-zinc-200 text-zinc-800"
                      }`}
                    >
                      <span>{p.label}:</span>
                      <span className="truncate max-w-[120px]">{val}</span>
                    </span>
                  );
                })}
              </div>
            </div>
          )}

<div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <h3 className="text-lg font-black text-white truncate">
                {activeFriendNick || displayName}
              </h3>
              <div className="text-xs text-emerald-300/75 truncate">
                {activeFriendNick ? `${displayName} · ` : ""}@{targetCleanId}
              </div>
            </div>

            {!isMe && (
              <button
                type="button"
                onClick={() => {
                  setFriendNickDraft(activeFriendNick);
                  setEditingFriendNick((v) => !v);
                }}
                className="px-2.5 py-1.5 rounded-xl bg-[#0d261e] hover:bg-emerald-500/20 border border-emerald-500/25 text-[11px] font-bold text-emerald-200 inline-flex items-center gap-1 cursor-pointer shrink-0"
              >
                <Pencil className="w-3 h-3" />
                <span>{activeFriendNick ? "Edit Nickname" : "Set Nickname"}</span>
              </button>
            )}
          </div>

          {!isMe && editingFriendNick && (
            <div className="flex items-center gap-1.5 pt-1">
              <input
                type="text"
                value={friendNickDraft}
                onChange={(e) => setFriendNickDraft(e.target.value)}
                placeholder={`Custom nickname for @${targetCleanId} (blank to clear)`}
                autoFocus
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleSaveProfileNickname();
                  }
                  if (e.key === "Escape") setEditingFriendNick(false);
                }}
                className="flex-1 px-3 py-1.5 rounded-xl bg-[#0d261e] border border-emerald-400/40 text-xs text-white focus:outline-none"
              />
              <button
                type="button"
                disabled={savingFriendNick}
                onClick={handleSaveProfileNickname}
                className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold cursor-pointer"
              >
                Save
              </button>
            </div>
          )}

          {!isMe && onSendQuickMessage && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const trimmed = quickMsg.trim();
                if (!trimmed) return;
                setQuickMsg("");
                await onSendQuickMessage(trimmed);
              }}
              className="mt-3 flex items-center gap-1.5"
            >
              <input
                type="text"
                value={quickMsg}
                onChange={(e) => setQuickMsg(e.target.value)}
                placeholder={`Message @${displayName}...`}
                className={`flex-1 px-3 py-2 rounded-xl border text-xs focus:outline-none ${
                  isDark
                    ? "bg-[#0d261e] border-emerald-500/25 text-white placeholder-emerald-400/45"
                    : "bg-zinc-50 border-zinc-200 text-zinc-900 placeholder-zinc-400"
                }`}
              />
              <button
                type="submit"
                disabled={!quickMsg.trim()}
                className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-45 text-white text-xs font-extrabold cursor-pointer"
              >
                Send
              </button>
              </form>
            )}

            {isMe && (
              <div className="pt-2">
                <LeafstyFontPicker />
              </div>
            )}
          </div>
        </div>
      </div>
    );
}