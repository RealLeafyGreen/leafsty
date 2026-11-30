"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  SLEEP_CURFEW_KEY,
  getSleepCurfewConfig,
  getLocalUtcLabel,
} from "./SleepCurfewOverlay";
import {
  X,
  User,
  Palette,
  Mic,
  Shield,
  Bell,
  Keyboard,
  Terminal,
  LogOut,
  Check,
  Plus,
  Lock,
  Volume2,
  Video,
  Image as ImageIcon,
} from "lucide-react";

import { LEAFSTY_SOCIAL_PLATFORMS } from "../utils/leafstySocials";
import { SocialBrandIcon } from "./SocialBrandIcon";

export interface UserSettingsModalProps {
  isOpen: boolean;
  user?: any;
  profile?: any;
  onClose: () => void;
  onSave?: (updated: any) => Promise<void> | void;
  onLogout?: () => void;
}

const BANNER_COLORS = [
  "#10b981",
  "#14b8a6",
  "#06b6d4",
  "#3b82f6",
  "#6366f1",
  "#a855f7",
  "#ec4899",
  "#f43f5e",
  "#f59e0b",
  "#84cc16",
  "linear-gradient(135deg, #10b981 0%, #06b6d4 100%)",
  "linear-gradient(135deg, #6366f1 0%, #ec4899 100%)",
  "linear-gradient(135deg, #f59e0b 0%, #ef4444 100%)",
  "linear-gradient(135deg, #0f172a 0%, #059669 100%)",
];

const LEAFSTY_THEMES = [
  {
    id: "dark",
    name: "Midnight Forest",
    desc: "Classic deep emerald dark mode",
    swatch: "from-[#061410] via-[#0d261e] to-emerald-500",
  },
  {
    id: "light",
    name: "Botanical Daylight",
    desc: "Crisp sunlit sage & white",
    swatch: "from-emerald-100 via-teal-50 to-emerald-500",
  },
  {
    id: "abyss",
    name: "Bioluminescent Abyss",
    desc: "Deep ocean midnight & cyan glow",
    swatch: "from-[#030712] via-[#0c192c] to-cyan-400",
  },
  {
    id: "sakura",
    name: "Twilight Blossom",
    desc: "Velvet plum & soft rose accents",
    swatch: "from-[#160b18] via-[#27132a] to-pink-400",
  },
  {
    id: "amber",
    name: "Autumn Canopy",
    desc: "Warm espresso & golden amber",
    swatch: "from-[#171008] via-[#291c0e] to-amber-400",
  },
  {
    id: "amoled",
    name: "Pitch OLED",
    desc: "True zero-nit black with neon mint",
    swatch: "from-black via-zinc-950 to-emerald-400",
  },
] as const;

type SettingsTab =
  | "account"
  | "profile"
  | "appearance"
  | "voice"
  | "privacy"
  | "notifications"
  | "keybinds"
  | "developer";

export default function UserSettingsModal({
  isOpen,
  user,
  profile,
  onClose,
  onSave,
  onLogout,
}: UserSettingsModalProps) {
  const sourceUser = profile || user || {};
    const userId = (() => {
    const direct = String(sourceUser?.id || "").trim().toLowerCase();
    if (direct) return direct;
    if (typeof window !== "undefined") {
      try {
        const raw = JSON.parse(localStorage.getItem("leafsty_user") || "{}");
        return String(raw?.id || "").trim().toLowerCase();
      } catch {}
    }
    return "";
  })();


  const [activeTab, setActiveTab] = useState<SettingsTab>("profile");
  const [theme, setTheme] = useState<string>("dark");
  const [saving, setSaving] = useState(false);
  const [savedBanner, setSavedBanner] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [adminNotice, setAdminNotice] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const [form, setForm] = useState({
    name: sourceUser?.displayName || sourceUser?.name || userId || "",
    username: sourceUser?.username || sourceUser?.handle || userId || "",
    avatarUrl: sourceUser?.image || "",
    bannerColor: sourceUser?.banner || sourceUser?.bannerColor || "#10b981",
    status:
      sourceUser?.status || sourceUser?.statusText || "Encrypted • Online",
    pronouns: sourceUser?.pronouns || "",
    bio: sourceUser?.bio || sourceUser?.aboutMe || "",
    socials: (sourceUser?.socials ||
      sourceUser?.custom?.socials ||
      {}) as Record<string, string>,
  });

  const [prefs, setPrefs] = useState({
    compactMode: false,
    soundEffects: true,
    desktopNotifications: true,
    dmNotifications: true,
    serverNotifications: true,
    mentionOnlyServers: false,
    showMessagePreview: true,
    dndMuteAll: true,
    readReceipts: true,
    typingIndicators: true,
    noiseSuppression: true,
    echoCancellation: true,
  });

  const [pwForm, setPwForm] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });
  const [pwStatus, setPwStatus] = useState<{
    loading: boolean;
    error: string | null;
    success: boolean;
  }>({ loading: false, error: null, success: false });

  const [testingMic, setTestingMic] = useState(false);
  const [micBars, setMicBars] = useState<number[]>(Array(24).fill(8));
  const [micError, setMicError] = useState<string | null>(null);
  const [testingVideo, setTestingVideo] = useState(false);
  const [videoError, setVideoError] = useState<string | null>(null);
  const videoPreviewRef = useRef<HTMLVideoElement | null>(null);

  const [sleepCurfew, setSleepCurfew] = useState(() => getSleepCurfewConfig());

  const updateSleepCurfew = (
    patch: Partial<{ enabled: boolean; startHour: number; endHour: number }>
  ) => {
    setSleepCurfew((prev) => {
      const next = { ...prev, ...patch };
      try {
        localStorage.setItem(SLEEP_CURFEW_KEY, JSON.stringify(next));
        window.dispatchEvent(new Event("leafsty:curfew-updated"));
      } catch {}
      return next;
    });
  };

  const avatarFileInputRef = useRef<HTMLInputElement | null>(null);
  const bannerFileInputRef = useRef<HTMLInputElement | null>(null);
  useEffect(() => {
    if (!isOpen) {
      setTestingMic(false);
      setTestingVideo(false);
      return;
    }

    let cancelled = false;
    let savedLocal: any = {};
    try {
      const raw = JSON.parse(localStorage.getItem("leafsty_user") || "{}");
      if (String(raw?.id || "").toLowerCase() === userId) savedLocal = raw;
    } catch {}

    const applyUserToForm = (u: any) => {
      const merged = { ...sourceUser, ...savedLocal, ...(u || {}) };
      const resolvedDisplay =
        (merged.displayName && merged.displayName !== userId
          ? merged.displayName
          : "") ||
        (merged.name && merged.name !== userId ? merged.name : "") ||
        merged.name ||
        userId ||
        "";

      setForm({
        name: resolvedDisplay,
        username: merged.username || merged.handle || userId || "",
        avatarUrl: merged.image || "",
        bannerColor: merged.banner || merged.bannerColor || "#10b981",
        status:
          merged.status || merged.statusText || "Encrypted • Online",
        pronouns: merged.pronouns || "",
        bio: merged.bio || merged.aboutMe || "",
        socials: {
          ...(sourceUser?.custom?.socials || {}),
          ...(sourceUser?.socials || {}),
          ...(savedLocal?.socials || {}),
          ...(u?.custom?.socials || {}),
          ...(u?.socials || {}),
        },
      });
    };

    applyUserToForm(null);

    if (userId) {
      fetch("/api/users")
        .then((r) => (r.ok ? r.json() : { users: [] }))
        .then((data) => {
          if (cancelled) return;
          const found = (data?.users || []).find(
            (u: any) => String(u?.id || "").trim().toLowerCase() === userId
          );
          if (found) {
            applyUserToForm(found);
            try {
              localStorage.setItem(
                "leafsty_user",
                JSON.stringify({ ...savedLocal, ...found })
              );
            } catch {}
          }
        })
        .catch(() => {});
    }

    try {
      const savedTheme = localStorage.getItem("leafsty_theme");
      if (savedTheme) {
        setTheme(savedTheme);
        document.documentElement.setAttribute("data-theme", savedTheme);
      }
      const savedPrefs = JSON.parse(
        localStorage.getItem("leafsty_prefs") || "null"
      );
      if (savedPrefs) setPrefs((p) => ({ ...p, ...savedPrefs }));
    } catch {}

    setPwForm({ currentPassword: "", newPassword: "", confirmPassword: "" });
    setPwStatus({ loading: false, error: null, success: false });
    setSavedBanner(false);
    setSaveError(null);

    return () => {
      cancelled = true;
    };
  }, [isOpen, userId]);

  useEffect(() => {
    if (!testingMic) {
      setMicBars(Array(24).fill(8));
      setMicError(null);
      return;
    }

    let active = true;
    let stream: MediaStream | null = null;
    let audioCtx: AudioContext | null = null;
    let rafId = 0;

    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        if (!active) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        audioCtx = new AudioContext();
        const source = audioCtx.createMediaStreamSource(stream);
        const analyser = audioCtx.createAnalyser();
        analyser.fftSize = 64;
        source.connect(analyser);
        const dataArray = new Uint8Array(analyser.frequencyBinCount);

        const tick = () => {
          if (!active) return;
          analyser.getByteFrequencyData(dataArray);
          const bars = Array.from({ length: 24 }, (_, i) => {
            const val = dataArray[i % dataArray.length] || 0;
            return Math.max(8, Math.min(100, Math.round((val / 255) * 100)));
          });
          setMicBars(bars);
          rafId = requestAnimationFrame(tick);
        };
        tick();
      } catch (err: any) {
        if (active) {
          setMicError(err?.message || "Microphone access denied");
          setTestingMic(false);
        }
      }
    })();

    return () => {
      active = false;
      cancelAnimationFrame(rafId);
      stream?.getTracks().forEach((t) => t.stop());
      audioCtx?.close().catch(() => {});
    };
  }, [testingMic]);

  useEffect(() => {
    if (!testingVideo) {
      setVideoError(null);
      return;
    }

    let active = true;
    let stream: MediaStream | null = null;

    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { width: 640, height: 360 },
          audio: false,
        });
        if (!active) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        if (videoPreviewRef.current) {
          videoPreviewRef.current.srcObject = stream;
          await videoPreviewRef.current.play().catch(() => {});
        }
      } catch (err: any) {
        if (active) {
          setVideoError(err?.message || "Camera access denied");
          setTestingVideo(false);
        }
      }
    })();

    return () => {
      active = false;
      stream?.getTracks().forEach((t) => t.stop());
      if (videoPreviewRef.current) {
        videoPreviewRef.current.srcObject = null;
      }
    };
  }, [testingVideo]);

  const handleAvatarFilePick = (file?: File) => {
    if (!file || !file.type.startsWith("image/")) return;
    if (file.type === "image/gif") {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === "string") {
          setForm((prev) => ({ ...prev, avatarUrl: reader.result as string }));
        }
      };
      reader.readAsDataURL(file);
      return;
    }
    const img = new Image();
    const objectUrl = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      const size = 256;
      const canvas = document.createElement("canvas");
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      const minSide = Math.min(img.width, img.height);
      const sx = (img.width - minSide) / 2;
      const sy = (img.height - minSide) / 2;
      ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
      setForm((prev) => ({
        ...prev,
        avatarUrl: canvas.toDataURL("image/webp", 0.85),
      }));
    };
    img.onerror = () => URL.revokeObjectURL(objectUrl);
    img.src = objectUrl;
  };

  const handleBannerFilePick = (file?: File) => {
    if (!file || !file.type.startsWith("image/")) return;
    if (file.type === "image/gif") {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === "string") {
          setForm((prev) => ({ ...prev, bannerColor: reader.result as string }));
        }
      };
      reader.readAsDataURL(file);
      return;
    }
    const img = new Image();
    const objectUrl = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      const canvas = document.createElement("canvas");
      canvas.width = 640;
      canvas.height = 200;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      ctx.drawImage(img, 0, 0, 640, 200);
      setForm((prev) => ({
        ...prev,
        bannerColor: canvas.toDataURL("image/webp", 0.85),
      }));
    };
    img.onerror = () => URL.revokeObjectURL(objectUrl);
    img.src = objectUrl;
  };

  const handleSave = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (saving) return;
    setSaving(true);
    setSaveError(null);
    try {
      const cleanedSocials: Record<string, string> = {};
      for (const p of LEAFSTY_SOCIAL_PLATFORMS) {
        const val = String(form.socials?.[p.key] || "").trim();
        if (val) cleanedSocials[p.key] = val;
      }

      const payload = {
        name: form.name.trim() || userId,
        displayName: form.name.trim() || userId,
        username: form.username.trim() || userId,
        image: form.avatarUrl.trim(),
        banner: form.bannerColor,
        bannerColor: form.bannerColor,
        status: form.status.trim() || "Encrypted • Online",
        pronouns: form.pronouns.trim(),
        bio: form.bio.trim(),
        socials: cleanedSocials,
      };

      const res = await fetch("/api/profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, updates: payload }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data?.error || "Failed to save profile");
      }

      try {
        const cur = JSON.parse(localStorage.getItem("leafsty_user") || "{}");
        localStorage.setItem(
          "leafsty_user",
          JSON.stringify({ ...cur, ...payload, ...(data?.updates || {}) })
        );
        localStorage.setItem("leafsty_prefs", JSON.stringify(prefs));
      } catch {}

      await onSave?.(payload);
      window.dispatchEvent(new Event("leafsty:channels-updated"));
      setSavedBanner(true);
      setTimeout(() => setSavedBanner(false), 2500);
    } catch (err: any) {
      setSaveError(err?.message || "Could not save profile");
    } finally {
      setSaving(false);
    }
  };
  const handleThemeChange = (nextTheme: string) => {
    setTheme(nextTheme);
    try {
      localStorage.setItem("leafsty_theme", nextTheme);
      document.documentElement.setAttribute("data-theme", nextTheme);
      window.dispatchEvent(
        new CustomEvent("leafsty:theme-changed", { detail: nextTheme })
      );
    } catch {}
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pwForm.newPassword.trim() || pwForm.newPassword.length < 4) {
      setPwStatus({
        loading: false,
        error: "New password must be at least 4 characters.",
        success: false,
      });
      return;
    }
    if (pwForm.newPassword !== pwForm.confirmPassword) {
      setPwStatus({
        loading: false,
        error: "Passwords do not match.",
        success: false,
      });
      return;
    }
    setPwStatus({ loading: true, error: null, success: false });
    try {
      const res = await fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "reset_password",
          username: userId,
          newPassword: pwForm.newPassword,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || "Password update failed");
      setPwStatus({ loading: false, error: null, success: true });
      setPwForm({ currentPassword: "", newPassword: "", confirmPassword: "" });
    } catch (err: any) {
      setPwStatus({
        loading: false,
        error: err?.message || "Password update failed",
        success: false,
      });
    }
  };

  if (!isOpen) return null;

  const navItems: Array<{ id: SettingsTab; label: string; icon: React.ReactNode }> = [
    { id: "account", label: "My Account", icon: <User className="w-4 h-4" /> },
    { id: "profile", label: "User Profile", icon: <Shield className="w-4 h-4" /> },
    { id: "appearance", label: "Appearance", icon: <Palette className="w-4 h-4" /> },
    { id: "voice", label: "Voice & Video", icon: <Mic className="w-4 h-4" /> },
    { id: "privacy", label: "E2EE & Privacy", icon: <Lock className="w-4 h-4" /> },
    { id: "notifications", label: "Notifications", icon: <Bell className="w-4 h-4" /> },
    { id: "keybinds", label: "Keybinds", icon: <Keyboard className="w-4 h-4" /> },
    { id: "developer", label: "Developer & Data", icon: <Terminal className="w-4 h-4" /> },
  ];

  const isBannerImage =
    form.bannerColor.startsWith("http") ||
    form.bannerColor.startsWith("data:") ||
    form.bannerColor.startsWith("/");

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-4xl h-[620px] max-h-[90vh] rounded-3xl bg-[#081914] border border-emerald-500/25 shadow-2xl overflow-hidden flex text-emerald-50"
      >
        <div className="w-56 sm:w-64 bg-[#061410] border-r border-emerald-500/15 p-4 flex flex-col justify-between shrink-0">
          <div>
            <div className="px-3 mb-3 text-[11px] font-extrabold uppercase tracking-wider text-emerald-400/80">
              Leafsty Settings
            </div>
            <nav className="space-y-1">
              {navItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                    activeTab === item.id
                      ? "bg-emerald-500/20 text-white border border-emerald-500/30"
                      : "text-emerald-200/75 hover:bg-emerald-500/10 hover:text-emerald-50"
                  }`}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </button>
              ))}
            </nav>
          </div>

          <button
            type="button"
            onClick={() => {
              try {
                localStorage.removeItem("leafsty_user");
              } catch {}
              if (onLogout) onLogout();
              else window.location.reload();
            }}
            className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-extrabold text-red-400 hover:bg-red-500/15 transition cursor-pointer"
          >
            <span>Log Out</span>
            <LogOut className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 flex flex-col min-w-0">
          <div className="px-7 py-5 border-b border-emerald-500/15 flex items-center justify-between">
            <div>
              <h2 className="text-lg font-extrabold text-white">
                {navItems.find((n) => n.id === activeTab)?.label}
              </h2>
              <p className="text-xs text-emerald-300/70">
                Manage your Leafsty identity, security & workspace preferences
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              title="Close Settings"
              className="w-9 h-9 rounded-full bg-[#0d261e] border border-emerald-500/25 flex items-center justify-center text-emerald-200 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto no-scrollbar p-7 space-y-6">
            {savedBanner && (
              <div className="px-4 py-2.5 rounded-xl bg-emerald-500/20 border border-emerald-400/40 text-xs font-bold text-emerald-200 flex items-center gap-2">
                <Check className="w-4 h-4 text-emerald-400" />
                <span>Saved! Your Leafsty profile and settings are updated.</span>
              </div>
            )}

            {saveError && (
              <div className="px-4 py-2.5 rounded-xl bg-red-500/20 border border-red-400/40 text-xs font-bold text-red-200">
                {saveError}
              </div>
            )}

            {activeTab === "profile" && (
              <form onSubmit={handleSave} className="space-y-5">
                <div className="rounded-2xl overflow-hidden border border-emerald-500/25 bg-[#061410]">
                  <div
                    className="h-24 w-full transition-all"
                    style={
                      isBannerImage
                        ? {
                            backgroundImage: `url(${form.bannerColor})`,
                            backgroundSize: "cover",
                            backgroundPosition: "center",
                          }
                        : { background: form.bannerColor }
                    }
                  />
                  <div className="px-4 pb-3 -mt-8 flex items-end justify-between">
                    <div className="flex items-end gap-3">
                      {form.avatarUrl ? (
                        <img
                          src={form.avatarUrl}
                          alt="Preview"
                          className="w-16 h-16 rounded-2xl border-4 border-[#061410] object-cover bg-emerald-600"
                        />
                      ) : (
                        <div className="w-16 h-16 rounded-2xl border-4 border-[#061410] bg-emerald-600 flex items-center justify-center text-xl font-black text-white">
                          {(form.name || userId || "L").charAt(0).toUpperCase()}
                        </div>
                      )}
                      <div className="pb-0.5">
                        <div className="text-sm font-extrabold text-white">
                          {form.name || userId}
                        </div>
                        <div className="text-xs text-emerald-300/75">
                          @{form.username || userId}
                          {form.pronouns ? ` • ${form.pronouns}` : ""}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[11px] font-extrabold uppercase tracking-wider text-emerald-400/80 mb-1.5">
                      Username (@handle)
                    </label>
                    <div className="relative">
                      <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-extrabold text-emerald-400">
                        @
                      </span>
                      <input
                        type="text"
                        value={form.username}
                        onChange={(e) =>
                          setForm((p) => ({
                            ...p,
                            username: e.target.value
                              .toLowerCase()
                              .replace(/[^a-z0-9_.-]/g, ""),
                          }))
                        }
                        maxLength={24}
                        className="w-full pl-8 pr-3.5 py-2.5 rounded-xl bg-[#0d261e] border border-emerald-500/25 text-sm text-emerald-50 focus:outline-none focus:border-emerald-400"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-extrabold uppercase tracking-wider text-emerald-400/80 mb-1.5">
                      Display Name
                    </label>
                    <input
                      type="text"
                      value={form.name}
                      onChange={(e) =>
                        setForm((p) => ({ ...p, name: e.target.value }))
                      }
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#0d261e] border border-emerald-500/25 text-sm text-emerald-50 focus:outline-none focus:border-emerald-400"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-extrabold uppercase tracking-wider text-emerald-400/80 mb-1.5">
                    Avatar Image URL or Animated GIF Upload
                  </label>
                  <div className="flex items-center gap-2.5">
                    <input
                      ref={avatarFileInputRef}
                      type="file"
                      accept="image/*"
                      onChange={(e) => {
                        handleAvatarFilePick(e.target.files?.[0]);
                        e.target.value = "";
                      }}
                      className="hidden"
                    />
                    <input
                      type="text"
                      value={form.avatarUrl}
                      onChange={(e) =>
                        setForm((p) => ({ ...p, avatarUrl: e.target.value }))
                      }
                      placeholder="https://... or click + to upload PNG/GIF"
                      className="flex-1 px-3.5 py-2.5 rounded-xl bg-[#0d261e] border border-emerald-500/25 text-sm text-emerald-50 placeholder:text-emerald-300/40 focus:outline-none focus:border-emerald-400"
                    />
                    <button
                      type="button"
                      onClick={() => avatarFileInputRef.current?.click()}
                      title="Upload Avatar Image or Animated GIF"
                      className="w-10 h-10 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white flex items-center justify-center shrink-0 transition cursor-pointer shadow-md"
                    >
                      <Plus className="w-5 h-5" />
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-extrabold uppercase tracking-wider text-emerald-400/80 mb-2">
                    Profile Banner Colour, Gradient, or Animated GIF
                  </label>
                  <div className="flex flex-wrap items-center gap-2.5">
                    {BANNER_COLORS.map((swatch) => (
                      <button
                        key={swatch}
                        type="button"
                        onClick={() =>
                          setForm((p) => ({ ...p, bannerColor: swatch }))
                        }
                        style={{ background: swatch }}
                        className={`w-8 h-8 rounded-full transition cursor-pointer ${
                          form.bannerColor === swatch
                            ? "ring-2 ring-white scale-110"
                            : "opacity-80 hover:opacity-100"
                        }`}
                      />
                    ))}
                    <label
                      title="Pick Custom Hex Color"
                      className="w-8 h-8 rounded-full border border-emerald-400/50 bg-[#0d261e] flex items-center justify-center cursor-pointer overflow-hidden"
                    >
                      <input
                        type="color"
                        value={
                          form.bannerColor.startsWith("#")
                            ? form.bannerColor
                            : "#10b981"
                        }
                        onChange={(e) =>
                          setForm((p) => ({ ...p, bannerColor: e.target.value }))
                        }
                        className="w-10 h-10 cursor-pointer border-0 bg-transparent"
                      />
                    </label>
                    <input
                      ref={bannerFileInputRef}
                      type="file"
                      accept="image/*"
                      onChange={(e) => {
                        handleBannerFilePick(e.target.files?.[0]);
                        e.target.value = "";
                      }}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => bannerFileInputRef.current?.click()}
                      className="px-3 py-1.5 rounded-xl bg-[#0d261e] hover:bg-emerald-500/20 border border-emerald-500/30 text-xs font-bold text-emerald-200 inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <ImageIcon className="w-3.5 h-3.5 text-emerald-400" />
                      <span>Upload Banner / GIF</span>
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[11px] font-extrabold uppercase tracking-wider text-emerald-400/80 mb-1.5">
                      Pronouns
                    </label>
                    <input
                      type="text"
                      value={form.pronouns}
                      onChange={(e) =>
                        setForm((p) => ({ ...p, pronouns: e.target.value }))
                      }
                      placeholder="e.g. they/them, she/her, he/him"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#0d261e] border border-emerald-500/25 text-sm text-emerald-50 placeholder:text-emerald-300/40 focus:outline-none focus:border-emerald-400"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-extrabold uppercase tracking-wider text-emerald-400/80 mb-1.5">
                      Custom Status
                    </label>
                    <input
                      type="text"
                      value={form.status}
                      onChange={(e) =>
                        setForm((p) => ({ ...p, status: e.target.value }))
                      }
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#0d261e] border border-emerald-500/25 text-sm text-emerald-50 focus:outline-none focus:border-emerald-400"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-extrabold uppercase tracking-wider text-emerald-400/80 mb-1.5">
                    About Me
                  </label>
                  <textarea
                    rows={3}
                    value={form.bio}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, bio: e.target.value }))
                    }
                    placeholder="Share a short bio on your profile card..."
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#0d261e] border border-emerald-500/25 text-sm text-emerald-50 placeholder:text-emerald-300/40 focus:outline-none focus:border-emerald-400 resize-none"
                  />
                </div>

                <div className="p-4 rounded-2xl bg-[#0d261e] border border-emerald-500/20 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-400/85">
                      Connected Socials (Shown on Your Profile Card)
                    </div>
                    <span className="text-[10px] font-bold text-emerald-300/60">
                      {
                        Object.values(form.socials || {}).filter((v) =>
                          String(v || "").trim()
                        ).length
                      }{" "}
                      linked
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {LEAFSTY_SOCIAL_PLATFORMS.map((platform) => (
                      <div
                        key={platform.key}
                        className="flex items-center gap-2 px-3 py-2 rounded-xl bg-[#061410] border border-emerald-500/25 focus-within:border-emerald-400"
                      >
                        <span
                          title={platform.label}
                          className="text-emerald-300 shrink-0"
                        >
                          <SocialBrandIcon
                            platform={platform.key}
                            className="w-4 h-4"
                          />
                        </span>
                        <span className="text-[11px] font-bold text-emerald-300/75 shrink-0 w-16 truncate">
                          {platform.label}
                        </span>
                        <input
                          type="text"
                          value={form.socials?.[platform.key] || ""}
                          onChange={(e) =>
                            setForm((p) => ({
                              ...p,
                              socials: {
                                ...(p.socials || {}),
                                [platform.key]: e.target.value,
                              },
                            }))
                          }
                          placeholder={platform.placeholder}
                          className="flex-1 min-w-0 bg-transparent text-xs text-emerald-50 placeholder:text-emerald-300/35 focus:outline-none"
                        />
                      </div>
                    ))}
                  </div>
                </div>

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={saving}
                    className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-extrabold transition cursor-pointer shadow-lg"
                  >
                    {saving ? "Saving..." : "Save Profile"}
                  </button>
                </div>
              </form>
            )}

            {activeTab === "appearance" && (
              <div className="space-y-5">
                <div>
                  <label className="block text-[11px] font-extrabold uppercase tracking-wider text-emerald-400/80 mb-2">
                    Workspace Themes ({LEAFSTY_THEMES.length} Available)
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {LEAFSTY_THEMES.map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => handleThemeChange(t.id)}
                        className={`p-3.5 rounded-2xl border text-left transition cursor-pointer flex items-center gap-3 ${
                          theme === t.id
                            ? "bg-emerald-500/20 border-emerald-400 text-white shadow-md"
                            : "bg-[#0d261e] border-emerald-500/20 text-emerald-200/80 hover:border-emerald-400/40"
                        }`}
                      >
                        <div
                          className={`w-10 h-10 rounded-xl bg-gradient-to-br ${t.swatch} border border-white/15 shrink-0`}
                        />
                        <div className="min-w-0">
                          <div className="text-sm font-extrabold truncate">
                            {t.name}
                          </div>
                          <div className="text-xs opacity-75 truncate">
                            {t.desc}
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-[#0d261e] border border-emerald-500/20 space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <div className="text-sm font-extrabold text-white">
                        Sleep Mode Curfew (10:00 PM – 4:00 AM)
                      </div>
                      <div className="text-xs text-emerald-300/70">
                        Local UTC zone:{" "}
                        <span className="font-mono text-emerald-200">
                          {getLocalUtcLabel()}
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        updateSleepCurfew({ enabled: !sleepCurfew.enabled })
                      }
                      className={`px-3.5 py-1.5 rounded-full text-xs font-extrabold transition cursor-pointer shrink-0 ${
                        sleepCurfew.enabled
                          ? "bg-emerald-600 text-white"
                          : "bg-[#061410] border border-emerald-500/25 text-emerald-300/75"
                      }`}
                    >
                      {sleepCurfew.enabled ? "Enabled" : "Off"}
                    </button>
                  </div>
                </div>
              </div>
            )}
            {activeTab === "voice" && (
              <div className="space-y-5">
                <div className="p-4 rounded-2xl bg-[#0d261e] border border-emerald-500/20 space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="text-sm font-extrabold text-white">
                        Microphone & Live Sound Waves
                      </div>
                      <div className="text-xs text-emerald-300/70">
                        Speak to verify your input sensitivity in real time
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setTestingMic((v) => !v)}
                      className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold inline-flex items-center gap-2 cursor-pointer"
                    >
                      <Volume2 className="w-4 h-4" />
                      <span>{testingMic ? "Stop Mic Test" : "Test Audio"}</span>
                    </button>
                  </div>

                  <div className="h-16 px-4 rounded-xl bg-[#061410] border border-emerald-500/20 flex items-center justify-center gap-1.5">
                    {micBars.map((height, idx) => (
                      <div
                        key={idx}
                        style={{ height: `${height}%` }}
                        className={`flex-1 rounded-full transition-all duration-75 ${
                          testingMic ? "bg-emerald-400" : "bg-emerald-900/50"
                        }`}
                      />
                    ))}
                  </div>
                  {micError && (
                    <div className="text-xs text-red-400">{micError}</div>
                  )}
                </div>

                <div className="p-4 rounded-2xl bg-[#0d261e] border border-emerald-500/20 space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="text-sm font-extrabold text-white">
                        Camera Video Test
                      </div>
                      <div className="text-xs text-emerald-300/70">
                        Preview your webcam before joining a call
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setTestingVideo((v) => !v)}
                      className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold inline-flex items-center gap-2 cursor-pointer"
                    >
                      <Video className="w-4 h-4" />
                      <span>
                        {testingVideo ? "Stop Camera" : "Test Video"}
                      </span>
                    </button>
                  </div>

                  <div className="relative aspect-video w-full rounded-xl bg-[#061410] border border-emerald-500/20 overflow-hidden flex items-center justify-center">
                    <video
                      ref={videoPreviewRef}
                      muted
                      playsInline
                      className={`w-full h-full object-cover scale-x-[-1] ${
                        testingVideo ? "block" : "hidden"
                      }`}
                    />
                    {!testingVideo && (
                      <div className="flex flex-col items-center gap-1.5 text-xs text-emerald-300/60">
                        <Video className="w-6 h-6 text-emerald-400/50" />
                        <span>Click &ldquo;Test Video&rdquo; to preview camera</span>
                      </div>
                    )}
                  </div>
                  {videoError && (
                    <div className="text-xs text-red-400">{videoError}</div>
                  )}
                </div>
              </div>
            )}

            {activeTab === "notifications" && (
              <div className="space-y-3">
                {[
                  {
                    key: "dndMuteAll",
                    title: "Mute All Sounds & Popups in Do Not Disturb",
                    desc: "Silence incoming DM chimes and desktop banners when your status is Do Not Disturb",
                  },
                  {
                    key: "soundEffects",
                    title: "Notification Sound Effects",
                    desc: "Play Leafsty chime when receiving new DMs or mentions",
                  },
                  {
                    key: "desktopNotifications",
                    title: "Desktop Push Notifications",
                    desc: "Show browser notifications with sender display name & avatar when tabbed out",
                  },
                  {
                    key: "showMessagePreview",
                    title: "Show Message Content in Notifications",
                    desc: "Include message text preview inside notifications instead of only sender name",
                  },
                  {
                    key: "dmNotifications",
                    title: "Direct Message Alerts",
                    desc: "Notify for all incoming private direct messages",
                  },
                  {
                    key: "serverNotifications",
                    title: "Server Channel Alerts",
                    desc: "Notify for new messages in your joined servers",
                  },
                ].map((item) => {
                  const enabled = Boolean((prefs as any)[item.key]);
                  return (
                    <div
                      key={item.key}
                      className="p-4 rounded-2xl bg-[#0d261e] border border-emerald-500/20 flex items-center justify-between gap-4"
                    >
                      <div>
                        <div className="text-sm font-extrabold text-white">
                          {item.title}
                        </div>
                        <div className="text-xs text-emerald-300/70">
                          {item.desc}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          const next = { ...prefs, [item.key]: !enabled };
                          setPrefs(next);
                          try {
                            localStorage.setItem(
                              "leafsty_prefs",
                              JSON.stringify(next)
                            );
                          } catch {}
                        }}
                        className={`px-3.5 py-1.5 rounded-full text-xs font-extrabold transition cursor-pointer shrink-0 ${
                          enabled
                            ? "bg-emerald-600 text-white"
                            : "bg-[#061410] border border-emerald-500/25 text-emerald-300/75"
                        }`}
                      >
                        {enabled ? "On" : "Off"}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
            {activeTab === "account" && (
              <div className="space-y-5">
                <div className="p-4 rounded-2xl bg-[#0d261e] border border-emerald-500/20 flex items-center justify-between">
                  <div>
                    <div className="text-xs text-emerald-300/70">Username</div>
                    <div className="text-sm font-extrabold text-white">
                      @{form.username || userId}
                    </div>
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-emerald-500/20 text-emerald-300 text-[11px] font-bold">
                    E2EE Active
                  </span>
                </div>

                <form onSubmit={handleResetPassword} className="space-y-3">
                  <div className="text-xs font-extrabold uppercase tracking-wider text-emerald-400/80">
                    Change Password
                  </div>
                  <input
                    type="password"
                    value={pwForm.newPassword}
                    onChange={(e) =>
                      setPwForm((p) => ({ ...p, newPassword: e.target.value }))
                    }
                    placeholder="New password"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#0d261e] border border-emerald-500/25 text-sm text-emerald-50"
                  />
                  <input
                    type="password"
                    value={pwForm.confirmPassword}
                    onChange={(e) =>
                      setPwForm((p) => ({
                        ...p,
                        confirmPassword: e.target.value,
                      }))
                    }
                    placeholder="Confirm new password"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#0d261e] border border-emerald-500/25 text-sm text-emerald-50"
                  />
                  {pwStatus.error && (
                    <div className="text-xs text-red-400">{pwStatus.error}</div>
                  )}
                  {pwStatus.success && (
                    <div className="text-xs text-emerald-400">
                      Password updated!
                    </div>
                  )}
                  <button
                    type="submit"
                    disabled={pwStatus.loading}
                    className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold cursor-pointer"
                  >
                    {pwStatus.loading ? "Updating..." : "Update Password"}
                  </button>
                </form>
                                <div className="p-4 rounded-2xl bg-[#0d261e] border border-emerald-500/20 flex items-center justify-between gap-3">
                  <div>
                    <div className="text-xs text-emerald-300/70">
                      Google Account Link
                    </div>
                    <div className="text-sm font-extrabold text-white">
                      {sourceUser?.googleEmail ||
                      sourceUser?.custom?.googleEmail ||
                      form.socials?.google
                        ? `Linked: ${
                            sourceUser?.googleEmail ||
                            sourceUser?.custom?.googleEmail ||
                            form.socials?.google
                          }`
                        : "Not linked yet"}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const clientId = (
                        process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || ""
                      ).trim();
                      if (!clientId) {
                        setSaveError("Google Client ID is not configured.");
                        return;
                      }
                      const redirectUri = `${window.location.origin}/google-callback`;
                       const cleanClientId = (process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || "")
      .replace(/^["']|["']$/g, "")
      .trim();
    if (!cleanClientId) {
      setAuthError("Google Client ID is not configured.");
      return;
    }

    const redirectUri = `${window.location.origin}/google-callback`;
    const oauthUrl = new URL("https://accounts.google.com");
    oauthUrl.searchParams.set("client_id", cleanClientId);
    oauthUrl.searchParams.set("redirect_uri", redirectUri);
    oauthUrl.searchParams.set("response_type", "code");
    oauthUrl.searchParams.set("scope", "openid email profile");
    oauthUrl.searchParams.set("prompt", "select_account");

    const popup = window.open(oauthUrl.toString(), "_blank");

                      const onMsg = async (event: MessageEvent) => {
                        if (event.origin !== window.location.origin) return;
                        if (event.data?.type !== "leafsty-google-oauth") return;
                        window.removeEventListener("message", onMsg);
                        if (!event.data?.code) return;

                        const res = await fetch("/api/google-auth", {
                          method: "POST",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({
                            code: event.data.code,
                            redirectUri,
                            linkToUserId: userId,
                          }),
                        });
                        const data = await res.json().catch(() => ({}));
                        if (res.ok && data?.user) {
                          try {
                            const cur = JSON.parse(
                              localStorage.getItem("leafsty_user") || "{}"
                            );
                            localStorage.setItem(
                              "leafsty_user",
                              JSON.stringify({ ...cur, ...data.user })
                            );
                          } catch {}
                          setSavedBanner(true);
                          setTimeout(() => setSavedBanner(false), 3000);
                        } else {
                          setSaveError(
                            data?.error || "Could not link Google account."
                          );
                        }
                      };
                      window.addEventListener("message", onMsg);
                    }}
                    className="px-3.5 py-2 rounded-xl bg-white hover:bg-gray-100 text-gray-900 text-xs font-extrabold cursor-pointer shrink-0"
                  >
                    Connect Google
                  </button>
                </div>
              </div>

            )}

            {(activeTab === "privacy" ||
              activeTab === "keybinds" ||
              activeTab === "developer") && (
              <div className="space-y-3 text-xs text-emerald-200/80">
                <div className="p-4 rounded-2xl bg-[#0d261e] border border-emerald-500/20 space-y-2">
                  <div className="font-extrabold text-sm text-white">
                    Leafsty Client Info
                  </div>
                  <div>User ID: {userId}</div>
                  <div>Encryption: AES-GCM Room Key Derivation</div>
                  <div>Shortcuts: Enter to send • /poll for live polls</div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
