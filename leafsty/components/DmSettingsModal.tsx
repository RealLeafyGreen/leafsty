"use client";

import React, { useEffect, useRef, useState } from "react";
import { uploadFileToVercelBlob } from "@/lib/blobUpload";
import {
  X,
  Users,
  UserPlus,
  Bell,
  BellOff,
  LogOut,
  Trash2,
  Check,
  ShieldCheck,
  UserMinus,
  Plus,
} from "lucide-react";
import { leafstyConfirm } from "./LeafstyDialog";

interface DmSettingsModalProps {
  isOpen: boolean;
  channel: any;
  isGroupDm: boolean;
  currentUserId: string;
  onClose: () => void;
  onLeaveOrCloseChannel?: () => void;
}

export default function DmSettingsModal({
  isOpen,
  channel,
  isGroupDm,
  currentUserId,
  onClose,
  onLeaveOrCloseChannel,
}: DmSettingsModalProps) {
  const [groupName, setGroupName] = useState("");
  const [savingName, setSavingName] = useState(false);

  const [groupImage, setGroupImage] = useState("");
  const [savingImage, setSavingImage] = useState(false);
  const groupIconInputRef = useRef<HTMLInputElement | null>(null);

  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [errorText, setErrorText] = useState<string | null>(null);

  const [addUsername, setAddUsername] = useState("");
  const [addingMember, setAddingMember] = useState(false);

  const [isMuted, setIsMuted] = useState(false);

  const channelId = String(channel?.id || "");
  const membersObj = channel?.state?.members || {};
  const [membersList, setMembersList] = useState<any[]>([]);

  useEffect(() => {
    if (!isOpen || !channel) return;
    setGroupName(String(channel.data?.name || ""));
    setGroupImage(String(channel.data?.image || ""));
    setMembersList(
      channel?.state?.members ? Object.values(channel.state.members) : []
    );
    setAddUsername("");
    setErrorText(null);
    setSavedNotice(null);

    try {
      const mutedMap = JSON.parse(
        localStorage.getItem("leafsty_muted_channels") || "{}"
      );
      setIsMuted(Boolean(mutedMap[channelId]));
    } catch {
      setIsMuted(false);
    }
  }, [isOpen, channel, channelId]);

  if (!isOpen || !channel) return null;

  const flashNotice = (msg: string) => {
    setSavedNotice(msg);
    setTimeout(() => setSavedNotice(null), 2500);
  };

  const handleGroupIconFile = async (file?: File) => {
    if (!file || !file.type.startsWith("image/")) return;
    setSavingImage(true);
    setErrorText(null);
    try {
      const url = await uploadFileToVercelBlob(file);
      setGroupImage(url);
      flashNotice("Icon uploaded! Click Save to apply.");
    } catch (err: any) {
      setErrorText(err?.message || "Could not upload group icon");
    } finally {
      setSavingImage(false);
    }
  };

  const handleSaveGroupImage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isGroupDm) return;
    setSavingImage(true);
    setErrorText(null);
    try {
      const nextImg = groupImage.trim();
      const res = await fetch("/api/channel", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "update",
          channelType: channel.type || "messaging",
          channelId: channel.id,
          image: nextImg,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || "Could not update group icon");
      if (channel.data) channel.data.image = nextImg;
      window.dispatchEvent(new Event("leafsty:channels-updated"));
      flashNotice("Group icon updated!");
    } catch (err: any) {
      setErrorText(err?.message || "Could not update group icon");
    } finally {
      setSavingImage(false);
    }
  };

  const handleSaveGroupName = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = groupName.trim();
    if (!trimmed || !isGroupDm) return;
    setSavingName(true);
    setErrorText(null);
    try {
      const res = await fetch("/api/channel", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "update",
          channelType: channel.type || "messaging",
          channelId: channel.id,
          name: trimmed,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || "Could not update group name");
      if (channel.data) channel.data.name = trimmed;
      window.dispatchEvent(new Event("leafsty:channels-updated"));
      flashNotice("Group name updated!");
    } catch (err: any) {
      setErrorText(err?.message || "Could not update group name");
    } finally {
      setSavingName(false);
    }
  };

  const handleAddMember = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = addUsername
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_-]/g, "");
    if (!clean || !isGroupDm) return;
    setAddingMember(true);
    setErrorText(null);
    try {
      const res = await fetch("/api/channel", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "add-members",
          channelType: channel.type || "messaging",
          channelId: channel.id,
          members: [clean],
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || `Could not add @${clean}`);

      if (Array.isArray(data?.members)) {
        setMembersList(data.members);
      } else {
        setMembersList((prev) => [
          ...prev,
          { user_id: clean, user: { id: clean, name: clean } },
        ]);
      }
      setAddUsername("");
      window.dispatchEvent(new Event("leafsty:channels-updated"));
      flashNotice(`Added @${clean} to the group!`);
    } catch (err: any) {
      setErrorText(err?.message || `Could not add @${clean}`);
    } finally {
      setAddingMember(false);
    }
  };

  const handleRemoveMember = async (targetId: string) => {
    if (!targetId || targetId === currentUserId) return;
    const ok = await leafstyConfirm({
      title: "Remove Member",
      danger: true,
      confirmLabel: "Remove",
      message: `Remove @${targetId} from this Group DM?`,
    });
    if (!ok) return;
    try {
      const res = await fetch("/api/channel", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "remove-member",
          channelType: channel.type || "messaging",
          channelId: channel.id,
          targetUserId: targetId,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || "Could not remove member");

      if (Array.isArray(data?.members)) {
        setMembersList(data.members);
      } else {
        setMembersList((prev) =>
          prev.filter(
            (m: any) =>
              String(m?.user?.id || m?.user_id || "").toLowerCase() !==
              targetId.toLowerCase()
          )
        );
      }
      window.dispatchEvent(new Event("leafsty:channels-updated"));
      flashNotice(`Removed @${targetId}`);
    } catch (err: any) {
      setErrorText(err?.message || "Could not remove member");
    }
  };

  const handleToggleMute = () => {
    const next = !isMuted;
    setIsMuted(next);
    try {
      const mutedMap = JSON.parse(
        localStorage.getItem("leafsty_muted_channels") || "{}"
      );
      if (next) mutedMap[channelId] = true;
      else delete mutedMap[channelId];
      localStorage.setItem("leafsty_muted_channels", JSON.stringify(mutedMap));
      window.dispatchEvent(new Event("leafsty:channels-updated"));
    } catch {}
    flashNotice(
      next ? "Notifications muted for this chat" : "Notifications unmuted"
    );
  };

  const handleLeaveOrHide = async () => {
    const ok = await leafstyConfirm({
      title: isGroupDm ? "Leave Group DM" : "Close Conversation",
      danger: true,
      confirmLabel: isGroupDm ? "Leave Group" : "Close DM",
      message: isGroupDm
        ? "Are you sure you want to leave this Group DM? Someone in the group will need to re-add you to return."
        : "Hide this DM from your sidebar? You can reopen it anytime by messaging them again.",
    });
    if (!ok) return;

    try {
      if (isGroupDm) {
        await channel.removeMembers?.([currentUserId]).catch(async () => {
          await channel.hide?.();
        });
      } else {
        await channel.hide?.();
      }
    } catch {}

    window.dispatchEvent(new Event("leafsty:channels-updated"));
    onClose();
    onLeaveOrCloseChannel?.();
  };
  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-3xl bg-[#081914] border border-emerald-500/25 shadow-2xl overflow-hidden text-emerald-50 flex flex-col max-h-[88vh]"
      >
        <div className="px-6 py-4 border-b border-emerald-500/15 bg-[#061410] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/15 border border-emerald-400/30 text-emerald-300 flex items-center justify-center overflow-hidden">
              {isGroupDm && groupImage ? (
                <img
                  src={groupImage}
                  alt="Group Icon"
                  className="w-full h-full object-cover"
                />
              ) : isGroupDm ? (
                <Users className="w-4 h-4" />
              ) : (
                <ShieldCheck className="w-4 h-4" />
              )}
            </div>
            <div>
              <h2 className="text-sm font-extrabold text-white">
                {isGroupDm ? "Group DM Settings" : "Direct Message Settings"}
              </h2>
              <p className="text-[11px] text-emerald-300/70">
                {isGroupDm
                  ? `${membersList.length} Members · End-to-End Encrypted`
                  : "Private End-to-End Encrypted Conversation"}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-[#0d261e] border border-emerald-500/25 flex items-center justify-center text-emerald-200 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-5">
          {savedNotice && (
            <div className="px-3.5 py-2 rounded-xl bg-emerald-500/20 border border-emerald-400/40 text-xs font-bold text-emerald-200 flex items-center gap-2">
              <Check className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>{savedNotice}</span>
            </div>
          )}

          {errorText && (
            <div className="px-3.5 py-2 rounded-xl bg-red-500/15 border border-red-500/30 text-xs text-red-300">
              {errorText}
            </div>
          )}

          {isGroupDm && (
            <form onSubmit={handleSaveGroupImage} className="space-y-2">
              <label className="block text-[11px] font-extrabold uppercase tracking-wider text-emerald-400/80">
                Group Icon / Avatar
              </label>
              <div className="flex items-center gap-2.5">
                <div className="w-11 h-11 rounded-2xl bg-emerald-500/20 border border-emerald-400/35 text-emerald-300 flex items-center justify-center overflow-hidden shrink-0">
                  {groupImage ? (
                    <img
                      src={groupImage}
                      alt="Preview"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <Users className="w-5 h-5" />
                  )}
                </div>
                <input
                  ref={groupIconInputRef}
                  type="file"
                  accept="image/*"
                  onChange={(e) => {
                    handleGroupIconFile(e.target.files?.[0]);
                    e.target.value = "";
                  }}
                  className="hidden"
                />
                <input
                  type="text"
                  value={groupImage}
                  onChange={(e) => setGroupImage(e.target.value)}
                  placeholder="Image URL or click +"
                  className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-[#0d261e] border border-emerald-500/25 text-xs text-white focus:outline-none focus:border-emerald-400"
                />
                <button
                  type="button"
                  onClick={() => groupIconInputRef.current?.click()}
                  title="Upload Image or GIF"
                  className="p-2 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/30 text-emerald-200 cursor-pointer shrink-0"
                >
                  <Plus className="w-4 h-4" />
                </button>
                <button
                  type="submit"
                  disabled={savingImage}
                  className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-extrabold cursor-pointer shrink-0"
                >
                  {savingImage ? "..." : "Save"}
                </button>
              </div>
            </form>
          )}

          {isGroupDm && (
            <form onSubmit={handleSaveGroupName} className="space-y-2">
              <label className="block text-[11px] font-extrabold uppercase tracking-wider text-emerald-400/80">
                Group Name
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={groupName}
                  onChange={(e) => setGroupName(e.target.value)}
                  placeholder="Enter group name..."
                  className="flex-1 px-3.5 py-2 rounded-xl bg-[#0d261e] border border-emerald-500/25 text-xs text-white focus:outline-none focus:border-emerald-400"
                />
                <button
                  type="submit"
                  disabled={savingName || !groupName.trim()}
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-extrabold cursor-pointer"
                >
                  {savingName ? "Saving..." : "Save"}
                </button>
              </div>
            </form>
          )}
          {isGroupDm && (
            <form onSubmit={handleAddMember} className="space-y-2">
              <label className="block text-[11px] font-extrabold uppercase tracking-wider text-emerald-400/80">
                Invite Member to Group
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={addUsername}
                  onChange={(e) => setAddUsername(e.target.value)}
                  placeholder="Enter username (e.g. leafygreen)"
                  className="flex-1 px-3.5 py-2 rounded-xl bg-[#0d261e] border border-emerald-500/25 text-xs text-white focus:outline-none focus:border-emerald-400"
                />
                <button
                  type="submit"
                  disabled={addingMember || !addUsername.trim()}
                  className="px-3.5 py-2 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/30 text-emerald-200 text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>{addingMember ? "Adding..." : "Add"}</span>
                </button>
              </div>
            </form>
          )}

          {isGroupDm && (
            <div className="space-y-2">
              <div className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-400/80">
                Members ({membersList.length})
              </div>
              <div className="max-h-40 overflow-y-auto space-y-1.5 pr-1">
                {membersList.map((m: any, idx: number) => {
                  const u = m?.user || {};
                  const uid = String(u.id || m?.user_id || "");
                  const name = u.displayName || u.name || uid || "Member";
                  const isMe =
                    uid.toLowerCase() === currentUserId.toLowerCase();

                  return (
                    <div
                      key={uid || idx}
                      className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#0d261e] border border-emerald-500/15"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-7 h-7 rounded-full bg-emerald-600 text-white font-extrabold text-xs flex items-center justify-center overflow-hidden shrink-0">
                          {u.image ? (
                            <img
                              src={u.image}
                              alt={name}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            name.charAt(0).toUpperCase()
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-white truncate">
                            {name}{" "}
                            {isMe && (
                              <span className="text-emerald-400">(You)</span>
                            )}
                          </div>
                          <div className="text-[10px] text-emerald-300/65 truncate">
                            @{uid}
                          </div>
                        </div>
                      </div>

                      {!isMe && (
                        <button
                          type="button"
                          onClick={() => handleRemoveMember(uid)}
                          title={`Remove @${uid}`}
                          className="p-1.5 rounded-lg text-emerald-300/60 hover:text-red-300 hover:bg-red-500/15 cursor-pointer"
                        >
                          <UserMinus className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <div className="p-3.5 rounded-2xl bg-[#0d261e] border border-emerald-500/20 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              {isMuted ? (
                <BellOff className="w-4 h-4 text-amber-400 shrink-0" />
              ) : (
                <Bell className="w-4 h-4 text-emerald-400 shrink-0" />
              )}
              <div>
                <div className="text-xs font-extrabold text-white">
                  Mute Notifications
                </div>
                <div className="text-[11px] text-emerald-300/70">
                  Silence alerts and sounds for this conversation
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={handleToggleMute}
              className={`px-3 py-1.5 rounded-full text-xs font-extrabold cursor-pointer ${
                isMuted
                  ? "bg-amber-500 text-zinc-950"
                  : "bg-[#061410] border border-emerald-500/25 text-emerald-200"
              }`}
            >
              {isMuted ? "Muted" : "On"}
            </button>
          </div>

          <button
            type="button"
            onClick={handleLeaveOrHide}
            className="w-full py-2.5 px-4 rounded-xl bg-red-500/15 hover:bg-red-500/25 border border-red-500/30 text-red-300 text-xs font-extrabold flex items-center justify-center gap-2 cursor-pointer"
          >
            {isGroupDm ? (
              <>
                <LogOut className="w-4 h-4" />
                <span>Leave Group DM</span>
              </>
            ) : (
              <>
                <Trash2 className="w-4 h-4" />
                <span>Close & Hide DM</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
