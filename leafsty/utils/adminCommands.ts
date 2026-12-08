import {
  ADMIN_USER_IDS,
  isLeafstyAdmin as checkModOrAdmin,
  registerRuntimeMods,
} from "@/lib/admins";

export function isLeafstyAdmin(
  userId: string,
  userRole?: string,
  extraNames: string[] = [],
  userObj?: any
): boolean {
  if (userRole === "admin" || userRole === "owner") return true;
  if (checkModOrAdmin(userId, userObj)) return true;

  const candidates = [userId, ...extraNames]
    .map((v) => String(v || "").trim().toLowerCase())
    .filter(Boolean);

  return candidates.some(
    (clean) =>
      ADMIN_USER_IDS.has(clean) ||
      clean.startsWith("leafygreen") ||
      clean.startsWith("realleafygreen") ||
      clean.startsWith("jomkos")
  );
}

export const ADMIN_SLASH_COMMANDS = [
  {
    cmd: "/mod",
    usage: "/mod username",
    desc: "Admin: Promote a user to Leafsty Moderator live",
    template: "/mod ",
    adminOnly: true,
  },
  {
    cmd: "/unmod",
    usage: "/unmod username",
    desc: "Admin: Remove Leafsty Moderator permissions from a user",
    template: "/unmod ",
    adminOnly: true,
  },
  {
    cmd: "/clear",
    usage: "/clear [count]",
    desc: "Admin: Clear recent messages in this room (default 20)",
    template: "/clear 20",
    adminOnly: true,
  },
  {
    cmd: "/announce",
    usage: "/announce Your message here",
    desc: "Admin: Post a highlighted room announcement",
    template: "/announce ",
    adminOnly: true,
  },
  {
    cmd: "/kick",
    usage: "/kick username",
    desc: "Admin: Remove a member from this room",
    template: "/kick ",
    adminOnly: true,
  },
  {
    cmd: "/ban",
    usage: "/ban username [10m|2h|7d] [reason]",
    desc: "Ban a user from Leafsty (optional duration + reason)",
    template: "/ban ",
    adminOnly: true,
  },
  {
    cmd: "/unban",
    usage: "/unban username",
    desc: "Admin: Unban a user from this room",
    template: "/unban ",
    adminOnly: true,
  },
];

export async function executeAdminCommand(params: {
  rawText: string;
  channel: any;
  client: any;
  currentUserId: string;
  sendAnnouncement: (text: string) => Promise<void>;
}): Promise<{ handled: boolean; error?: string }> {
  const { rawText, channel, client, currentUserId, sendAnnouncement } = params;
  const trimmed = rawText.trim();
  const [cmdRaw, ...restParts] = trimmed.split(/\s+/);
  const cmd = cmdRaw.toLowerCase();
  const argText = restParts.join(" ").trim();

  const adminCmd = ADMIN_SLASH_COMMANDS.find((c) => c.cmd === cmd);
  if (!adminCmd) return { handled: false };

  const userRole = String((client?.user as any)?.role || "");
  const userName = String((client?.user as any)?.name || "");
  if (!isLeafstyAdmin(currentUserId, userRole, [userName], client?.user)) {
    return {
      handled: true,
      error: `Permission denied for "${currentUserId}": ${cmd} is restricted to Leafsty admins/mods.`,
    };
  }

  // Handle /mod and /unmod directly via /api/moderation
  if (cmd === "/mod" || cmd === "/unmod") {
    const targetUser = argText.split(/\s+/)[0]?.replace(/^@+/, "").toLowerCase();
    if (!targetUser) {
      return {
        handled: true,
        error: `Usage: ${cmd} @username`,
      };
    }

    try {
      const res = await fetch("/api/moderation", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: cmd === "/mod" ? "mod" : "unmod",
          userId: currentUserId,
          targetUserId: targetUser,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        return { handled: true, error: data?.error || `Failed to run ${cmd}` };
      }

      // Refresh runtime mod list
      const listRes = await fetch("/api/moderation", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "list-mods" }),
      }).catch(() => null);
      const listData = await listRes?.json().catch(() => ({}));
      if (Array.isArray(listData?.mods)) {
        registerRuntimeMods(listData.mods);
      }

      await sendAnnouncement(
        cmd === "/mod"
          ? `🛡️ **@${targetUser}** has been promoted to **Leafsty Moderator**!`
          : `🛡️ **@${targetUser}** is no longer a Leafsty Moderator.`
      );
      return { handled: true };
    } catch (err: any) {
      return { handled: true, error: err?.message || `Failed to run ${cmd}` };
    }
  }

  try {
    const res = await fetch("/api/admin", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        command: cmd,
        argText,
        userId: currentUserId,
        userName,
        channelType: channel?.type || "messaging",
        channelId: channel?.id || channel?.cid?.split(":")[1],
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return { handled: true, error: data?.error || `Failed to run ${cmd}` };
    }
    return { handled: true };
  } catch (err: any) {
    return { handled: true, error: err?.message || `Failed to run ${cmd}` };
  }
}
