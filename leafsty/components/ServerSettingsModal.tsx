"use client";

import React, { useEffect, useRef, useState } from "react";
import { StreamChat } from "stream-chat";
import { ServerObject } from "../types/DiscordContext";
import { isLeafstyAdmin } from "@/lib/admins";
import { leafstyConfirm } from "./LeafstyDialog";
import { uploadFileToVercelBlob } from "@/lib/blobUpload";
import {
  X,
  Settings,
  Hash,
  Link2,
  Users,
  Plus,
  Copy,
  Check,
  Image as ImageIcon,
  Shield,
  Trash2,
} from "lucide-react";

export interface ServerSettingsModalProps {
  server: ServerObject | null;
  onClose: () => void;
  onUpdateServer?: (updated: ServerObject) => void;
  onLeaveServer?: (serverKey: string) => void;
}

type ServerTab = "overview" | "channels" | "invites" | "members";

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
  const [savedNotice, setSavedNotice] = useState<boolean>(false);

  const [channels, setChannels] = useState<any[]>([]);
  const [newChannelName, setNewChannelName] = useState<string>("");
  const [creatingCh, setCreatingCh] = useState<boolean>(false);

  const [inviteUrl, setInviteUrl] = useState<string>("");
  const [copiedInvite, setCopiedInvite] = useState<boolean>(false);
  const [members, setMembers] = useState<any[]>([]);
  const [visibility, setVisibility] = useState<"public" | "private">("private");
  const [description, setDescription] = useState<string>("");
  const [category, setCategory] = useState<
    "Community" | "Gaming" | "Tech" | "Art & Music" | "Study"
  >("Community");

  const iconFileRef = useRef<HTMLInputElement | null>(null);

  const serverKey = `${server?.id || server?.name || ""}`.trim();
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
              {
                members: { $in: [client.userID] },
              },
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
          // 1. Collect from channel state.members or item.members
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
              });
            }
          }

          // 2. Also query Stream directly if queryMembers is available
          if (typeof ch?.queryMembers === "function") {
            try {
              const qm = await ch.queryMembers({}, { created_at: -1 }, { limit: 100 });
              for (const m of qm?.members || []) {
                const uid = String(m?.user?.id || m?.user_id || "");
                if (!uid || memberMap.has(uid.toLowerCase())) continue;
                const dir = userDir.get(uid.toLowerCase()) || {};
                const u = m?.user || { id: uid };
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
                });
              }
            } catch {}
          }
        }

        // Fallback: for the official default server, include registered directory users if channel members haven't synced
        if (memberMap.size === 0 && isDefaultServer) {
          for (const [uid, u] of userDir.entries()) {
            memberMap.set(uid, {
              ...u,
              id: u.id || uid,
              name: u.displayName || u.name || uid,
            });
          }
        }

        setMembers(Array.from(memberMap.values()));
      } catch {}
    };

    loadServerDetails();
  }, [server, serverKey, apiKey]);

  if (!server) return null;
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
      const newCh = client.channel("messaging", channelId, {
        name: clean,
        server: server.name,
        serverId: serverKey,
        image: avatarImage || server.image || "",
        members: [client.userID],
      });
      await newCh.watch({ state: true });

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
          serverId: server.name,
          userId: client.userID,
          members: [client.userID],
        }),
      }).catch(() => {});

      setChannels((prev: any[]) => [newCh, ...prev]);
      setNewChannelName("");
      window.dispatchEvent(new Event("leafsty:channels-updated"));
    } finally {
      setCreatingCh(false);
    }
  };

  const navItems: Array<{ id: ServerTab; label: string; icon: React.ReactNode }> = [
    { id: "overview", label: "Overview", icon: <Settings className="w-4 h-4" /> },
    { id: "channels", label: "Channels", icon: <Hash className="w-4 h-4" /> },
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
        className="w-full max-w-3xl h-[560px] max-h-[88vh] rounded-3xl bg-[#081914] border border-emerald-500/25 shadow-2xl overflow-hidden flex text-emerald-50"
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
                  : "Manage server identity, channels & invites"}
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
            {activeTab === "channels" && (
              <div className="space-y-4">
                <form onSubmit={handleCreateChannel} className="flex flex-wrap gap-2">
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
                  <button
                    type="button"
                    onClick={async () => {
                      const client =
                        typeof window !== "undefined" && apiKey
                          ? (StreamChat.getInstance(apiKey) as any)
                          : null;
                      if (!client?.userID) return;
                      const ok = await leafstyConfirm({
                        title: "Purge Duplicate #general",
                        danger: true,
                        message:
                          "Admin Action: Delete all duplicate #general channels?",
                      });
                      if (!ok) return;

                      await fetch("/api/channel", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({
                          action: "purge-generals",
                          userId: client.userID,
                          serverId: serverKey,
                        }),
                      }).catch(() => {});

                      for (const item of channels) {
                        const ch = item?.channel || item;
                        const cid = String(ch?.id || item?.id || "");
                        const cname = String(ch?.data?.name || cid).toLowerCase();
                        if (
                          cname.includes("general") &&
                          cid !== "leafsty-leafers-general"
                        ) {
                          await ch?.delete?.().catch(() => ch?.hide?.().catch(() => {}));
                        }
                      }

                      setChannels((prev) =>
                        prev.filter((item: any) => {
                          const ch = item?.channel || item;
                          const cid = String(ch?.id || item?.id || "");
                          const cname = String(ch?.data?.name || cid).toLowerCase();
                          return (
                            !cname.includes("general") ||
                            cid === "leafsty-leafers-general"
                          );
                        })
                      );
                      window.dispatchEvent(new Event("leafsty:channels-updated"));
                    }}
                    className="px-3 py-2 rounded-xl bg-red-500/20 hover:bg-red-500/35 border border-red-500/30 text-red-300 text-xs font-extrabold cursor-pointer shrink-0"
                  >
                    Purge Old #general
                  </button>
                </form>

                <div className="space-y-1.5">
                  {channels.length === 0 ? (
                    <div className="p-4 rounded-xl bg-[#061410] border border-emerald-500/15 text-xs text-emerald-300/60 text-center">
                      No text channels created in this server yet.
                    </div>
                  ) : (
                    channels.map((ch: any) => {
                      const targetCh = ch?.channel || ch;
                      const cid = String(targetCh?.id || ch?.id || "");
                      return (
                        <div
                          key={cid}
                          className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-[#0d261e] border border-emerald-500/20"
                        >
                          <div className="flex items-center gap-2 text-xs font-bold text-emerald-100">
                            <Hash className="w-4 h-4 text-emerald-400" />
                            <span>{targetCh?.data?.name || ch?.name || cid}</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="text-[10px] font-mono text-emerald-300/50">
                              {cid}
                            </span>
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
                                        (item?.channel || item)?.id || item?.id || ""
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
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            )}

{activeTab === "invites" && (
              <div className="space-y-3">
                <div className="p-4 rounded-2xl bg-[#0d261e] border border-emerald-500/20 space-y-2.5">
                  <div className="text-xs font-extrabold text-white">
                    Share Server Invite Link
                  </div>
                  <p className="text-xs text-emerald-300/70">
                    Send this link to friends so they can join{" "}
                    <span className="font-bold text-emerald-200">
                      {server.name}
                    </span>
                    .
                  </p>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      readOnly
                      value={inviteUrl}
                      className="flex-1 px-3 py-2 rounded-xl bg-[#061410] border border-emerald-500/25 text-xs font-mono text-emerald-200 select-all focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(inviteUrl).catch(() => {});
                        setCopiedInvite(true);
                        setTimeout(() => setCopiedInvite(false), 2000);
                      }}
                      className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                    >
                      {copiedInvite ? (
                        <>
                          <Check className="w-3.5 h-3.5" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>Copy</span>
                        </>
                      )}
                    </button>
                  </div>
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
                  members.map((m: any) => (
                    <div
                      key={m.id}
                      className="flex items-center justify-between px-3.5 py-2 rounded-xl bg-[#0d261e] border border-emerald-500/20"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-7 h-7 rounded-full bg-emerald-600 text-white font-extrabold text-xs flex items-center justify-center shrink-0">
                          {(m.name || m.id || "U").charAt(0).toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-extrabold text-white truncate">
                            {m.name || m.id}
                          </div>
                          <div className="text-[10px] text-emerald-300/60 truncate">
                            @{m.id}
                          </div>
                        </div>
                      </div>
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 text-[10px] font-bold">
                        <Shield className="w-3 h-3" /> Member
                      </span>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
