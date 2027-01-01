"use client";

import React, { useEffect, useRef, useState } from "react";
import { StreamChat } from "stream-chat";
import {
  ServerObject,
  ServerRole,
  ServerChannelKind,
} from "../types/DiscordContext";
import { isLeafstyAdmin } from "@/lib/admins";
import { leafstyConfirm } from "./LeafstyDialog";
import { uploadFileToVercelBlob } from "@/lib/blobUpload";
import {
  LeafstyAvatarWithStatus,
  resolveUserPresence,
} from "./LeafstyStatusBadge";
import {
  X,
  Settings,
  Hash,
  Link2,
  Users,
  Plus,
  Check,
  Image as ImageIcon,
  Shield,
  Trash2,
  Megaphone,
  ScrollText,
  MessageSquareText,
  Volume2,
  Crown,
  Globe,
  Lock,
} from "lucide-react";

export interface ServerSettingsModalProps {
  server: ServerObject | null;
  onClose: () => void;
  onUpdateServer?: (updated: ServerObject) => void;
  onLeaveServer?: (serverKey: string) => void;
}

type ServerTab =
  | "overview"
  | "roles"
  | "channels"
  | "rules"
  | "invites"
  | "members";

const SERVER_CATEGORIES = [
  "Community",
  "Gaming",
  "Tech",
  "Art & Music",
  "Study",
] as const;

const DEFAULT_ROLES: ServerRole[] = [
  {
    id: "admin",
    name: "Admin",
    color: "#f59e0b",
    icon: "👑",
    hoist: true,
    canPostAnnouncements: true,
    canManageChannels: true,
    canModerate: true,
  },
  {
    id: "mod",
    name: "Moderator",
    color: "#10b981",
    icon: "🛡️",
    hoist: true,
    canPostAnnouncements: true,
    canManageChannels: false,
    canModerate: true,
  },
  {
    id: "vip",
    name: "Leaf Supporter",
    color: "#38bdf8",
    icon: "🌿",
    hoist: false,
    canPostAnnouncements: false,
    canManageChannels: false,
    canModerate: false,
  },
];

export default function ServerSettingsModal({
  server,
  onClose,
  onUpdateServer,
  onLeaveServer,
}: ServerSettingsModalProps) {
  const apiKey = process.env.NEXT_PUBLIC_STREAM_API_KEY || "";

  const [activeTab, setActiveTab] = useState<ServerTab>("overview");
  const [name, setName] = useState<string>("");
  const [avatarImage, setAvatarImage] = useState<string>("");
  const [visibility, setVisibility] = useState<"public" | "private">("private");
  const [description, setDescription] = useState<string>("");
  const [category, setCategory] = useState<
    "Community" | "Gaming" | "Tech" | "Art & Music" | "Study"
  >("Community");
  const [savedNotice, setSavedNotice] = useState<boolean>(false);

  const [roles, setRoles] = useState<ServerRole[]>(DEFAULT_ROLES);
  const [memberRoles, setMemberRoles] = useState<Record<string, string[]>>({});
  const [newRoleName, setNewRoleName] = useState("");
  const [newRoleColor, setNewRoleColor] = useState("#10b981");
  const [newRoleIcon, setNewRoleIcon] = useState("");
  const [newRoleHoist, setNewRoleHoist] = useState(true);
  const [newRoleAnnounce, setNewRoleAnnounce] = useState(false);
  const [newRoleManageCh, setNewRoleManageCh] = useState(false);
  const [newRoleModerate, setNewRoleModerate] = useState(false);

  const [rulesText, setRulesText] = useState<string>("");

  const [channels, setChannels] = useState<any[]>([]);
  const [newChannelName, setNewChannelName] = useState<string>("");
  const [newChannelKind, setNewChannelKind] =
    useState<ServerChannelKind>("text");
  const [creatingCh, setCreatingCh] = useState<boolean>(false);

  const [inviteUrl, setInviteUrl] = useState<string>("");
  const [copiedInvite, setCopiedInvite] = useState<boolean>(false);
  const [members, setMembers] = useState<any[]>([]);

  const iconFileRef = useRef<HTMLInputElement | null>(null);
  const serverKey = `${server?.id || server?.name || ""}`.trim();
  const [inviteCodes, setInviteCodes] = useState<any[]>([]);
  const [inviteExpiresHours, setInviteExpiresHours] = useState<number>(0);
  const [inviteMaxUses, setInviteMaxUses] = useState<number>(0);
  const [customInviteSlug, setCustomInviteSlug] = useState<string>("");
  const [creatingInvite, setCreatingInvite] = useState<boolean>(false);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  const loadInviteCodes = async () => {
    if (!serverKey) return;
    const res = await fetch("/api/invite", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "list-codes", serverKey }),
    }).catch(() => null);
    const data = await res?.json().catch(() => ({}));
    if (Array.isArray(data?.invites)) setInviteCodes(data.invites);
  };

  useEffect(() => {
    if (activeTab === "invites") loadInviteCodes();
  }, [activeTab, serverKey]);

  const isDefaultServer =
    Boolean(server?.isDefault) ||
    serverKey.toLowerCase() === "leafsty-leafers" ||
    `${server?.name || ""}`.toLowerCase() === "leafsty leafers";
    useEffect(() => {
      if (!server) return;
      setName(server.name || "");
      setAvatarImage(server.image || "");
      setVisibility(
        server.visibility === "public" || isDefaultServer ? "public" : "private"
      );
      setDescription(server.description || "");
      setCategory(server.category || "Community");
      setRoles(
        Array.isArray(server.roles) && server.roles.length > 0
          ? server.roles
          : DEFAULT_ROLES
      );
      setMemberRoles(server.memberRoles || {});
      setRulesText(
        server.rulesText ||
          "1. Be respectful to all members.\n2. Keep discussions on-topic.\n3. No spam or self-promotion without permission."
      );
      setSavedNotice(false);
      setCopiedInvite(false);
  
      if (typeof window !== "undefined") {
        const slug = encodeURIComponent(serverKey || server.name || "leafsty");
        setInviteUrl(window.location.origin + "/invite/" + slug);
      }
  
      const loadServerDetails = async () => {
        const client =
          typeof window !== "undefined" && apiKey
            ? (StreamChat.getInstance(apiKey) as any)
            : null;
        if (!client?.userID) return;
  
        try {
          const [res, apiRes, usersRes] = await Promise.all([
            client
              .queryChannels(
                { members: { $in: [client.userID] } },
                [{ field: "last_message_at", direction: -1 }],
                { watch: false, state: true, limit: 60 }
              )
              .catch(() => []),
            fetch("/api/channel", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                action: "list",
                userId: client.userID,
                serverId: server.name,
              }),
            })
              .then((r) => r.json())
              .catch(() => ({ channels: [] })),
            fetch("/api/users")
              .then((r) => (r.ok ? r.json() : { users: [] }))
              .catch(() => ({ users: [] })),
          ]);
  
          const userDir = new Map<string, any>();
          for (const u of usersRes?.users || []) {
            if (u?.id) userDir.set(String(u.id).toLowerCase(), u);
          }
  
          const streamList = Array.isArray(res) ? res : res?.channels || [];
          const apiList = Array.isArray(apiRes?.channels) ? apiRes.channels : [];
          const byId = new Map<string, any>();
  
          for (const item of [...streamList, ...apiList]) {
            const ch = item.channel || item;
            const cid = String(ch?.id || item?.id || "");
            if (!cid || cid.startsWith("dm-") || cid.startsWith("gdm-")) continue;
            const chSrv = `${
              ch?.data?.server ||
              ch?.data?.serverId ||
              ch?.data?.custom?.server ||
              item?.serverId ||
              ""
            }`.toLowerCase();
            const slugKey = serverKey.toLowerCase().replace(/\s+/g, "-");
            const slugName = `${server.name || ""}`
              .toLowerCase()
              .replace(/\s+/g, "-");
            const matches =
              chSrv === serverKey.toLowerCase() ||
              chSrv === `${server.name || ""}`.toLowerCase() ||
              (slugKey && cid.toLowerCase().startsWith(`${slugKey}-`)) ||
              (slugName && cid.toLowerCase().startsWith(`${slugName}-`));
            if (matches && !byId.has(cid)) {
              byId.set(cid, item);
            }
          }
  
          const matched = Array.from(byId.values());
          setChannels(matched);
  
          const memberMap = new Map<string, any>();
          for (const item of matched) {
            const ch = item.channel || item;
            const rawMembers = Array.isArray(item.members)
              ? item.members
              : Object.values(ch?.state?.members || {});
            for (const m of rawMembers as any[]) {
              const uid = String(m?.user?.id || m?.user_id || "");
              if (!uid) continue;
              const dir = userDir.get(uid.toLowerCase()) || {};
              const u = m?.user || { id: uid };
              if (!memberMap.has(uid.toLowerCase())) {
                memberMap.set(uid.toLowerCase(), {
                  ...dir,
                  ...u,
                  id: uid,
                  name:
                    u.displayName ||
                    u.name ||
                    dir.displayName ||
                    dir.name ||
                    uid,
                  image: u.image || dir.image || "",
                  frameUrl:
                    u.equippedAvatarDeco ||
                    u.custom?.equippedAvatarDeco ||
                    dir.equippedAvatarDeco ||
                    dir.custom?.equippedAvatarDeco ||
                    "",
                });
              }
            }
          }
  
          if (memberMap.size === 0 && isDefaultServer) {
            for (const [uid, u] of userDir.entries()) {
              memberMap.set(uid, {
                ...u,
                id: u.id || uid,
                name: u.displayName || u.name || uid,
                frameUrl:
                  u.equippedAvatarDeco || u.custom?.equippedAvatarDeco || "",
              });
            }
          }
  
          setMembers(Array.from(memberMap.values()));
        } catch {}
      };
  
      loadServerDetails();
    }, [server, serverKey, apiKey]);
  
    if (!server) return null;
    const persistServerPatch = (patch: Partial<ServerObject>) => {
      const updated: ServerObject = {
        ...server,
        roles,
        memberRoles,
        rulesText,
        visibility,
        description,
        category,
        ...patch,
      };
      onUpdateServer?.(updated);
      window.dispatchEvent(new Event("leafsty:server-updated"));
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 2000);
    };
  
    const handleCreateRole = (e: React.FormEvent) => {
      e.preventDefault();
      const clean = newRoleName.trim();
      if (!clean) return;
      const role: ServerRole = {
        id: `role-${Date.now().toString(36)}`,
        name: clean,
        color: newRoleColor,
        icon: newRoleIcon.trim() || undefined,
        hoist: newRoleHoist,
        canPostAnnouncements: newRoleAnnounce,
        canManageChannels: newRoleManageCh,
        canModerate: newRoleModerate,
      };
      const nextRoles = [...roles, role];
      setRoles(nextRoles);
      setNewRoleName("");
      setNewRoleIcon("");
      setNewRoleAnnounce(false);
      setNewRoleManageCh(false);
      setNewRoleModerate(false);
      persistServerPatch({ roles: nextRoles });
    };
  
    const toggleRolePermission = (
      roleId: string,
      field:
        | "hoist"
        | "canPostAnnouncements"
        | "canManageChannels"
        | "canModerate"
    ) => {
      const nextRoles = roles.map((r) =>
        r.id === roleId ? { ...r, [field]: !r[field] } : r
      );
      setRoles(nextRoles);
      persistServerPatch({ roles: nextRoles });
    };
  
    const moveRole = (idx: number, dir: -1 | 1) => {
      const target = idx + dir;
      if (target < 0 || target >= roles.length) return;
      const copy = [...roles];
      const [item] = copy.splice(idx, 1);
      copy.splice(target, 0, item);
      setRoles(copy);
      persistServerPatch({ roles: copy });
    };
  
    const toggleMemberRole = (userId: string, roleId: string) => {
      const key = userId.toLowerCase();
      const current = memberRoles[key] || [];
      const nextForUser = current.includes(roleId)
        ? current.filter((r) => r !== roleId)
        : [...current, roleId];
      const nextMap = { ...memberRoles, [key]: nextForUser };
      setMemberRoles(nextMap);
      persistServerPatch({ memberRoles: nextMap });
    };
  
    const handleIconPick = async (file?: File) => {
      if (!file || !file.type.startsWith("image/")) return;
      try {
        const url = await uploadFileToVercelBlob(file);
        setAvatarImage(url);
        setSavedNotice(true);
        setTimeout(() => setSavedNotice(false), 2000);
      } catch (err: any) {
        alert(err?.message || "Could not upload server icon");
      }
    };
  
    const handleSaveOverview = async (e: React.FormEvent) => {
      e.preventDefault();
      const client =
        typeof window !== "undefined" && apiKey
          ? (StreamChat.getInstance(apiKey) as any)
          : null;
  
      const cleanName = isDefaultServer ? server.name : name.trim() || server.name;
      const cleanImage = avatarImage.trim();
      const cleanDesc = description.trim().slice(0, 220);
  
      persistServerPatch({
        name: cleanName,
        image: cleanImage,
        visibility: isDefaultServer ? "public" : visibility,
        description: cleanDesc,
        category,
      });
  
      if (client?.userID && !isDefaultServer) {
        const slugSrv = serverKey.toLowerCase().replace(/[^a-z0-9_-]/g, "-");
        await fetch("/api/channel", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "update",
            channelType: "messaging",
            channelId: `${slugSrv}-general`,
            name: "general",
            image: cleanImage,
            server: cleanName,
            serverId: serverKey,
            visibility,
            description: cleanDesc,
            category,
            userId: client.userID,
          }),
        }).catch(() => {});
      }
    };
  
    const handleCreateChannel = async (e: React.FormEvent) => {
      e.preventDefault();
      const client =
        typeof window !== "undefined" && apiKey
          ? (StreamChat.getInstance(apiKey) as any)
          : null;
      const clean = newChannelName
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9_-]/g, "-");
      if (!clean || !client?.userID || creatingCh) return;
  
      setCreatingCh(true);
      try {
        const slugSrv = serverKey.toLowerCase().replace(/[^a-z0-9_-]/g, "-");
        const channelId = `${slugSrv}-${clean}-${Date.now().toString(36).slice(-4)}`;
        const isReadOnly =
          newChannelKind === "announcement" || newChannelKind === "rules";
  
        await fetch("/api/channel", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "create",
            type: "messaging",
            channelType: "messaging",
            id: channelId,
            channelId,
            name: clean,
            server: server.name,
            serverId: serverKey,
            channelKind: newChannelKind,
            readOnly: isReadOnly,
            userId: client.userID,
            members: [client.userID],
          }),
        }).catch(() => {});
  
        const newCh = client.channel("messaging", channelId, {
          name: clean,
          server: server.name,
          serverId: serverKey,
          channelKind: newChannelKind,
          readOnly: isReadOnly,
          image: avatarImage || server.image || "",
          members: [client.userID],
        });
        await newCh.watch({ state: true }).catch(() => {});
  
        setChannels((prev: any[]) => [newCh, ...prev]);
        setNewChannelName("");
        setNewChannelKind("text");
        window.dispatchEvent(new Event("leafsty:channels-updated"));
      } finally {
        setCreatingCh(false);
      }
    };
    const renderKindBadge = (kind?: string) => {
      if (kind === "voice") {
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-400/30 text-emerald-200 text-[10px] font-bold">
            <Volume2 className="w-3 h-3" /> Voice Room
          </span>
        );
      }
      if (kind === "announcement") {
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/15 border border-amber-400/30 text-amber-200 text-[10px] font-bold">
            <Megaphone className="w-3 h-3" /> Announcements
          </span>
        );
      }
      if (kind === "rules") {
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-purple-500/15 border border-purple-400/30 text-purple-200 text-[10px] font-bold">
            <ScrollText className="w-3 h-3" /> Rules
          </span>
        );
      }
      if (kind === "forum") {
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-sky-500/15 border border-sky-400/30 text-sky-200 text-[10px] font-bold">
            <MessageSquareText className="w-3 h-3" /> Forum
          </span>
        );
      }
      return null;
    };
  
    const navItems: Array<{ id: ServerTab; label: string; icon: React.ReactNode }> = [
      { id: "overview", label: "Overview", icon: <Settings className="w-4 h-4" /> },
      { id: "roles", label: "Roles", icon: <Crown className="w-4 h-4" /> },
      { id: "channels", label: "Channels", icon: <Hash className="w-4 h-4" /> },
      { id: "rules", label: "Rules Gate", icon: <ScrollText className="w-4 h-4" /> },
      { id: "invites", label: "Invites", icon: <Link2 className="w-4 h-4" /> },
      { id: "members", label: "Members", icon: <Users className="w-4 h-4" /> },
    ];
  
    return (
      <div
        onClick={onClose}
        className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
      >
        <div
          onClick={(e) => e.stopPropagation()}
          className="w-full max-w-3xl h-[600px] max-h-[88vh] rounded-3xl bg-[#081914] border border-emerald-500/25 shadow-2xl overflow-hidden flex text-emerald-50"
        >
          <div className="w-52 sm:w-56 bg-[#061410] border-r border-emerald-500/15 p-4 flex flex-col justify-between shrink-0">
            <div>
              <div className="px-3 mb-3 text-[11px] font-extrabold uppercase tracking-wider text-emerald-400/80 truncate">
                {server.name}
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
  
            {!isDefaultServer && onLeaveServer && (
              <button
                type="button"
                onClick={() => {
                  onLeaveServer(serverKey);
                  onClose();
                }}
                className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-extrabold text-red-400 hover:bg-red-500/15 transition cursor-pointer"
              >
                <span>Leave Server</span>
                <Trash2 className="w-4 h-4" />
              </button>
            )}
          </div>
  
          <div className="flex-1 flex flex-col min-w-0">
            <div className="px-6 py-4 border-b border-emerald-500/15 flex items-center justify-between">
              <div>
                <h2 className="text-base font-extrabold text-white">
                  {navItems.find((n) => n.id === activeTab)?.label}
                </h2>
                <p className="text-xs text-emerald-300/70">
                  {isDefaultServer
                    ? "Official Leafsty Community Space"
                    : "Manage server visibility, roles, channels & members"}
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                title="Close Server Settings"
                className="w-8 h-8 rounded-full bg-[#0d261e] border border-emerald-500/25 flex items-center justify-center text-emerald-200 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
  
            <div className="flex-1 overflow-y-auto p-6 space-y-5">
              {savedNotice && (
                <div className="px-4 py-2 rounded-xl bg-emerald-500/20 border border-emerald-400/40 text-xs font-bold text-emerald-200 flex items-center gap-2">
                  <Check className="w-4 h-4 text-emerald-400" />
                  <span>Server settings saved!</span>
                </div>
              )}
            {activeTab === "overview" && (
              <form onSubmit={handleSaveOverview} className="space-y-4">
                <div className="flex items-center gap-4 p-4 rounded-2xl bg-[#061410] border border-emerald-500/20">
                  {avatarImage ? (
                    <img
                      src={avatarImage}
                      alt={name}
                      className="w-16 h-16 rounded-2xl object-cover border-2 border-emerald-500/40 bg-emerald-950"
                    />
                  ) : (
                    <div className="w-16 h-16 rounded-2xl bg-emerald-600 flex items-center justify-center text-xl font-black text-white">
                      {(name || "S").charAt(0).toUpperCase()}
                    </div>
                  )}
                  <div className="space-y-1.5">
                    <input
                      ref={iconFileRef}
                      type="file"
                      accept="image/*"
                      onChange={(e) => {
                        handleIconPick(e.target.files?.item(0) || undefined);
                        e.target.value = "";
                      }}
                      className="hidden"
                    />
                    <button
                      type="button"
                      disabled={isDefaultServer}
                      onClick={() => iconFileRef.current?.click()}
                      className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-45 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <ImageIcon className="w-3.5 h-3.5" />
                      <span>Upload Server Icon</span>
                    </button>
                    <p className="text-[11px] text-emerald-300/60">
                      Recommended: 256x256 PNG, WebP, or GIF
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-extrabold uppercase tracking-wider text-emerald-400/80 mb-1.5">
                      Server Name
                    </label>
                    <input
                      type="text"
                      value={name}
                      disabled={isDefaultServer}
                      onChange={(e) => setName(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#0d261e] border border-emerald-500/25 text-sm text-emerald-50 disabled:opacity-60 focus:outline-none focus:border-emerald-400"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-extrabold uppercase tracking-wider text-emerald-400/80 mb-1.5">
                      Server Icon URL
                    </label>
                    <input
                      type="text"
                      value={avatarImage}
                      disabled={isDefaultServer}
                      onChange={(e) => setAvatarImage(e.target.value)}
                      placeholder="https://... or /logoEyes.png"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#0d261e] border border-emerald-500/25 text-sm text-emerald-50 disabled:opacity-60 focus:outline-none focus:border-emerald-400"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="block text-[11px] font-extrabold uppercase tracking-wider text-emerald-400/80">
                    Server Visibility
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      disabled={isDefaultServer}
                      onClick={() => setVisibility("private")}
                      className={`p-3 rounded-2xl border text-left transition cursor-pointer ${
                        visibility === "private"
                          ? "bg-emerald-500/15 border-emerald-400 text-white"
                          : "bg-[#061410] border-emerald-500/20 text-emerald-200/75"
                      }`}
                    >
                      <div className="flex items-center gap-2 text-xs font-extrabold">
                        <Lock className="w-4 h-4 text-emerald-400" />
                        <span>Private (Invite-Only)</span>
                      </div>
                      <p className="text-[11px] text-emerald-300/65 mt-1">
                        Hidden from Explore. Joinable only via invite link.
                      </p>
                    </button>

                    <button
                      type="button"
                      disabled={isDefaultServer}
                      onClick={() => setVisibility("public")}
                      className={`p-3 rounded-2xl border text-left transition cursor-pointer ${
                        visibility === "public"
                          ? "bg-sky-500/15 border-sky-400 text-white"
                          : "bg-[#061410] border-emerald-500/20 text-emerald-200/75"
                      }`}
                    >
                      <div className="flex items-center gap-2 text-xs font-extrabold">
                        <Globe className="w-4 h-4 text-sky-400" />
                        <span>Public (Server Explore)</span>
                      </div>
                      <p className="text-[11px] text-emerald-300/65 mt-1">
                        Listed in Server Explore so anyone can discover and join.
                      </p>
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-[11px] font-extrabold uppercase tracking-wider text-emerald-400/80">
                    Discovery Category
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {SERVER_CATEGORIES.map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        disabled={isDefaultServer}
                        onClick={() => setCategory(cat)}
                        className={`px-3 py-1 rounded-full text-xs font-extrabold transition cursor-pointer ${
                          category === cat
                            ? "bg-emerald-600 text-white"
                            : "bg-[#0d261e] text-emerald-200/75 hover:text-white"
                        }`}
                      >
                        {cat}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-extrabold uppercase tracking-wider text-emerald-400/80 mb-1.5">
                    Server Description
                  </label>
                  <textarea
                    rows={2}
                    maxLength={220}
                    disabled={isDefaultServer}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="What is your server about?"
                    className="w-full p-3 rounded-xl bg-[#0d261e] border border-emerald-500/25 text-xs text-emerald-50 placeholder:text-emerald-300/40 disabled:opacity-60 focus:outline-none focus:border-emerald-400"
                  />
                </div>

                {!isDefaultServer && (
                  <div className="flex justify-end pt-2">
                    <button
                      type="submit"
                      className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold cursor-pointer"
                    >
                      Save Changes
                    </button>
                  </div>
                )}
              </form>
            )}
            {activeTab === "roles" && (
              <div className="space-y-4">
                <form
                  onSubmit={handleCreateRole}
                  className="p-4 rounded-2xl bg-[#061410] border border-emerald-500/20 space-y-3"
                >
                  <div className="text-xs font-extrabold text-white">
                    Create Custom Role
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="color"
                      value={newRoleColor}
                      onChange={(e) => setNewRoleColor(e.target.value)}
                      title="Role Color"
                      className="w-9 h-9 rounded-lg bg-transparent border border-emerald-500/25 cursor-pointer shrink-0"
                    />
                    <input
                      type="text"
                      value={newRoleIcon}
                      onChange={(e) => setNewRoleIcon(e.target.value)}
                      placeholder="Icon (🛡️)"
                      maxLength={4}
                      className="w-20 px-2.5 py-2 rounded-xl bg-[#0d261e] border border-emerald-500/25 text-xs text-center text-white focus:outline-none"
                    />
                    <input
                      type="text"
                      value={newRoleName}
                      onChange={(e) => setNewRoleName(e.target.value)}
                      placeholder="Role name (e.g. Event Host)"
                      className="flex-1 min-w-[150px] px-3 py-2 rounded-xl bg-[#0d261e] border border-emerald-500/25 text-xs text-white focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={!newRoleName.trim()}
                      className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-45 text-white text-xs font-extrabold cursor-pointer"
                    >
                      + Add Role
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 pt-1 text-[11px] font-bold text-emerald-200">
                    <label className="inline-flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={newRoleHoist}
                        onChange={(e) => setNewRoleHoist(e.target.checked)}
                        className="accent-emerald-500"
                      />
                      <span>Display Separately (Hoist)</span>
                    </label>
                    <label className="inline-flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={newRoleAnnounce}
                        onChange={(e) => setNewRoleAnnounce(e.target.checked)}
                        className="accent-emerald-500"
                      />
                      <span>Post Announcements</span>
                    </label>
                    <label className="inline-flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={newRoleManageCh}
                        onChange={(e) => setNewRoleManageCh(e.target.checked)}
                        className="accent-emerald-500"
                      />
                      <span>Manage Channels</span>
                    </label>
                    <label className="inline-flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={newRoleModerate}
                        onChange={(e) => setNewRoleModerate(e.target.checked)}
                        className="accent-emerald-500"
                      />
                      <span>Moderate Members</span>
                    </label>
                  </div>
                </form>

                <div className="space-y-2">
                  <div className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-400/75">
                    Role Hierarchy (Top Role Wins Color &amp; Badge)
                  </div>
                  {roles.map((r, idx) => (
                    <div
                      key={r.id}
                      className="p-3.5 rounded-2xl bg-[#0d261e] border border-emerald-500/20 space-y-2.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className="w-3.5 h-3.5 rounded-full shrink-0"
                            style={{ backgroundColor: r.color }}
                          />
                          {r.icon && <span className="text-sm">{r.icon}</span>}
                          <span
                            className="text-xs font-extrabold truncate"
                            style={{ color: r.color }}
                          >
                            {r.name}
                          </span>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => moveRole(idx, -1)}
                            title="Move Up"
                            className="px-2 py-1 rounded-lg bg-[#061410] disabled:opacity-35 text-[10px] font-black text-emerald-200 hover:text-white cursor-pointer"
                          >
                            ↑
                          </button>
                          <button
                            type="button"
                            disabled={idx === roles.length - 1}
                            onClick={() => moveRole(idx, 1)}
                            title="Move Down"
                            className="px-2 py-1 rounded-lg bg-[#061410] disabled:opacity-35 text-[10px] font-black text-emerald-200 hover:text-white cursor-pointer"
                          >
                            ↓
                          </button>
                          {!["admin", "mod", "vip"].includes(r.id) && (
                            <button
                              type="button"
                              onClick={() => {
                                const nextRoles = roles.filter(
                                  (x) => x.id !== r.id
                                );
                                setRoles(nextRoles);
                                persistServerPatch({ roles: nextRoles });
                              }}
                              className="p-1.5 rounded-lg text-red-400/75 hover:text-red-300 hover:bg-red-500/15 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-1.5 pt-1 border-t border-emerald-500/10">
                        {(
                          [
                            { key: "hoist", label: "Hoist in Sidebar" },
                            {
                              key: "canPostAnnouncements",
                              label: "Announcer",
                            },
                            {
                              key: "canManageChannels",
                              label: "Manage Channels",
                            },
                            { key: "canModerate", label: "Moderate" },
                          ] as const
                        ).map((perm) => {
                          const enabled = Boolean(r[perm.key]);
                          return (
                            <button
                              key={perm.key}
                              type="button"
                              onClick={() =>
                                toggleRolePermission(r.id, perm.key)
                              }
                              className={`px-2.5 py-1 rounded-full text-[10px] font-extrabold border transition cursor-pointer ${
                                enabled
                                  ? "bg-emerald-500/20 border-emerald-400/45 text-emerald-100"
                                  : "bg-[#061410] border-emerald-500/15 text-emerald-300/50 hover:text-emerald-200"
                              }`}
                            >
                              {enabled ? `✓ ${perm.label}` : perm.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
            {activeTab === "channels" && (
              <div className="space-y-4">
                <form
                  onSubmit={handleCreateChannel}
                  className="p-3.5 rounded-2xl bg-[#061410] border border-emerald-500/20 space-y-2.5"
                >
                  <div className="flex flex-wrap gap-1.5">
                    {(
                      [
                        { id: "text", label: "Text Channel" },
                        { id: "voice", label: "Voice Room" },
                        { id: "announcement", label: "Announcements (Read-Only)" },
                        { id: "rules", label: "Rules (Read-Only)" },
                        { id: "forum", label: "Forums" },
                      ] as const
                    ).map((k) => (
                      <button
                        key={k.id}
                        type="button"
                        onClick={() => setNewChannelKind(k.id)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold cursor-pointer ${
                          newChannelKind === k.id
                            ? "bg-emerald-600 text-white"
                            : "bg-[#0d261e] text-emerald-200/75"
                        }`}
                      >
                        {k.label}
                      </button>
                    ))}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <input
                      type="text"
                      value={newChannelName}
                      onChange={(e) => setNewChannelName(e.target.value)}
                      placeholder="new-channel-name"
                      className="flex-1 min-w-[160px] px-3.5 py-2 rounded-xl bg-[#0d261e] border border-emerald-500/25 text-xs text-emerald-50 placeholder:text-emerald-300/40 focus:outline-none focus:border-emerald-400"
                    />
                    <button
                      type="submit"
                      disabled={creatingCh || !newChannelName.trim()}
                      className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-45 text-white text-xs font-extrabold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add Channel</span>
                    </button>
                  </div>
                </form>

                <div className="space-y-1.5">
                  {channels.length === 0 ? (
                    <div className="p-4 rounded-xl bg-[#061410] border border-emerald-500/15 text-xs text-emerald-300/60 text-center">
                      No channels created in this server yet.
                    </div>
                  ) : (
                    channels.map((ch: any) => {
                      const targetCh = ch?.channel || ch;
                      const cid = String(targetCh?.id || ch?.id || "");
                      const kind =
                        targetCh?.data?.channelKind ||
                        ch?.channelKind ||
                        "text";
                      return (
                        <div
                          key={cid}
                          className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-[#0d261e] border border-emerald-500/20"
                        >
                          <div className="flex items-center gap-2 text-xs font-bold text-emerald-100">
                            <Hash className="w-4 h-4 text-emerald-400" />
                            <span>{targetCh?.data?.name || ch?.name || cid}</span>
                            {renderKindBadge(kind)}
                          </div>
                          <button
                            type="button"
                            onClick={async () => {
                              if (!cid) return;
                              const ok = await leafstyConfirm({
                                title: "Delete Channel",
                                danger: true,
                                message: `Delete #${
                                  targetCh?.data?.name || ch?.name || cid
                                }?`,
                              });
                              if (!ok) return;
                              const client =
                                typeof window !== "undefined" && apiKey
                                  ? (StreamChat.getInstance(apiKey) as any)
                                  : null;
                              await targetCh
                                ?.delete?.()
                                .catch(() => targetCh?.hide?.().catch(() => {}));
                              await fetch("/api/channel", {
                                method: "POST",
                                headers: { "Content-Type": "application/json" },
                                body: JSON.stringify({
                                  action: "delete",
                                  id: cid,
                                  channelId: cid,
                                  userId: client?.userID,
                                }),
                              }).catch(() => {});
                              setChannels((prev) =>
                                prev.filter(
                                  (item: any) =>
                                    String(
                                      (item?.channel || item)?.id ||
                                        item?.id ||
                                        ""
                                    ) !== cid
                                )
                              );
                              window.dispatchEvent(
                                new Event("leafsty:channels-updated")
                              );
                            }}
                            title="Delete Channel"
                            className="p-1.5 rounded-lg text-emerald-300/60 hover:text-red-400 hover:bg-red-500/15 transition cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            )}

            {activeTab === "rules" && (
              <div className="space-y-3">
                <div className="text-xs font-extrabold text-white">
                  Server Rules &amp; Member Gate
                </div>
                <p className="text-xs text-emerald-300/70">
                  Displayed inside Rules channels and when new members join your server.
                </p>
                <textarea
                  rows={7}
                  value={rulesText}
                  onChange={(e) => setRulesText(e.target.value)}
                  className="w-full p-3.5 rounded-2xl bg-[#0d261e] border border-emerald-500/25 text-xs text-emerald-50 leading-relaxed focus:outline-none focus:border-emerald-400"
                />
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => persistServerPatch({ rulesText })}
                    className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold cursor-pointer"
                  >
                    Save Server Rules
                  </button>
                </div>
              </div>
            )}
            {activeTab === "invites" && (
              <div className="space-y-4">
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (creatingInvite || !serverKey) return;
                    setCreatingInvite(true);
                    try {
                      const client =
                        typeof window !== "undefined" && apiKey
                          ? (StreamChat.getInstance(apiKey) as any)
                          : null;
                      const res = await fetch("/api/invite", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({
                          action: "create",
                          serverKey,
                          userId: client?.userID || "owner",
                          expiresHours: inviteExpiresHours,
                          maxUses: inviteMaxUses,
                          customCode: customInviteSlug.trim(),
                        }),
                      });
                      const data = await res.json().catch(() => ({}));
                      if (Array.isArray(data?.invites)) {
                        setInviteCodes(data.invites);
                        setCustomInviteSlug("");
                      }
                    } finally {
                      setCreatingInvite(false);
                    }
                  }}
                  className="p-4 rounded-2xl bg-[#061410] border border-emerald-500/20 space-y-3"
                >
                  <div className="text-xs font-extrabold text-white">
                    Generate Custom Invite Link
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <select
                      value={inviteExpiresHours}
                      onChange={(e) => setInviteExpiresHours(Number(e.target.value))}
                      className="px-3 py-2 rounded-xl bg-[#0d261e] border border-emerald-500/25 text-xs text-white"
                    >
                      <option value={0}>Never Expires</option>
                      <option value={24}>24 Hours</option>
                      <option value={168}>7 Days</option>
                      <option value={720}>30 Days</option>
                    </select>
                    <select
                      value={inviteMaxUses}
                      onChange={(e) => setInviteMaxUses(Number(e.target.value))}
                      className="px-3 py-2 rounded-xl bg-[#0d261e] border border-emerald-500/25 text-xs text-white"
                    >
                      <option value={0}>Unlimited Uses</option>
                      <option value={1}>1 Use</option>
                      <option value={10}>10 Uses</option>
                      <option value={50}>50 Uses</option>
                    </select>
                    <input
                      type="text"
                      value={customInviteSlug}
                      onChange={(e) => setCustomInviteSlug(e.target.value)}
                      placeholder="Custom code (optional)"
                      className="px-3 py-2 rounded-xl bg-[#0d261e] border border-emerald-500/25 text-xs text-white placeholder:text-emerald-300/40"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={creatingInvite}
                    className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-45 text-white text-xs font-extrabold cursor-pointer"
                  >
                    {creatingInvite ? "Generating..." : "+ Create Invite Link"}
                  </button>
                </form>

                <div className="space-y-2">
                  {inviteCodes.length === 0 ? (
                    <div className="p-3 rounded-xl bg-[#0d261e] border border-emerald-500/20 flex items-center justify-between gap-2">
                      <span className="text-xs font-mono text-emerald-200 truncate">
                        {inviteUrl}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard?.writeText(inviteUrl).catch(() => {});
                          setCopiedInvite(true);
                          setTimeout(() => setCopiedInvite(false), 2000);
                        }}
                        className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-extrabold cursor-pointer shrink-0"
                      >
                        {copiedInvite ? "Copied" : "Copy Default"}
                      </button>
                    </div>
                  ) : (
                    inviteCodes.map((inv) => {
                      const fullLink =
                        typeof window !== "undefined"
                          ? `${window.location.origin}/invite/${inv.code}`
                          : `/invite/${inv.code}`;
                      return (
                        <div
                          key={inv.code}
                          className="p-3 rounded-xl bg-[#0d261e] border border-emerald-500/20 flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-mono font-extrabold text-emerald-200 truncate">
                              /invite/{inv.code}
                            </div>
                            <div className="text-[10px] text-emerald-300/65">
                              Uses: {inv.uses}
                              {inv.maxUses ? ` / ${inv.maxUses}` : " (Unlimited)"} ·{" "}
                              {inv.expiresAt
                                ? `Expires ${new Date(inv.expiresAt).toLocaleDateString()}`
                                : "Never expires"}
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                navigator.clipboard?.writeText(fullLink).catch(() => {});
                                setCopiedCode(inv.code);
                                setTimeout(() => setCopiedCode(null), 2000);
                              }}
                              className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold cursor-pointer"
                            >
                              {copiedCode === inv.code ? "Copied" : "Copy"}
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                const res = await fetch("/api/invite", {
                                  method: "POST",
                                  headers: { "Content-Type": "application/json" },
                                  body: JSON.stringify({
                                    action: "revoke",
                                    serverKey,
                                    code: inv.code,
                                  }),
                                });
                                const data = await res.json().catch(() => ({}));
                                if (Array.isArray(data?.invites)) {
                                  setInviteCodes(data.invites);
                                }
                              }}
                              className="p-1.5 rounded-lg text-red-400 hover:bg-red-500/15 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            )}
            {activeTab === "members" && (
              <div className="space-y-2">
                {members.length === 0 ? (
                  <div className="p-4 rounded-xl bg-[#061410] border border-emerald-500/15 text-xs text-emerald-300/60 text-center">
                    Members will appear here once channels are active.
                  </div>
                ) : (
                  members.map((m: any) => {
                    const uidKey = String(m.id || "").toLowerCase();
                    const assignedIds = memberRoles[uidKey] || [];
                    const assignedRoles = roles.filter((r) =>
                      assignedIds.includes(r.id)
                    );
                    const topRole = assignedRoles[0];

                    return (
                      <div
                        key={m.id}
                        className="p-3 rounded-xl bg-[#0d261e] border border-emerald-500/20 space-y-2"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <LeafstyAvatarWithStatus
                              name={m.name || m.id}
                              image={m.image}
                              frameUrl={m.frameUrl}
                              status={resolveUserPresence(m)}
                              dotRingColor="#0d261e"
                              sizeClass="w-8 h-8"
                              textClass="text-xs"
                            />
                            <div className="min-w-0">
                              <div
                                className="text-xs font-extrabold truncate"
                                style={{
                                  color: topRole?.color || "#ffffff",
                                }}
                              >
                                {m.name || m.id}
                              </div>
                              <div className="text-[10px] text-emerald-300/60 truncate">
                                @{m.id}
                              </div>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center justify-end gap-1">
                            {isLeafstyAdmin(m.id) && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-300 text-[10px] font-bold">
                                <Shield className="w-3 h-3" /> Staff
                              </span>
                            )}
                            {assignedRoles.map((r) => (
                              <span
                                key={r.id}
                                className="px-2 py-0.5 rounded-full text-[10px] font-extrabold border inline-flex items-center gap-1"
                                style={{
                                  color: r.color,
                                  borderColor: `${r.color}55`,
                                  backgroundColor: `${r.color}18`,
                                }}
                              >
                                {r.icon && <span>{r.icon}</span>}
                                <span>{r.name}</span>
                              </span>
                            ))}
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-1 pt-1 border-t border-emerald-500/10">
                          <span className="text-[10px] font-bold text-emerald-300/60 mr-1">
                            Toggle Role:
                          </span>
                          {roles.map((r) => {
                            const active = assignedIds.includes(r.id);
                            return (
                              <button
                                key={r.id}
                                type="button"
                                onClick={() => toggleMemberRole(m.id, r.id)}
                                className={`px-2 py-0.5 rounded-full text-[10px] font-bold transition cursor-pointer ${
                                  active
                                    ? "text-white"
                                    : "bg-[#061410] text-emerald-200/60 hover:text-white"
                                }`}
                                style={
                                  active
                                    ? { backgroundColor: r.color }
                                    : undefined
                                }
                              >
                                {active ? `✓ ${r.name}` : `+ ${r.name}`}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}      