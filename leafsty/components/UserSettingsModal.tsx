"use client";

import React, { useEffect, useRef, useState } from "react";
import { useChatContext } from "stream-chat-react";
import { uploadFileToVercelBlob } from "../lib/blobUpload";
import {
  X,
  User,
  Shield,
  Palette,
  Mic,
  Volume2,
  LogOut,
  Check,
  KeyRound,
  Bell,
  Lock,
  Plus,
  Copy,
  Mail,
  Trash2,
  Link2,
  Sparkles,
  Keyboard,
  Code2,
  RefreshCw,
  Bug,
  Download,
  Trophy,
  Store,
} from "lucide-react";
import { leafstyConfirm } from "./LeafstyDialog";
import LeafsLeaderboard from "./LeafsLeaderboard";
import CreatorMarketplace from "./CreatorMarketplace";

export type LeafstyThemeId =
  | "midnight-emerald"
  | "abyssal-obsidian"
  | "forest-mint"
  | "cyber-neon"
  | "daylight-sage";

export const LEAFSTY_THEMES: Array<{
  id: LeafstyThemeId;
  name: string;
  desc: string;
  bg: string;
  accent: string;
  text: string;
}> = [
  {
    id: "midnight-emerald",
    name: "Midnight Emerald (Default)",
    desc: "Deep dark forest with emerald glow",
    bg: "#071410",
    accent: "#10b981",
    text: "#ecfdf5",
  },
  {
    id: "abyssal-obsidian",
    name: "Abyssal Obsidian",
    desc: "Ultra-dark OLED charcoal & teal",
    bg: "#07090b",
    accent: "#14b8a6",
    text: "#f4f4f5",
  },
  {
    id: "forest-mint",
    name: "Forest Mint",
    desc: "Rich botanical green & bright mint",
    bg: "#0b221a",
    accent: "#34d399",
    text: "#ecfdf5",
  },
  {
    id: "cyber-neon",
    name: "Cyber Emerald",
    desc: "High-contrast matrix green & lime",
    bg: "#040d0a",
    accent: "#22c55e",
    text: "#dcfce7",
  },
  {
    id: "daylight-sage",
    name: "Daylight Sage",
    desc: "Clean light sage & crisp pine",
    bg: "#ecfdf5",
    accent: "#059669",
    text: "#064e3b",
  },
];

interface UserSettingsModalProps {
  isOpen: boolean;
  initialTab?:
    | "account"
    | "profile"
    | "security"
    | "appearance"
    | "voice"
    | "leaderboard"
    | "marketplace"
    | "privacy"
    | "keybinds"
    | "developer";
  onClose: () => void;
  onLogout?: () => void;
}

export default function UserSettingsModal({
  isOpen,
  initialTab = "account",
  onClose,
  onLogout,
}: UserSettingsModalProps) {
  const { client } = useChatContext() as any;
  const user = (client?.user || {}) as any;
  const currentUserId = String(client?.userID || user?.id || "");

  const [activeTab, setActiveTab] = useState<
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
  >(initialTab);

  useEffect(() => {
    if (isOpen && initialTab) {
      setActiveTab(initialTab);
    }
  }, [isOpen, initialTab]);
  const [displayName, setDisplayName] = useState("");
  const [avatarUrl, setAvatarUrl] = useState("");
  const [statusText, setStatusText] = useState("Encrypted • Online");
  const [pronouns, setPronouns] = useState("");
  const [bio, setBio] = useState("");
  const [bannerColor, setBannerColor] = useState("#064e3b");
  const [socialGithub, setSocialGithub] = useState("");
  const [socialTwitter, setSocialTwitter] = useState("");
  const [socialWebsite, setSocialWebsite] = useState("");
  const avatarFileRef = useRef<HTMLInputElement | null>(null);
  const bannerFileRef = useRef<HTMLInputElement | null>(null);

  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [twoFaEnabled, setTwoFaEnabled] = useState(false);
  const [twoFaMethod, setTwoFaMethod] = useState<"totp" | "email">("totp");
  const [twoFaEmail, setTwoFaEmail] = useState("");
  const [setupMethod, setSetupMethod] = useState<"totp" | "email">("totp");
  const [setupEmailInput, setSetupEmailInput] = useState("");
  const [pendingSecret, setPendingSecret] = useState("");
  const [pendingOtpUrl, setPendingOtpUrl] = useState("");
  const [emailOtpSent, setEmailOtpSent] = useState(false);
  const [otpInput, setOtpInput] = useState("");
  const [twoFaBusy, setTwoFaBusy] = useState(false);

  const [selectedTheme, setSelectedTheme] =
    useState<LeafstyThemeId>("midnight-emerald");
  const [compactMode, setCompactMode] = useState(false);
  const [soundEffects, setSoundEffects] = useState(true);

  const [readReceipts, setReadReceipts] = useState(true);
  const [onlineStatusVisible, setOnlineStatusVisible] = useState(true);
  const [dmFriendsOnly, setDmFriendsOnly] = useState(false);
  const [blockedUsers, setBlockedUsers] = useState<string[]>([]);
  const [devMode, setDevMode] = useState(false);

  const [testingMic, setTestingMic] = useState(false);
  const [micLevel, setMicLevel] = useState(0);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);

  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [errorText, setErrorText] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setDisplayName(user.displayName || user.name || currentUserId || "");
    setAvatarUrl(user.image || "");
    setStatusText(user.status || "Encrypted • Online");
    setPronouns(user.pronouns || "");
    setBio(user.bio || user.aboutMe || "");
    setBannerColor(user.banner || user.bannerColor || "#064e3b");
    setSocialGithub(user.socials?.github || "");
    setSocialTwitter(user.socials?.twitter || "");
    setSocialWebsite(user.socials?.website || "");
    setNewPassword("");
    setConfirmPassword("");
    setPendingSecret("");
    setPendingOtpUrl("");
    setEmailOtpSent(false);
    setOtpInput("");
    setErrorText(null);
    setSavedNotice(null);

    try {
      const savedTheme = localStorage.getItem(
        "leafsty_theme"
      ) as LeafstyThemeId;
      if (savedTheme) setSelectedTheme(savedTheme);
      setCompactMode(localStorage.getItem("leafsty_compact") === "true");
      setSoundEffects(localStorage.getItem("leafsty_sounds") !== "false");
      setReadReceipts(localStorage.getItem("leafsty_read_receipts") !== "false");
      setOnlineStatusVisible(
        localStorage.getItem("leafsty_online_visible") !== "false"
      );
      setDmFriendsOnly(localStorage.getItem("leafsty_dm_friends_only") === "true");
      setDevMode(localStorage.getItem("leafsty_dev_mode") === "true");
      const rawBlocked = JSON.parse(
        localStorage.getItem("leafsty_blocked_users") || "[]"
      );
      setBlockedUsers(Array.isArray(rawBlocked) ? rawBlocked : []);
    } catch {}

    if (currentUserId) {
      fetch("/api/2fa", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "status", userId: currentUserId }),
      })
        .then((r) => r.json())
        .then((d) => {
          setTwoFaEnabled(Boolean(d?.enabled));
          if (d?.method === "email" || d?.method === "totp") {
            setTwoFaMethod(d.method);
            setSetupMethod(d.method);
          }
          if (d?.email) {
            setTwoFaEmail(d.email);
            setSetupEmailInput(d.email);
          }
        })
        .catch(() => {});
    }
  }, [
    isOpen,
    currentUserId,
    user.displayName,
    user.name,
    user.image,
    user.status,
    user.pronouns,
    user.bio,
    user.aboutMe,
    user.banner,
    user.bannerColor,
    user.socials,
  ]);
  useEffect(() => {
    if (!testingMic) {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
      audioCtxRef.current?.close().catch(() => {});
      audioCtxRef.current = null;
      setMicLevel(0);
      return;
    }

    let cancelled = false;
    (async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: true,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        const AudioCtx =
          window.AudioContext || (window as any).webkitAudioContext;
        const ctx = new AudioCtx();
        audioCtxRef.current = ctx;
        const source = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 256;
        source.connect(analyser);
        const data = new Uint8Array(analyser.frequencyBinCount);

        const tick = () => {
          if (cancelled) return;
          analyser.getByteFrequencyData(data);
          let sum = 0;
          for (let i = 0; i < data.length; i++) sum += data[i];
          const avg = sum / data.length;
          setMicLevel(Math.min(100, Math.round((avg / 128) * 100)));
          rafRef.current = requestAnimationFrame(tick);
        };
        tick();
      } catch {
        setErrorText("Microphone permission denied.");
        setTestingMic(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [testingMic]);

  useEffect(() => {
    if (!isOpen) setTestingMic(false);
  }, [isOpen]);

  if (!isOpen) return null;

  const flashNotice = (msg: string) => {
    setSavedNotice(msg);
    setTimeout(() => setSavedNotice(null), 2600);
  };

  const handleAvatarFile = async (file?: File) => {
    if (!file || !file.type.startsWith("image/")) return;
    setSaving(true);
    setErrorText(null);
    try {
      const url = await uploadFileToVercelBlob(file);
      setAvatarUrl(url);
      flashNotice("Avatar uploaded! Click Save Profile to apply.");
    } catch (err: any) {
      setErrorText(err?.message || "Could not upload avatar");
    } finally {
      setSaving(false);
    }
  };

  const handleBannerFile = async (file?: File) => {
    if (!file || !file.type.startsWith("image/")) return;
    setSaving(true);
    setErrorText(null);
    try {
      const url = await uploadFileToVercelBlob(file);
      setBannerColor(url);
      flashNotice("Banner uploaded! Click Save Profile to apply.");
    } catch (err: any) {
      setErrorText(err?.message || "Could not upload banner");
    } finally {
      setSaving(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUserId) return;
    setSaving(true);
    setErrorText(null);
    try {
      const trimmedDisplayName = displayName.trim() || currentUserId;
      const cleanImage = avatarUrl.trim();
      const cleanStatus = statusText.trim() || "Encrypted • Online";
      const cleanPronouns = pronouns.trim();
      const cleanBio = bio.trim();
      const cleanBanner = bannerColor.trim() || "#064e3b";
      const cleanSocials = {
        github: socialGithub.trim(),
        twitter: socialTwitter.trim(),
        website: socialWebsite.trim(),
      };

      const res = await fetch("/api/profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: currentUserId,
          displayName: trimmedDisplayName,
          image: cleanImage,
          status: cleanStatus,
          pronouns: cleanPronouns,
          bio: cleanBio,
          banner: cleanBanner,
          socials: cleanSocials,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || "Could not update profile");

      if (client?.user) {
        (client.user as any).name = trimmedDisplayName;
        (client.user as any).displayName = trimmedDisplayName;
        (client.user as any).image = cleanImage;
        (client.user as any).status = cleanStatus;
        (client.user as any).pronouns = cleanPronouns;
        (client.user as any).bio = cleanBio;
        (client.user as any).banner = cleanBanner;
        (client.user as any).socials = cleanSocials;
      }

      window.dispatchEvent(new Event("leafsty:profile-updated"));
      flashNotice("Profile updated across all servers & DMs!");
    } catch (err: any) {
      setErrorText(err?.message || "Could not update profile");
    } finally {
      setSaving(false);
    }
  };

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPassword || newPassword.length < 6) {
      setErrorText("New password must be at least 6 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrorText("Passwords do not match.");
      return;
    }
    setSaving(true);
    setErrorText(null);
    try {
      const res = await fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "change-password",
          username: currentUserId,
          newPassword,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || "Could not update password");
      setNewPassword("");
      setConfirmPassword("");
      flashNotice("Password updated!");
    } catch (err: any) {
      setErrorText(err?.message || "Could not update password");
    } finally {
      setSaving(false);
    }
  };
  const handleStart2FASetup = async () => {
    if (!currentUserId) return;
    if (setupMethod === "email" && !setupEmailInput.trim().includes("@")) {
      setErrorText("Enter a valid email address for 2FA codes.");
      return;
    }
    setTwoFaBusy(true);
    setErrorText(null);
    try {
      const res = await fetch("/api/2fa", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "setup",
          userId: currentUserId,
          method: setupMethod,
          email: setupEmailInput.trim(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || "Could not start 2FA setup");
      if (data?.method === "email") {
        setEmailOtpSent(true);
        setPendingSecret("");
        setPendingOtpUrl("");
        flashNotice(`6-digit verification code sent to ${data.email}!`);
      } else {
        setEmailOtpSent(false);
        setPendingSecret(String(data?.secret || ""));
        setPendingOtpUrl(String(data?.otpauthUrl || ""));
      }
    } catch (err: any) {
      setErrorText(err?.message || "Could not start 2FA setup");
    } finally {
      setTwoFaBusy(false);
    }
  };

  const handleVerifyEnable2FA = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!otpInput.trim()) return;
    setTwoFaBusy(true);
    setErrorText(null);
    try {
      const res = await fetch("/api/2fa", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "verify-enable",
          userId: currentUserId,
          code: otpInput.trim(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || "Invalid verification code");
      setTwoFaEnabled(true);
      setTwoFaMethod(data?.method === "email" ? "email" : setupMethod);
      if (data?.email) setTwoFaEmail(data.email);
      setPendingSecret("");
      setPendingOtpUrl("");
      setEmailOtpSent(false);
      setOtpInput("");
      flashNotice("Two-Factor Authentication enabled!");
    } catch (err: any) {
      setErrorText(err?.message || "Verification failed");
    } finally {
      setTwoFaBusy(false);
    }
  };

  const handleDisable2FA = async () => {
    const ok = await leafstyConfirm({
      title: "Disable 2FA",
      danger: true,
      confirmLabel: "Disable 2FA",
      message:
        "Are you sure you want to disable Two-Factor Authentication on your account?",
    });
    if (!ok) return;
    setTwoFaBusy(true);
    setErrorText(null);
    try {
      const res = await fetch("/api/2fa", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "disable", userId: currentUserId }),
      });
      if (res.ok) {
        setTwoFaEnabled(false);
        flashNotice("2FA disabled.");
      }
    } finally {
      setTwoFaBusy(false);
    }
  };

  const handleSelectTheme = (themeId: LeafstyThemeId) => {
    setSelectedTheme(themeId);
    try {
      localStorage.setItem("leafsty_theme", themeId);
      window.dispatchEvent(
        new CustomEvent("leafsty:theme-changed", { detail: { themeId } })
      );
    } catch {}
    flashNotice("Theme applied!");
  };

  const togglePref = (
    key: string,
    nextVal: boolean,
    setter: (v: boolean) => void,
    label: string
  ) => {
    setter(nextVal);
    try {
      localStorage.setItem(key, String(nextVal));
      window.dispatchEvent(new Event("leafsty:prefs-updated"));
    } catch {}
    flashNotice(`${label} ${nextVal ? "enabled" : "disabled"}`);
  };

  const handleUnblockUser = async (targetId: string) => {
    const next = blockedUsers.filter((id) => id !== targetId);
    setBlockedUsers(next);
    try {
      localStorage.setItem("leafsty_blocked_users", JSON.stringify(next));
      window.dispatchEvent(new Event("leafsty:blocked-updated"));
    } catch {}
    await fetch("/api/moderation", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "unblock",
        userId: currentUserId,
        targetUserId: targetId,
      }),
    }).catch(() => {});
    flashNotice(`Unblocked @${targetId}`);
  };

  const isBannerUrl =
    bannerColor.startsWith("http") || bannerColor.startsWith("data:");
    return (
      <div
        onClick={onClose}
        className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4"
      >
        <div
          onClick={(e) => e.stopPropagation()}
          className="w-full max-w-4xl h-[88vh] rounded-3xl bg-[#081914] border border-emerald-500/25 shadow-2xl overflow-hidden text-emerald-50 flex flex-col sm:flex-row"
        >
          <aside className="w-full sm:w-56 bg-[#061410] border-b sm:border-b-0 sm:border-r border-emerald-500/15 p-3 sm:p-4 flex sm:flex-col justify-between gap-2 overflow-x-auto sm:overflow-y-auto shrink-0">
            <div className="flex sm:flex-col gap-1 min-w-max sm:min-w-0">
              <div className="hidden sm:block px-3 pb-2 text-[10px] font-extrabold uppercase tracking-wider text-emerald-400/70">
                User Settings
              </div>
  
              <button
                type="button"
                onClick={() => setActiveTab("account")}
                className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-extrabold transition cursor-pointer ${
                  activeTab === "account"
                    ? "bg-emerald-600 text-white"
                    : "text-emerald-200/75 hover:text-white hover:bg-emerald-500/15"
                }`}
              >
                <User className="w-4 h-4 shrink-0" />
                <span>My Account</span>
              </button>
  
              <button
                type="button"
                onClick={() => setActiveTab("profile")}
                className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-extrabold transition cursor-pointer ${
                  activeTab === "profile"
                    ? "bg-emerald-600 text-white"
                    : "text-emerald-200/75 hover:text-white hover:bg-emerald-500/15"
                }`}
              >
                <Sparkles className="w-4 h-4 shrink-0" />
                <span>Profile</span>
              </button>
  
              <button
                type="button"
                onClick={() => setActiveTab("security")}
                className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-extrabold transition cursor-pointer ${
                  activeTab === "security"
                    ? "bg-emerald-600 text-white"
                    : "text-emerald-200/75 hover:text-white hover:bg-emerald-500/15"
                }`}
              >
                <Shield className="w-4 h-4 shrink-0" />
                <span>Security &amp; 2FA</span>
              </button>
  
              <button
                type="button"
                onClick={() => setActiveTab("appearance")}
                className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-extrabold transition cursor-pointer ${
                  activeTab === "appearance"
                    ? "bg-emerald-600 text-white"
                    : "text-emerald-200/75 hover:text-white hover:bg-emerald-500/15"
                }`}
              >
                <Palette className="w-4 h-4 shrink-0" />
                <span>Appearance</span>
              </button>
  
              <button
                type="button"
                onClick={() => setActiveTab("voice")}
                className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-extrabold transition cursor-pointer ${
                  activeTab === "voice"
                    ? "bg-emerald-600 text-white"
                    : "text-emerald-200/75 hover:text-white hover:bg-emerald-500/15"
                }`}
              >
                <Mic className="w-4 h-4 shrink-0" />
                <span>Voice &amp; Video</span>
              </button>
  
              <button
                type="button"
                onClick={() => setActiveTab("leaderboard")}
                className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-extrabold transition cursor-pointer ${
                  activeTab === "leaderboard"
                    ? "bg-emerald-600 text-white"
                    : "text-emerald-200/75 hover:text-white hover:bg-emerald-500/15"
                }`}
              >
                <Trophy className="w-4 h-4 shrink-0" />
                <span>Leafs Leaderboard</span>
              </button>
  
              <button
                type="button"
                onClick={() => setActiveTab("marketplace")}
                className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-extrabold transition cursor-pointer ${
                  activeTab === "marketplace"
                    ? "bg-emerald-600 text-white"
                    : "text-emerald-200/75 hover:text-white hover:bg-emerald-500/15"
                }`}
              >
                <Store className="w-4 h-4 shrink-0" />
                <span>Creator Shop</span>
              </button>
  
              <button
                type="button"
                onClick={() => setActiveTab("privacy")}
                className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-extrabold transition cursor-pointer ${
                  activeTab === "privacy"
                    ? "bg-emerald-600 text-white"
                    : "text-emerald-200/75 hover:text-white hover:bg-emerald-500/15"
                }`}
              >
                <Lock className="w-4 h-4 shrink-0" />
                <span>Privacy &amp; Safety</span>
              </button>
  
              <button
                type="button"
                onClick={() => setActiveTab("keybinds")}
                className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-extrabold transition cursor-pointer ${
                  activeTab === "keybinds"
                    ? "bg-emerald-600 text-white"
                    : "text-emerald-200/75 hover:text-white hover:bg-emerald-500/15"
                }`}
              >
                <Keyboard className="w-4 h-4 shrink-0" />
                <span>Keybinds</span>
              </button>
  
              <button
                type="button"
                onClick={() => setActiveTab("developer")}
                className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-extrabold transition cursor-pointer ${
                  activeTab === "developer"
                    ? "bg-emerald-600 text-white"
                    : "text-emerald-200/75 hover:text-white hover:bg-emerald-500/15"
                }`}
              >
                <Code2 className="w-4 h-4 shrink-0" />
                <span>Developer</span>
              </button>
            </div>
  
            <button
            type="button"
            onClick={() => {
              onClose();
              if (onLogout) {
                onLogout();
              } else {
                try {
                  localStorage.removeItem("leafsty_user");
                } catch {}
                client?.disconnectUser?.().catch(() => {});
                window.location.reload();
              }
            }}
            className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-extrabold text-red-400 hover:bg-red-500/15 transition cursor-pointer shrink-0"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            <span>Log Out</span>
          </button>
          </aside>
          <div className="flex-1 flex flex-col min-w-0">
          <div className="px-6 py-4 border-b border-emerald-500/15 bg-[#061410] flex items-center justify-between">
            <h2 className="text-base font-extrabold text-white capitalize">
              {activeTab === "security"
                ? "Security & Two-Factor Auth"
                : activeTab === "voice"
                ? "Voice & Video"
                : activeTab === "leaderboard"
                ? "Leafs Leaderboard"
                : activeTab === "marketplace"
                ? "Creator Sticker Shop"
                : activeTab === "privacy"
                ? "Privacy & Safety"
                : activeTab}
            </h2>
            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-full bg-[#0d261e] border border-emerald-500/25 flex items-center justify-center text-emerald-200 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-6 space-y-6">
            {savedNotice && (
              <div className="px-4 py-2.5 rounded-xl bg-emerald-500/20 border border-emerald-400/40 text-xs font-bold text-emerald-200 flex items-center gap-2">
                <Check className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>{savedNotice}</span>
              </div>
            )}

            {errorText && (
              <div className="px-4 py-2.5 rounded-xl bg-red-500/15 border border-red-500/30 text-xs text-red-300">
                {errorText}
              </div>
            )}

            {activeTab === "account" && (
              <div className="space-y-5">
                <div className="rounded-2xl bg-[#0d261e] border border-emerald-500/20 overflow-hidden">
                  <div
                    className="h-24 w-full bg-cover bg-center"
                    style={
                      isBannerUrl
                        ? { backgroundImage: `url(${bannerColor})` }
                        : { backgroundColor: bannerColor || "#064e3b" }
                    }
                  />
                  <div className="px-5 pb-5 -mt-9 flex flex-wrap items-end justify-between gap-3">
                    <div className="flex items-end gap-3.5">
                      <div className="w-16 h-16 rounded-full bg-emerald-600 ring-4 ring-[#0d261e] text-white font-black text-2xl flex items-center justify-center overflow-hidden shrink-0">
                        {avatarUrl ? (
                          <img
                            src={avatarUrl}
                            alt={displayName}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          (displayName || currentUserId || "L")
                            .charAt(0)
                            .toUpperCase()
                        )}
                      </div>
                      <div className="pb-0.5">
                        <div className="text-base font-extrabold text-white">
                          {displayName || currentUserId}
                        </div>
                        <div className="text-xs text-emerald-300/75">
                          @{currentUserId}
                          {pronouns ? ` · ${pronouns}` : ""}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveTab("profile")}
                      className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold cursor-pointer"
                    >
                      Edit User Profile
                    </button>
                  </div>
                </div>

                <form
                  onSubmit={handleUpdatePassword}
                  className="p-4 rounded-2xl bg-[#0d261e] border border-emerald-500/20 space-y-3"
                >
                  <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-emerald-400">
                    <KeyRound className="w-3.5 h-3.5" />
                    <span>Change Password</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <input
                      type="password"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="New password (min 6 chars)"
                      className="px-3.5 py-2 rounded-xl bg-[#061410] border border-emerald-500/25 text-xs text-white focus:outline-none focus:border-emerald-400"
                    />
                    <input
                      type="password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Confirm new password"
                      className="px-3.5 py-2 rounded-xl bg-[#061410] border border-emerald-500/25 text-xs text-white focus:outline-none focus:border-emerald-400"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={saving || !newPassword}
                    className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-45 text-white text-xs font-extrabold cursor-pointer"
                  >
                    {saving ? "Updating..." : "Update Password"}
                  </button>
                </form>
              </div>
            )}
            {activeTab === "profile" && (
              <form onSubmit={handleSaveProfile} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-emerald-300/75 mb-1">
                      Display Name
                    </label>
                    <input
                      type="text"
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      className="w-full px-3.5 py-2 rounded-xl bg-[#0d261e] border border-emerald-500/25 text-xs text-white focus:outline-none focus:border-emerald-400"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-emerald-300/75 mb-1">
                      Pronouns
                    </label>
                    <input
                      type="text"
                      value={pronouns}
                      onChange={(e) => setPronouns(e.target.value)}
                      placeholder="e.g. they/them, he/him, she/her"
                      className="w-full px-3.5 py-2 rounded-xl bg-[#0d261e] border border-emerald-500/25 text-xs text-white focus:outline-none focus:border-emerald-400"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-emerald-300/75 mb-1">
                    Custom Status
                  </label>
                  <input
                    type="text"
                    value={statusText}
                    onChange={(e) => setStatusText(e.target.value)}
                    placeholder="Encrypted • Online"
                    className="w-full px-3.5 py-2 rounded-xl bg-[#0d261e] border border-emerald-500/25 text-xs text-white focus:outline-none focus:border-emerald-400"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-emerald-300/75 mb-1">
                    About Me / Bio
                  </label>
                  <textarea
                    rows={3}
                    value={bio}
                    onChange={(e) => setBio(e.target.value)}
                    placeholder="Tell friends a little about yourself..."
                    className="w-full px-3.5 py-2 rounded-xl bg-[#0d261e] border border-emerald-500/25 text-xs text-white focus:outline-none focus:border-emerald-400 resize-none"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-emerald-300/75 mb-1">
                      Avatar URL or Upload
                    </label>
                    <div className="flex gap-2">
                      <input
                        ref={avatarFileRef}
                        type="file"
                        accept="image/*"
                        onChange={(e) => {
                          handleAvatarFile(e.target.files?.[0]);
                          e.target.value = "";
                        }}
                        className="hidden"
                      />
                      <input
                        type="text"
                        value={avatarUrl}
                        onChange={(e) => setAvatarUrl(e.target.value)}
                        placeholder="https://..."
                        className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-[#0d261e] border border-emerald-500/25 text-xs text-white focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => avatarFileRef.current?.click()}
                        title="Upload Avatar"
                        className="px-3 py-2 rounded-xl bg-emerald-500/20 border border-emerald-400/30 text-emerald-200 text-xs font-bold cursor-pointer shrink-0"
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-emerald-300/75 mb-1">
                      Banner Color or Image
                    </label>
                    <div className="flex gap-2">
                      <input
                        ref={bannerFileRef}
                        type="file"
                        accept="image/*"
                        onChange={(e) => {
                          handleBannerFile(e.target.files?.[0]);
                          e.target.value = "";
                        }}
                        className="hidden"
                      />
                      <input
                        type="text"
                        value={bannerColor}
                        onChange={(e) => setBannerColor(e.target.value)}
                        placeholder="#064e3b or https://..."
                        className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-[#0d261e] border border-emerald-500/25 text-xs text-white focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => bannerFileRef.current?.click()}
                        title="Upload Banner"
                        className="px-3 py-2 rounded-xl bg-emerald-500/20 border border-emerald-400/30 text-emerald-200 text-xs font-bold cursor-pointer shrink-0"
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="relative">
                    <Link2 className="w-3.5 h-3.5 text-emerald-400/60 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={socialGithub}
                      onChange={(e) => setSocialGithub(e.target.value)}
                      placeholder="GitHub username"
                      className="w-full pl-8 pr-3 py-2 rounded-xl bg-[#0d261e] border border-emerald-500/25 text-xs text-white focus:outline-none"
                    />
                  </div>
                  <div className="relative">
                    <Link2 className="w-3.5 h-3.5 text-emerald-400/60 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={socialTwitter}
                      onChange={(e) => setSocialTwitter(e.target.value)}
                      placeholder="X / Twitter handle"
                      className="w-full pl-8 pr-3 py-2 rounded-xl bg-[#0d261e] border border-emerald-500/25 text-xs text-white focus:outline-none"
                    />
                  </div>
                  <div className="relative">
                    <Link2 className="w-3.5 h-3.5 text-emerald-400/60 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={socialWebsite}
                      onChange={(e) => setSocialWebsite(e.target.value)}
                      placeholder="Website URL"
                      className="w-full pl-8 pr-3 py-2 rounded-xl bg-[#0d261e] border border-emerald-500/25 text-xs text-white focus:outline-none"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-extrabold cursor-pointer"
                >
                  {saving ? "Saving..." : "Save Profile"}
                </button>
              </form>
            )}
            {activeTab === "security" && (
              <div className="space-y-4">
                <div className="p-4 rounded-2xl bg-[#0d261e] border border-emerald-500/20 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="text-sm font-extrabold text-white flex items-center gap-2">
                      <span>Two-Factor Authentication (2FA)</span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                          twoFaEnabled
                            ? "bg-emerald-500/20 text-emerald-300 border border-emerald-400/40"
                            : "bg-amber-500/20 text-amber-300 border border-amber-400/40"
                        }`}
                      >
                        {twoFaEnabled
                          ? `ENABLED (${twoFaMethod.toUpperCase()})`
                          : "OFF"}
                      </span>
                    </div>
                    <p className="text-xs text-emerald-300/70 mt-0.5">
                      {twoFaEnabled && twoFaMethod === "email"
                        ? `6-digit codes sent to ${twoFaEmail} at sign-in.`
                        : "Protect your Leafsty account with a 6-digit code at sign-in."}
                    </p>
                  </div>

                  {twoFaEnabled ? (
                    <button
                      type="button"
                      disabled={twoFaBusy}
                      onClick={handleDisable2FA}
                      className="px-4 py-2 rounded-xl bg-red-500/20 hover:bg-red-500/30 border border-red-500/40 text-red-300 text-xs font-extrabold cursor-pointer"
                    >
                      Disable 2FA
                    </button>
                  ) : (
                    !pendingSecret &&
                    !emailOtpSent && (
                      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 w-full sm:w-auto">
                        <div className="flex rounded-xl bg-[#061410] p-1 border border-emerald-500/20">
                          <button
                            type="button"
                            onClick={() => setSetupMethod("totp")}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                              setupMethod === "totp"
                                ? "bg-emerald-600 text-white"
                                : "text-emerald-300/75"
                            }`}
                          >
                            Authenticator App
                          </button>
                          <button
                            type="button"
                            onClick={() => setSetupMethod("email")}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                              setupMethod === "email"
                                ? "bg-emerald-600 text-white"
                                : "text-emerald-300/75"
                            }`}
                          >
                            Email OTP
                          </button>
                        </div>

                        {setupMethod === "email" && (
                          <input
                            type="email"
                            value={setupEmailInput}
                            onChange={(e) => setSetupEmailInput(e.target.value)}
                            placeholder="Enter email address"
                            className="px-3 py-2 rounded-xl bg-[#061410] border border-emerald-500/25 text-xs text-white focus:outline-none"
                          />
                        )}

                        <button
                          type="button"
                          disabled={twoFaBusy}
                          onClick={handleStart2FASetup}
                          className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold cursor-pointer"
                        >
                          {twoFaBusy
                            ? "Starting..."
                            : setupMethod === "email"
                            ? "Send Email Code"
                            : "Enable 2FA"}
                        </button>
                      </div>
                    )
                  )}
                </div>

                {(pendingSecret || emailOtpSent) && !twoFaEnabled && (
                  <form
                    onSubmit={handleVerifyEnable2FA}
                    className="p-4 rounded-2xl bg-[#0d261e] border border-emerald-400/35 space-y-3"
                  >
                    {pendingSecret ? (
                      <>
                        <div className="text-xs font-extrabold text-emerald-200">
                          Step 1: Add this setup key to Google Authenticator, Authy, or 1Password:
                        </div>
                        <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#061410] border border-emerald-500/25 font-mono text-xs text-emerald-300 select-all">
                          <span className="truncate">{pendingSecret}</span>
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard?.writeText(pendingSecret);
                              flashNotice("Setup key copied!");
                            }}
                            className="p-1.5 rounded-lg hover:bg-emerald-500/20 text-emerald-200 cursor-pointer shrink-0"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        {pendingOtpUrl && (
                          <div className="text-[11px] text-emerald-300/65 break-all">
                            URI: {pendingOtpUrl}
                          </div>
                        )}
                      </>
                    ) : (
                      <div className="flex items-center gap-2 text-xs font-extrabold text-emerald-200">
                        <Mail className="w-4 h-4 text-emerald-400 shrink-0" />
                        <span>
                          We sent a 6-digit verification code to{" "}
                          <strong>{setupEmailInput}</strong>.
                        </span>
                      </div>
                    )}

                    <div className="text-xs font-extrabold text-emerald-200">
                      Step 2: Enter the 6-digit code to activate 2FA:
                    </div>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={6}
                        value={otpInput}
                        onChange={(e) =>
                          setOtpInput(e.target.value.replace(/\D/g, ""))
                        }
                        placeholder="000000"
                        className="w-40 px-3.5 py-2 rounded-xl bg-[#061410] border border-emerald-500/30 font-mono text-sm tracking-widest text-white focus:outline-none focus:border-emerald-400"
                      />
                      <button
                        type="submit"
                        disabled={twoFaBusy || otpInput.length !== 6}
                        className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-45 text-white text-xs font-extrabold cursor-pointer"
                      >
                        {twoFaBusy ? "Verifying..." : "Verify & Enable"}
                      </button>
                    </div>
                  </form>
                )}
              </div>
            )}
            {activeTab === "appearance" && (
              <div className="space-y-5">
                <div>
                  <div className="text-xs font-extrabold uppercase tracking-wider text-emerald-400/80 mb-2.5">
                    Color Theme
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {LEAFSTY_THEMES.map((t) => {
                      const active = selectedTheme === t.id;
                      return (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => handleSelectTheme(t.id)}
                          className={`p-3.5 rounded-2xl border text-left transition cursor-pointer flex items-center justify-between gap-3 ${
                            active
                              ? "bg-emerald-500/20 border-emerald-400"
                              : "bg-[#0d261e] border-emerald-500/20 hover:border-emerald-400/45"
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-extrabold text-white truncate">
                              {t.name}
                            </div>
                            <div className="text-[11px] text-emerald-300/70 truncate">
                              {t.desc}
                            </div>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <span
                              style={{ backgroundColor: t.bg }}
                              className="w-5 h-5 rounded-full border border-white/25"
                            />
                            <span
                              style={{ backgroundColor: t.accent }}
                              className="w-5 h-5 rounded-full border border-white/25"
                            />
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-[#0d261e] border border-emerald-500/20 flex items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-extrabold text-white">
                      Compact Message Density
                    </div>
                    <div className="text-[11px] text-emerald-300/70">
                      Tighten spacing between messages in chat
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      togglePref(
                        "leafsty_compact",
                        !compactMode,
                        setCompactMode,
                        "Compact density"
                      )
                    }
                    className={`px-3.5 py-1.5 rounded-full text-xs font-extrabold cursor-pointer ${
                      compactMode
                        ? "bg-emerald-600 text-white"
                        : "bg-[#061410] border border-emerald-500/25 text-emerald-200"
                    }`}
                  >
                    {compactMode ? "On" : "Off"}
                  </button>
                </div>
              </div>
            )}
            {activeTab === "voice" && (
              <div className="space-y-4">
                <div className="p-4 rounded-2xl bg-[#0d261e] border border-emerald-500/20 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <div className="text-sm font-extrabold text-white">
                        Microphone Input &amp; Live Level Test
                      </div>
                      <p className="text-xs text-emerald-300/70">
                        Speak into your microphone to verify input sensitivity.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setTestingMic((v) => !v)}
                      className={`px-4 py-2 rounded-xl text-xs font-extrabold cursor-pointer inline-flex items-center gap-1.5 ${
                        testingMic
                          ? "bg-red-600 hover:bg-red-500 text-white"
                          : "bg-emerald-600 hover:bg-emerald-500 text-white"
                      }`}
                    >
                      <Volume2 className="w-4 h-4" />
                      <span>{testingMic ? "Stop Test" : "Test Mic"}</span>
                    </button>
                  </div>

                  <div className="w-full h-3 rounded-full bg-[#061410] border border-emerald-500/20 overflow-hidden">
                    <div
                      style={{ width: `${micLevel}%` }}
                      className="h-full bg-emerald-400 transition-all duration-75"
                    />
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-[#0d261e] border border-emerald-500/20 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <Bell className="w-4 h-4 text-emerald-400 shrink-0" />
                    <div>
                      <div className="text-xs font-extrabold text-white">
                        Call &amp; Message Sound Effects
                      </div>
                      <div className="text-[11px] text-emerald-300/70">
                        Play ringtones, join/leave chimes, and ping alerts
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      togglePref(
                        "leafsty_sounds",
                        !soundEffects,
                        setSoundEffects,
                        "Sound effects"
                      )
                    }
                    className={`px-3.5 py-1.5 rounded-full text-xs font-extrabold cursor-pointer ${
                      soundEffects
                        ? "bg-emerald-600 text-white"
                        : "bg-[#061410] border border-emerald-500/25 text-emerald-200"
                    }`}
                  >
                    {soundEffects ? "On" : "Off"}
                  </button>
                </div>
              </div>
            )}

            {activeTab === "leaderboard" && (
              <LeafsLeaderboard currentUserId={currentUserId} />
            )}

            {activeTab === "marketplace" && (
              <CreatorMarketplace currentUserId={currentUserId} />
            )}
            {activeTab === "privacy" && (
              <div className="space-y-4">
                <div className="p-4 rounded-2xl bg-[#0d261e] border border-emerald-500/20 flex items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-extrabold text-white">
                      Send Read Receipts
                    </div>
                    <div className="text-[11px] text-emerald-300/70">
                      Let friends see when you have read their messages
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      togglePref(
                        "leafsty_read_receipts",
                        !readReceipts,
                        setReadReceipts,
                        "Read receipts"
                      )
                    }
                    className={`px-3.5 py-1.5 rounded-full text-xs font-extrabold cursor-pointer ${
                      readReceipts
                        ? "bg-emerald-600 text-white"
                        : "bg-[#061410] border border-emerald-500/25 text-emerald-200"
                    }`}
                  >
                    {readReceipts ? "On" : "Off"}
                  </button>
                </div>

                <div className="p-4 rounded-2xl bg-[#0d261e] border border-emerald-500/20 flex items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-extrabold text-white">
                      Show Online Status
                    </div>
                    <div className="text-[11px] text-emerald-300/70">
                      Display your active emerald dot to other Leafsty members
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      togglePref(
                        "leafsty_online_visible",
                        !onlineStatusVisible,
                        setOnlineStatusVisible,
                        "Online status"
                      )
                    }
                    className={`px-3.5 py-1.5 rounded-full text-xs font-extrabold cursor-pointer ${
                      onlineStatusVisible
                        ? "bg-emerald-600 text-white"
                        : "bg-[#061410] border border-emerald-500/25 text-emerald-200"
                    }`}
                  >
                    {onlineStatusVisible ? "On" : "Off"}
                  </button>
                </div>

                <div className="p-4 rounded-2xl bg-[#0d261e] border border-emerald-500/20 flex items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-extrabold text-white">
                      Friends-Only Direct Messages
                    </div>
                    <div className="text-[11px] text-emerald-300/70">
                      Only allow new DMs from people in your Friends list
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      togglePref(
                        "leafsty_dm_friends_only",
                        !dmFriendsOnly,
                        setDmFriendsOnly,
                        "Friends-only DMs"
                      )
                    }
                    className={`px-3.5 py-1.5 rounded-full text-xs font-extrabold cursor-pointer ${
                      dmFriendsOnly
                        ? "bg-emerald-600 text-white"
                        : "bg-[#061410] border border-emerald-500/25 text-emerald-200"
                    }`}
                  >
                    {dmFriendsOnly ? "On" : "Off"}
                  </button>
                </div>

                <div className="p-4 rounded-2xl bg-[#0d261e] border border-emerald-500/20 space-y-2.5">
                  <div className="text-xs font-extrabold text-white">
                    Blocked Users ({blockedUsers.length})
                  </div>
                  {blockedUsers.length === 0 ? (
                    <p className="text-xs text-emerald-300/65">
                      You haven&apos;t blocked anyone.
                    </p>
                  ) : (
                    <div className="space-y-1.5">
                      {blockedUsers.map((uid) => (
                        <div
                          key={uid}
                          className="flex items-center justify-between px-3 py-2 rounded-xl bg-[#061410] text-xs"
                        >
                          <span className="font-bold text-emerald-100">
                            @{uid}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleUnblockUser(uid)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-red-500/20 hover:bg-red-500/30 text-red-300 font-bold cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" />
                            <span>Unblock</span>
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
            {activeTab === "keybinds" && (
              <div className="space-y-2.5">
                {[
                  {
                    action: "Open Leafsty Terminal / Quick Switcher",
                    keys: ["Ctrl / ⌘", "K"],
                  },
                  {
                    action: "Open User Settings",
                    keys: ["Ctrl / ⌘", ","],
                  },
                  {
                    action: "Send Message",
                    keys: ["Enter"],
                  },
                  {
                    action: "Insert New Line in Message",
                    keys: ["Shift", "Enter"],
                  },
                  {
                    action: "Close Active Modal or Reply Bar",
                    keys: ["Esc"],
                  },
                ].map((kb, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-[#0d261e] border border-emerald-500/20"
                  >
                    <span className="text-xs font-bold text-emerald-100">
                      {kb.action}
                    </span>
                    <div className="flex items-center gap-1 shrink-0">
                      {kb.keys.map((k, ki) => (
                        <kbd
                          key={ki}
                          className="px-2 py-1 rounded-lg bg-[#061410] border border-emerald-500/30 font-mono text-[11px] font-extrabold text-emerald-300"
                        >
                          {k}
                        </kbd>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {activeTab === "developer" && (
              <div className="space-y-4">
                <div className="p-4 rounded-2xl bg-[#0d261e] border border-emerald-500/20 flex items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-extrabold text-white">
                      Developer Mode
                    </div>
                    <div className="text-[11px] text-emerald-300/70">
                      Show message IDs, user IDs, and channel CIDs in context menus
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      togglePref(
                        "leafsty_dev_mode",
                        !devMode,
                        setDevMode,
                        "Developer mode"
                      )
                    }
                    className={`px-3.5 py-1.5 rounded-full text-xs font-extrabold cursor-pointer ${
                      devMode
                        ? "bg-emerald-600 text-white"
                        : "bg-[#061410] border border-emerald-500/25 text-emerald-200"
                    }`}
                  >
                    {devMode ? "On" : "Off"}
                  </button>
                </div>

                <div className="p-4 rounded-2xl bg-[#0d261e] border border-emerald-500/20 space-y-3">
                  <div className="text-xs font-extrabold text-white">
                    App Diagnostics &amp; Updates
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        window.dispatchEvent(
                          new Event("leafsty:check-updates")
                        );
                        flashNotice("Checking Netlify for latest deploy...");
                      }}
                      className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>Check for Updates</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        const diag = {
                          userId: currentUserId,
                          theme: selectedTheme,
                          buildId:
                            process.env.NEXT_PUBLIC_BUILD_ID || "local-dev",
                          userAgent:
                            typeof navigator !== "undefined"
                              ? navigator.userAgent
                              : "",
                          timestamp: new Date().toISOString(),
                        };
                        const blob = new Blob([JSON.stringify(diag, null, 2)], {
                          type: "application/json",
                        });
                        const url = URL.createObjectURL(blob);
                        const a = document.createElement("a");
                        a.href = url;
                        a.download = `leafsty-diagnostics-${Date.now()}.json`;
                        a.click();
                        URL.revokeObjectURL(url);
                        flashNotice("Diagnostics exported!");
                      }}
                      className="px-3.5 py-2 rounded-xl bg-[#061410] hover:bg-emerald-500/20 border border-emerald-500/25 text-emerald-200 text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Export Diagnostics</span>
                    </button>

                    <a
                      href="mailto:support@https://realleafygreen.com"
                      className="px-3.5 py-2 rounded-xl bg-[#061410] hover:bg-emerald-500/20 border border-emerald-500/25 text-emerald-200 text-xs font-extrabold inline-flex items-center gap-1.5"
                    >
                      <Bug className="w-3.5 h-3.5" />
                      <span>Report Bug</span>
                    </a>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
  