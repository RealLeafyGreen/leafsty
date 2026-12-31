"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Chat, useCreateChatClient } from "stream-chat-react";
import MyChat from "../components/MyChat";
import { StreamChat } from "stream-chat";
import LandingPage from "../components/landingPage";
import { DiscordContextProvider } from "../types/DiscordContext";
import { Lock, Eye, EyeOff, ArrowRight, RotateCcw, ShieldCheck, Mail } from "lucide-react";
import LeafstyLoader from "../components/LeafstyLoader"
import LeafstyContextMenu from "../components/LeafstyContextMenu";
import LeafstySoundManager from "../components/LeafstySoundManager";
import BannedOverlay, { BanDetails } from "../components/BannedOverlay";
import UnreadFaviconUpdater from "../components/UnreadFaviconUpdater";

interface SavedUser {
  id: string;
  name: string;
  displayName?: string;
  image?: string;
}

function LeafstyEyesLoader({
  label = "Connecting to Leafsty...",
  error,
  onRetry,
  onLogout,
}: {
  label?: string;
  error?: string | null;
  onRetry?: () => void;
  onLogout?: () => void;
}) {
  const [stalled, setStalled] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setStalled(true), 5000);
    return () => clearTimeout(t);
  }, []);

  return (
    <div className="h-screen w-screen flex flex-col items-center justify-center bg-[#071410] text-emerald-50 select-none px-4">
      <div className="relative w-24 h-24 rounded-3xl bg-[#0b211a] border border-emerald-400/35 shadow-2xl shadow-emerald-950/90 flex items-center justify-center gap-3 mb-6">
        <span className="absolute -inset-1 rounded-3xl border border-emerald-400/20 animate-ping pointer-events-none" />
        <div className="w-6 h-8 rounded-full bg-emerald-100 flex items-center justify-center overflow-hidden shadow-inner">
          <div className="w-3 h-4 rounded-full bg-[#04120e] animate-bounce" />
        </div>
        <div className="w-6 h-8 rounded-full bg-emerald-100 flex items-center justify-center overflow-hidden shadow-inner">
          <div className="w-3 h-4 rounded-full bg-[#04120e] animate-bounce [animation-delay:150ms]" />
        </div>
      </div>

      <h1 className="text-base sm:text-lg font-extrabold tracking-tight text-emerald-50 text-center">
        {label}
      </h1>

      <div className="mt-2 flex items-center gap-1.5 text-xs font-medium text-emerald-400/85">
        <Lock className="w-3.5 h-3.5" />
        <span>End-to-End Encrypted Workspace</span>
      </div>

      {error && (
        <div className="mt-4 max-w-sm px-3.5 py-2 rounded-xl bg-red-500/15 border border-red-500/30 text-xs text-red-200 text-center">
          {error}
        </div>
      )}

      {(stalled || error) && (
        <div className="mt-5 flex items-center gap-3">
          <button
            type="button"
            onClick={() => (onRetry ? onRetry() : window.location.reload())}
            className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center gap-1.5 transition cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Retry</span>
          </button>
          {onLogout && (
            <button
              type="button"
              onClick={onLogout}
              className="px-4 py-2 rounded-xl bg-[#0d261e] hover:bg-red-500/20 border border-emerald-500/25 text-emerald-200 hover:text-red-200 font-bold text-xs transition cursor-pointer"
            >
              Sign Out
            </button>
          )}
        </div>
      )}
    </div>
  );
}
function ConnectedWorkspace({
  currentUser,
  onLogout,
}: {
  currentUser: SavedUser;
  onLogout: () => void;
}) {
  const apiKey = process.env.NEXT_PUBLIC_STREAM_API_KEY || "";
  const [client, setClient] = useState<StreamChat | null>(null);
  const [connectError, setConnectError] = useState<string | null>(null);
  const [banDetails, setBanDetails] = useState<BanDetails | null>(null);

  const normalizedUserId = currentUser.id.trim().toLowerCase();

  const [resolvedDisplayName, setResolvedDisplayName] = useState<string>(
    (currentUser.displayName && currentUser.displayName !== normalizedUserId
      ? currentUser.displayName
      : "") ||
      (currentUser.name && currentUser.name !== normalizedUserId
        ? currentUser.name
        : "") ||
      currentUser.name ||
      normalizedUserId
  );

  useEffect(() => {
    let active = true;
    fetch("/api/users")
      .then((r) => (r.ok ? r.json() : { users: [] }))
      .then((data) => {
        if (!active) return;
        const found = (data?.users || []).find(
          (u: any) =>
            String(u?.id || "").trim().toLowerCase() === normalizedUserId
        );
        const bestName =
          (found?.displayName && found.displayName !== normalizedUserId
            ? found.displayName
            : "") ||
          (found?.name && found.name !== normalizedUserId ? found.name : "");
        if (bestName) {
          setResolvedDisplayName(bestName);
          try {
            const cur = JSON.parse(
              localStorage.getItem("leafsty_user") || "{}"
            );
            localStorage.setItem(
              "leafsty_user",
              JSON.stringify({
                ...cur,
                ...found,
                name: bestName,
                displayName: bestName,
              })
            );
          } catch {}
        }
      })
           .catch(() => {});

    return () => {
      active = false;
    };
  }, [normalizedUserId]);

  const userData = useMemo(() => {
    const safeImg =
      typeof currentUser.image === "string" && currentUser.image.length <= 1500
        ? currentUser.image
        : undefined;
    return {
      id: normalizedUserId,
      name: resolvedDisplayName || currentUser.name || normalizedUserId,
      ...(safeImg ? { image: safeImg } : {}),
    };
  }, [normalizedUserId, resolvedDisplayName, currentUser.name, currentUser.image]);

  const fetchUserToken = useCallback(async (): Promise<string> => {
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      return "offline-token";
    }
    const uid = encodeURIComponent(normalizedUserId);
    const postRes = await fetch("/api/token", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        userId: normalizedUserId,
        name: resolvedDisplayName || currentUser.name || normalizedUserId,
      }),
    });

    const postData = await postRes.json().catch(() => ({}));

    if (
      postData?.banned ||
      String(postData?.error || "").toLowerCase().includes("ban")
    ) {
      setBanDetails({
        reason: postData?.reason || "Violation of Leafsty community rules",
        expiresAt: postData?.expiresAt || null,
      });
      throw new Error("BANNED");
    }

    if (postRes.ok && postData?.token) {
      return String(postData.token);
    }

    const getRes = await fetch(`/api/token?userId=${uid}`);
    const getData = await getRes.json().catch(() => ({}));
    if (getData?.banned) {
      setBanDetails({
        reason: getData?.reason || "Violation of Leafsty community rules",
        expiresAt: getData?.expiresAt || null,
      });
      throw new Error("BANNED");
    }

    if (!getRes.ok || !getData?.token) {
      const rawMsg =
        getData?.error ||
        postData?.error ||
        `Connection error (${postRes.status}/${getRes.status})`;
      const cleanMsg = String(rawMsg)
        .replace(/stream error(\s*code\s*\d+:)?/gi, "")
        .trim();
      setConnectError(cleanMsg || "Could not connect to Leafsty.");
      throw new Error(cleanMsg || "Could not connect to Leafsty.");
    }
    return String(getData.token);
  }, [normalizedUserId, resolvedDisplayName, currentUser.name]);
  useEffect(() => {
    if (!apiKey) return;
    let cancelled = false;
    let chatClient: StreamChat | null = null;

    const connect = async () => {
      try {
        const jwtToken = await fetchUserToken();
        if (cancelled || !jwtToken || jwtToken === "offline-token") return;

        chatClient = StreamChat.getInstance(apiKey);
        if (chatClient.userID && chatClient.userID !== normalizedUserId) {
          await chatClient.disconnectUser().catch(() => {});
        }
        if (!chatClient.userID) {
          await chatClient.connectUser(userData, jwtToken);
        }

        try {
          const uRes = await fetch("/api/users");
          const uData = await uRes.json().catch(() => ({}));
          const fullMe = (uData?.users || []).find(
            (u: any) => String(u?.id || "").toLowerCase() === normalizedUserId
          );
          if (fullMe && chatClient.user) {
            Object.assign(chatClient.user, fullMe);
            const nextDisplay =
              fullMe.displayName || fullMe.name || normalizedUserId;
            if (!cancelled) setResolvedDisplayName(nextDisplay);
            const existingLocal = JSON.parse(
              localStorage.getItem("leafsty_user") || "{}"
            );
            localStorage.setItem(
              "leafsty_user",
              JSON.stringify({ ...existingLocal, ...fullMe })
            );
          }
        } catch {}

        if (!cancelled) {
          setConnectError(null);
          setClient(chatClient);
        } else {
          await chatClient.disconnectUser().catch(() => {});
        }
      } catch (err: any) {
        if (!cancelled && err?.message !== "BANNED") {
          setConnectError(err?.message || "Could not connect to Leafsty.");
        }
      }
    };

    connect();

    return () => {
      cancelled = true;
      setClient(null);
    };
  }, [apiKey, normalizedUserId]);

  const [isOffline, setIsOffline] = useState(
    typeof navigator !== "undefined" ? !navigator.onLine : false
  );

  useEffect(() => {
    const onOff = () => setIsOffline(true);
    const onOn = () => setIsOffline(false);
    window.addEventListener("offline", onOff);
    window.addEventListener("online", onOn);
    return () => {
      window.removeEventListener("offline", onOff);
      window.removeEventListener("online", onOn);
    };
  }, []);

  const offlineClient = useMemo(() => {
    const stubChannel = (type: string, id: string) => ({
      type,
      id,
      cid: `${type}:${id}`,
      data: { name: id },
      state: {
        messages: [],
        members: {},
        read: {},
        typing: {},
        watchers: {},
        threadMessages: {},
        addMessageSorted: () => {},
        filterErrorMessages: () => {},
      },
      watch: async () => ({}),
      query: async () => ({ messages: [] }),
      on: () => ({ unsubscribe: () => {} }),
      off: () => {},
      markRead: async () => {},
      keystroke: async () => {},
      stopTyping: async () => {},
      countUnread: () => 0,
      getClient: () => stub,
    });
    const stub: any = {
      userID: currentUser.id,
      user: userData,
      tokenManager: {
        token: "offline-token",
        getToken: () => "offline-token",
        tokenReady: () => Promise.resolve(true),
      },
      wsConnection: { isConnecting: false, isHealthy: false },
      on: () => ({ unsubscribe: () => {} }),
      off: () => {},
      queryChannels: async () => [],
      queryUsers: async () => ({ users: [] }),
      channel: stubChannel,
      activeChannels: {},
      getUserAgent: () => "leafsty-offline",
    };
    return stub;
  }, [currentUser.id, userData]);

  const activeClient =
    client && client.userID ? client : isOffline ? offlineClient : null;

  if (banDetails) {
    return <BannedOverlay ban={banDetails} onLogout={onLogout} />;
  }

  if (!apiKey && !isOffline) {
    return (
      <LeafstyEyesLoader
        label="Missing API Configuration"
        error="NEXT_PUBLIC_STREAM_API_KEY is not set in environment variables."
        onLogout={onLogout}
      />
    );
  }

  if (!activeClient) {
    return (
      <LeafstyEyesLoader
        label={`Waking up Leafsty for ${resolvedDisplayName}...`}
        error={connectError}
        onLogout={onLogout}
      />
    );
  }

  return (
    <Chat client={activeClient} theme="str-chat__theme-dark">
      <UnreadFaviconUpdater />
      <LeafstySoundManager />
      <DiscordContextProvider>
        <MyChat />
      </DiscordContextProvider>
    </Chat>
  );
}
export default function HomePage() {
  const [currentUser, setCurrentUser] = useState<SavedUser | null>(null);
  const [hydrated, setHydrated] = useState(false);
  const [showAuth, setShowAuth] = useState(false);

  const [mode, setMode] = useState<"login" | "register" | "reset">("login");
  const [authFields, setAuthFields] = useState({
    username: "",
    password: "",
    newPassword: "",
  });
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const [googleReady, setGoogleReady] = useState(false);
  const [pending2fa, setPending2fa] = useState<{
    userObj: SavedUser;
    method: "totp" | "email";
    maskedEmail?: string;
  } | null>(null);
  const [twoFactorCode, setTwoFactorCode] = useState("");

  useEffect(() => {
    try {
      const raw = localStorage.getItem("leafsty_user");
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed?.id) {
          setCurrentUser({
            id: String(parsed.id),
            name: String(parsed.displayName || parsed.name || parsed.id),
            displayName: String(parsed.displayName || parsed.name || parsed.id),
            image: parsed.image,
          });
        }
      }
    } catch {}
    setHydrated(true);
  }, []);

    useEffect(() => {
    if (!showAuth || currentUser) return;
    const scriptId = "google-gsi-script";
    if (!document.getElementById(scriptId)) {
      const script = document.createElement("script");
      script.id = scriptId;
      script.src = "https://google.com";
      script.async = true;
      script.defer = true;
      document.head.appendChild(script);
    }
    const timer = setInterval(() => {
      if ((window as any).google?.accounts?.oauth2) {
        setGoogleReady(true);
        clearInterval(timer);
      }
    }, 250);
    return () => clearInterval(timer);
  }, [showAuth, currentUser]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const inviteCode =
      params.get("invite") ||
      localStorage.getItem("leafsty_pending_invite") ||
      "";
    if (!inviteCode) return;

    let userId = "";
    try {
      const saved = JSON.parse(localStorage.getItem("leafsty_user") || "null");
      userId = String(saved?.id || saved?.userId || "")
        .trim()
        .toLowerCase();
    } catch {}

    if (!userId) {
      localStorage.setItem("leafsty_pending_invite", inviteCode);
      return;
    }

    localStorage.removeItem("leafsty_pending_invite");
    const serverName = decodeURIComponent(inviteCode)
      .replace(/^srv-/i, "")
      .replace(/-[a-z0-9]{4,6}$/i, "")
      .replace(/[-_]+/g, " ")
      .trim()
      .replace(/\b\w/g, (c) => c.toUpperCase());

    fetch("/api/server/join", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ serverName, userId }),
    })
      .then((r) => r.json())
      .then((data) => {
        if (!data?.joined) return;
        const slug = serverName.toLowerCase().replace(/[^a-z0-9_-]+/g, "-");
        const existing = JSON.parse(
          localStorage.getItem("leafsty_servers") || "[]"
        );
        const list = Array.isArray(existing) ? existing : [];
        if (
          !list.some(
            (s: any) =>
              String(s?.id || "").toLowerCase() === slug ||
              String(s?.name || "").toLowerCase() === serverName.toLowerCase()
          )
        ) {
          list.push({
            id: slug,
            name: serverName,
            ownerId: "",
            members: [userId],
            channels: [
              {
                id: data?.channelId || `srv-${slug}-general`,
                name: "general",
                kind: "text",
              },
            ],
          });
          localStorage.setItem("leafsty_servers", JSON.stringify(list));
        }
        localStorage.setItem("leafsty_active_server_id", slug);
        window.history.replaceState({}, "", "/");
        window.dispatchEvent(new Event("leafsty:server-updated"));
        window.dispatchEvent(new Event("leafsty:channels-updated"));
      })
      .catch(() => {});
  }, []);

  const handleGoogleLogin = () => {
    const clientId = (process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || "").trim();
    if (!clientId) {
      setAuthError("Google Client ID is not configured in Vercel.");
      return;
    }

        const redirectUri = `${window.location.origin}/google-callback`;
    const authUrlObj = new URL("/o/oauth2/v2/auth", "https://google.com");
    authUrlObj.searchParams.set("client_id", clientId);
    authUrlObj.searchParams.set("redirect_uri", redirectUri);
    authUrlObj.searchParams.set("response_type", "code");
    authUrlObj.searchParams.set("scope", "openid email profile");
    authUrlObj.searchParams.set("prompt", "select_account");
    const authUrl = authUrlObj.toString();

    const width = 500;
    const height = 620;
    const left = window.screenX + (window.outerWidth - width) / 2;
    const top = window.screenY + (window.outerHeight - height) / 2;

    const popup = window.open(
      authUrl,
      "leafsty-google-login",
      `width=${width},height=${height},left=${left},top=${top}`
    );

    if (!popup) {
      setAuthError("Popup was blocked — allow popups for this site and try again.");
      return;
    }

    const onMessage = async (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      if (event.data?.type !== "leafsty-google-oauth") return;

      window.removeEventListener("message", onMessage);

      if (event.data?.error || !event.data?.code) {
        setAuthError(event.data?.error || "Google sign-in was cancelled.");
        return;
      }

      try {
        setSubmitting(true);
        setAuthError(null);
        const res = await fetch("/api/google-auth", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            code: event.data.code,
            redirectUri,
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data?.error || "Google sign-in failed");

        const userObj: SavedUser = {
          id: String(data.user.id),
          name: String(data.user.displayName || data.user.name || data.user.id),
          displayName: String(data.user.displayName || data.user.name || data.user.id),
          image: data.user.image,
        };
        localStorage.setItem("leafsty_user", JSON.stringify(userObj));
        setCurrentUser(userObj);
      } catch (err: any) {
        setAuthError(err?.message || "Google sign-in failed");
      } finally {
        setSubmitting(false);
      }
    };

    window.addEventListener("message", onMessage);
  };

  const finalizeOrChallenge2fa = async (userObj: SavedUser, _rawProfile?: any) => {
    try {
      const statusRes = await fetch("/api/2fa", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "check-status",
          userId: userObj.id,
        }),
      });
      const statusData = await statusRes.json().catch(() => ({}));

      if (!statusData?.twoFactorEnabled) {
        localStorage.setItem("leafsty_user", JSON.stringify(userObj));
        setCurrentUser(userObj);
        return;
      }

      const method: "totp" | "email" =
        statusData.twoFactorMethod === "email" ? "email" : "totp";
      let maskedEmail: string | undefined = undefined;

      if (method === "email") {
        const mailRes = await fetch("/api/2fa", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "send-email-code",
            userId: userObj.id,
          }),
        });
        const mailData = await mailRes.json().catch(() => ({}));
        maskedEmail = mailData?.maskedEmail;
        setAuthNotice(
          maskedEmail
            ? `We sent a 6-digit code to ${maskedEmail}.`
            : "We sent a 6-digit verification code to your email."
        );
      }

      setTwoFactorCode("");
      setPending2fa({ userObj, method, maskedEmail });
    } catch {
      localStorage.setItem("leafsty_user", JSON.stringify(userObj));
      setCurrentUser(userObj);
    }
  };

  const handleVerify2faSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pending2fa || !twoFactorCode.trim()) return;
    try {
      setSubmitting(true);
      setAuthError(null);
      const res = await fetch("/api/2fa", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "verify",
          userId: pending2fa.userObj.id,
          code: twoFactorCode.trim(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data?.error || "Invalid verification code");
      }

      localStorage.setItem("leafsty_user", JSON.stringify(pending2fa.userObj));
      setCurrentUser(pending2fa.userObj);
      setPending2fa(null);
      setTwoFactorCode("");
    } catch (err: any) {
      setAuthError(err?.message || "Invalid verification code");
    } finally {
      setSubmitting(false);
    }
  };

  const handleLogout = useCallback(() => {
    try {
      localStorage.removeItem("leafsty_user");
    } catch {}
    setCurrentUser(null);
    setShowAuth(false);
    setAuthFields({ username: "", password: "", newPassword: "" });
    setAuthError(null);
    setAuthNotice(null);
  }, []);

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanId = authFields.username
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_-]/g, "");

    if (!cleanId) {
      setAuthError("Enter a valid username (letters, numbers, _ or -).");
      return;
    }

    if (mode === "reset") {
      if (!authFields.newPassword.trim() || authFields.newPassword.length < 4) {
        setAuthError("Enter a new password (at least 4 characters).");
        return;
      }
      try {
        setSubmitting(true);
        setAuthError(null);
        setAuthNotice(null);

        const res = await fetch("/api/auth", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "reset_password",
            username: cleanId,
            userId: cleanId,
            currentPassword: authFields.password.trim(),
            newPassword: authFields.newPassword.trim(),
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(data?.error || "Could not reset password.");
        }
        setAuthNotice("Password updated! You can now sign in with your new password.");
        setAuthFields((p) => ({ ...p, password: "", newPassword: "" }));
        setMode("login");
      } catch (err: any) {
        setAuthError(err?.message || "Password reset failed.");
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (!authFields.password.trim()) {
      setAuthError("Enter your password.");
      return;
    }

    try {
      setSubmitting(true);
      setAuthError(null);
      setAuthNotice(null);

      const res = await fetch("/api/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode,
          action: mode,
          username: cleanId,
          ...(mode === "register"
            ? { name: authFields.username.trim() || cleanId }
            : {}),
          password: authFields.password.trim(),
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data?.error || "Authentication failed");
      }

      let fullProfile: any = {};
      try {
        const uRes = await fetch("/api/users");
        const uData = await uRes.json().catch(() => ({}));
        fullProfile =
          (uData?.users || []).find(
            (u: any) => String(u?.id || "").trim().toLowerCase() === cleanId
          ) || {};
      } catch {}

      const resolvedName = String(
        fullProfile?.displayName ||
          fullProfile?.name ||
          data?.user?.displayName ||
          data?.user?.name ||
          cleanId
      );

      const userObj: SavedUser = {
        ...fullProfile,
        id: String(data?.user?.id || cleanId),
        name: resolvedName,
        displayName: resolvedName,
        image: fullProfile?.image || data?.user?.image,
      };

      await finalizeOrChallenge2fa(userObj, data.user);
    } catch (err: any) {
      const cleanErr = String(err?.message || "Could not sign in")
        .replace(/stream error(\s*code\s*\d+:)?/gi, "")
        .trim();
      setAuthError(cleanErr || "Could not sign in");
    } finally {
      setSubmitting(false);
    }
  };
  if (!hydrated) {
    return <LeafstyLoader label="Loading Leafsty..." />;
  }

  if (currentUser) {
    return (
      <ConnectedWorkspace currentUser={currentUser} onLogout={handleLogout} />
    );
  }

  if (!showAuth) {
    const LandingAny = LandingPage as any;
    return (
      <LandingAny
        onGetStarted={() => setShowAuth(true)}
        onSignIn={() => setShowAuth(true)}
        onEnter={() => setShowAuth(true)}
        onStart={() => setShowAuth(true)}
        onLogin={() => setShowAuth(true)}
      />
    );
  }

  if (pending2fa) {
    return (
      <div className="min-h-screen w-screen flex items-center justify-center bg-[#071410] text-emerald-50 p-4">
        <div className="w-full max-w-md rounded-3xl bg-[#081914] border border-emerald-500/25 p-7 shadow-2xl space-y-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-emerald-500/15 border border-emerald-400/30 text-emerald-300 flex items-center justify-center">
                {pending2fa.method === "email" ? (
                  <Mail className="w-5 h-5" />
                ) : (
                  <ShieldCheck className="w-5 h-5" />
                )}
              </div>
              <div>
                <h1 className="text-lg font-extrabold text-white">
                  Two-Factor Verification
                </h1>
                <p className="text-xs text-emerald-300/75">
                  {pending2fa.method === "email"
                    ? `Enter the 6-digit code sent to ${pending2fa.maskedEmail || "your email"}`
                    : "Enter the 6-digit code from your Authenticator App"}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setPending2fa(null);
                setTwoFactorCode("");
                setAuthError(null);
                setAuthNotice(null);
              }}
              className="text-xs font-bold text-emerald-300/70 hover:text-white cursor-pointer"
            >
              ← Back
            </button>
          </div>

          <form onSubmit={handleVerify2faSubmit} className="space-y-4">
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-emerald-300/75 mb-1.5">
                6-Digit Code or Recovery Backup Code
              </label>
              <input
                type="text"
                value={twoFactorCode}
                onChange={(e) => setTwoFactorCode(e.target.value)}
                placeholder="123456 or ABCD-EF12"
                autoFocus
                className="w-full px-4 py-3 rounded-xl bg-[#0d261e] border border-emerald-500/30 text-center text-lg font-extrabold tracking-widest text-white placeholder:text-emerald-300/35 focus:outline-none focus:border-emerald-400"
              />
            </div>

            {authError && (
              <div className="px-3.5 py-2 rounded-xl bg-red-500/15 border border-red-500/30 text-xs text-red-300">
                {authError}
              </div>
            )}

            {authNotice && (
              <div className="px-3.5 py-2 rounded-xl bg-emerald-500/15 border border-emerald-400/30 text-xs text-emerald-200">
                {authNotice}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting || !twoFactorCode.trim()}
              className="w-full py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-extrabold text-sm flex items-center justify-center gap-2 transition cursor-pointer shadow-lg"
            >
              <span>{submitting ? "Verifying..." : "Verify & Sign In"}</span>
              <ArrowRight className="w-4 h-4" />
            </button>

            {pending2fa.method === "email" && (
              <button
                type="button"
                disabled={submitting}
                onClick={async () => {
                  setSubmitting(true);
                  setAuthError(null);
                  try {
                    const res = await fetch("/api/2fa", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({
                        action: "send-email-code",
                        userId: pending2fa.userObj.id,
                      }),
                    });
                    const d = await res.json().catch(() => ({}));
                    if (!res.ok) throw new Error(d?.error || "Failed to resend");
                    setAuthNotice(`Sent a fresh code to ${d?.maskedEmail || "your email"}.`);
                  } catch (err: any) {
                    setAuthError(err?.message || "Could not resend code");
                  } finally {
                    setSubmitting(false);
                  }
                }}
                className="w-full py-2 rounded-xl bg-[#0d261e] hover:bg-emerald-500/15 border border-emerald-500/25 text-xs font-bold text-emerald-200 cursor-pointer"
              >
                Resend Email Code
              </button>
            )}
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen w-screen flex items-center justify-center bg-[#071410] text-emerald-50 p-4">
      <div className="w-full max-w-md rounded-3xl bg-[#081914] border border-emerald-500/25 p-7 shadow-2xl">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-emerald-600 text-white font-extrabold text-lg flex items-center justify-center shadow-lg">
              L
            </div>
            <div>
              <h1 className="text-lg font-extrabold text-emerald-50">
                {mode === "login"
                  ? "Welcome back"
                  : mode === "register"
                  ? "Create your account"
                  : "Reset password"}
              </h1>
              <p className="text-xs text-emerald-300/70 flex items-center gap-1">
                <Lock className="w-3 h-3 text-emerald-400" />
                <span>End-to-End Encrypted Leafsty</span>
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowAuth(false)}
            className="text-xs font-bold text-emerald-300/70 hover:text-emerald-100 cursor-pointer"
          >
            ← Back
          </button>
        </div>

        <form onSubmit={handleAuthSubmit} className="space-y-4">
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-emerald-300/75 mb-1.5">
              Username
            </label>
            <input
              type="text"
              value={authFields.username}
              onChange={(e) =>
                setAuthFields((p) => ({ ...p, username: e.target.value }))
              }
              placeholder="e.g. leafygreen"
              autoFocus
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#0d261e] border border-emerald-500/25 text-sm text-emerald-50 placeholder:text-emerald-300/40 focus:outline-none focus:border-emerald-400"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="block text-[11px] font-bold uppercase tracking-wider text-emerald-300/75">
                {mode === "reset" ? "Current Password (if known)" : "Password"}
              </label>
              {mode === "login" && (
                <button
                  type="button"
                  onClick={() => {
                    setMode("reset");
                    setAuthError(null);
                    setAuthNotice(null);
                  }}
                  className="text-[11px] font-bold text-emerald-300 hover:underline cursor-pointer"
                >
                  Forgot password?
                </button>
              )}
            </div>
            <div className="relative">
              <input
                type={showPassword ? "text" : "password"}
                value={authFields.password}
                onChange={(e) =>
                  setAuthFields((p) => ({ ...p, password: e.target.value }))
                }
                placeholder="••••••••"
                className="w-full pl-3.5 pr-10 py-2.5 rounded-xl bg-[#0d261e] border border-emerald-500/25 text-sm text-emerald-50 placeholder:text-emerald-300/40 focus:outline-none focus:border-emerald-400"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-emerald-300/60 hover:text-emerald-100 cursor-pointer"
              >
                {showPassword ? (
                  <EyeOff className="w-4 h-4" />
                ) : (
                  <Eye className="w-4 h-4" />
                )}
              </button>
            </div>
          </div>

          {mode === "reset" && (
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-emerald-300/75 mb-1.5">
                New Password
              </label>
              <input
                type={showPassword ? "text" : "password"}
                value={authFields.newPassword}
                onChange={(e) =>
                  setAuthFields((p) => ({
                    ...p,
                    newPassword: e.target.value,
                  }))
                }
                placeholder="Enter new password"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#0d261e] border border-emerald-500/25 text-sm text-emerald-50 placeholder:text-emerald-300/40 focus:outline-none focus:border-emerald-400"
              />
            </div>
          )}

          {authError && (
            <div className="px-3.5 py-2 rounded-xl bg-red-500/15 border border-red-500/30 text-xs text-red-300">
              {authError}
            </div>
          )}

          {authNotice && (
            <div className="px-3.5 py-2 rounded-xl bg-emerald-500/15 border border-emerald-400/30 text-xs text-emerald-200">
              {authNotice}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white font-bold text-sm flex items-center justify-center gap-2 transition cursor-pointer shadow-lg"
          >
            <span>
              {submitting
                ? "Please wait..."
                : mode === "login"
                ? "Sign In"
                : mode === "register"
                ? "Create Account"
                : "Update Password"}
            </span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>

        <div className="mt-4 pt-4 border-t border-emerald-500/15 flex flex-col items-center gap-2.5">
          <span className="text-[11px] uppercase tracking-wider text-emerald-300/60 font-bold">
            Or continue with
          </span>
          <button
            type="button"
            onClick={handleGoogleLogin}
            disabled={submitting}
            className="w-full py-2.5 px-4 rounded-xl bg-white hover:bg-gray-100 text-gray-900 font-bold text-sm flex items-center justify-center gap-2.5 transition cursor-pointer shadow-md"
          >
            <svg className="w-4 h-4" viewBox="0 0 24 24">
              <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"/>
              <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"/>
              <path fill="#FBBC05" d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"/>
              <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"/>
            </svg>
            <span>Continue with Google</span>
          </button>
        </div>

        <div className="mt-5 text-center text-xs text-emerald-300/75">
          {mode === "login" ? (
            <>
              New to Leafsty?{" "}
              <button
                type="button"
                onClick={() => {
                  setMode("register");
                  setAuthError(null);
                  setAuthNotice(null);
                }}
                className="font-bold text-emerald-300 hover:underline cursor-pointer"
              >
                Create an account
              </button>
            </>
          ) : (
            <>
              Already have an account?{" "}
              <button
                type="button"
                onClick={() => {
                  setMode("login");
                  setAuthError(null);
                  setAuthNotice(null);
                }}
                className="font-bold text-emerald-300 hover:underline cursor-pointer"
              >
                Sign in
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
