import { NextResponse } from "next/server";
import { StreamClient } from "@stream-io/node-sdk";

const apiKey = process.env.NEXT_PUBLIC_STREAM_API_KEY || "";
const apiSecret =
  process.env.STREAM_API_SECRET || process.env.STREAM_SECRET || "";

export interface ServerInviteRecord {
  code: string;
  createdBy: string;
  createdAt: number;
  expiresAt: number | null;
  maxUses: number | null;
  uses: number;
}

function generateShortCode(): string {
  const chars = "abcdefghjkmnpqrstuvwxyz23456789";
  let out = "";
  for (let i = 0; i < 6; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const action = String(body?.action || "lookup");
    const rawCode = decodeURIComponent(String(body?.code || "")).trim();
    const userId = String(body?.userId || "").trim().toLowerCase();
    const serverKey = String(body?.serverKey || body?.serverId || "").trim();

    if (!apiKey || !apiSecret) {
      return NextResponse.json(
        { error: "Server credentials missing" },
        { status: 500 }
      );
    }

    const serverClient = new StreamClient(apiKey, apiSecret);
    const chat = (serverClient as any).chat;

    const chRes = await chat
      .queryChannels({
        filter_conditions: {
          type: { $in: ["messaging", "team"] },
        },
        sort: [{ created_at: -1 }],
        limit: 150,
        state: true,
      })
      .catch(() => ({ channels: [] }));

    const allChannels: any[] = Array.isArray(chRes)
      ? chRes
      : Array.isArray(chRes?.channels)
      ? chRes.channels
      : [];

    const findServerChannels = (target: string) => {
      const cleanSlug = target.toLowerCase().replace(/[^a-z0-9_-]/g, "-");
      return allChannels.filter((c: any) => {
        const data = c?.channel || c?.data || {};
        const custom = data?.custom || {};
        const cid = String(data.id || c?.id || "").toLowerCase();
        if (!cid || cid.startsWith("dm-") || cid.startsWith("gdm-")) return false;

        const srvName = String(
          data.server || custom.server || data.serverId || custom.serverId || ""
        ).trim();
        const srvSlug = srvName.toLowerCase().replace(/[^a-z0-9_-]/g, "-");
        const invites: ServerInviteRecord[] = Array.isArray(data.inviteCodes)
          ? data.inviteCodes
          : Array.isArray(custom.inviteCodes)
          ? custom.inviteCodes
          : [];

        return (
          invites.some((inv) => inv.code.toLowerCase() === target.toLowerCase()) ||
          srvName.toLowerCase() === target.toLowerCase() ||
          srvSlug === cleanSlug ||
          cid.startsWith(`srv-${cleanSlug}-`) ||
          cid.startsWith(`${cleanSlug}-`)
        );
      });
    };

    if (action === "create" || action === "list-codes" || action === "revoke") {
      if (!serverKey) {
        return NextResponse.json({ error: "Missing serverKey" }, { status: 400 });
      }
      const srvChannels = findServerChannels(serverKey);
      if (srvChannels.length === 0) {
        return NextResponse.json({ error: "Server not found" }, { status: 404 });
      }

      const primary = srvChannels[0]?.channel || srvChannels[0];
      const pType = String(primary?.type || "messaging");
      const pId = String(primary?.id || "");
      const existing: ServerInviteRecord[] = Array.isArray(primary?.inviteCodes)
        ? primary.inviteCodes
        : Array.isArray(primary?.custom?.inviteCodes)
        ? primary.custom.inviteCodes
        : [];

      if (action === "list-codes") {
        return NextResponse.json({ ok: true, invites: existing });
      }

      if (action === "revoke") {
        const nextInvites = existing.filter(
          (i) => i.code.toLowerCase() !== rawCode.toLowerCase()
        );
        await chat.updateChannelPartial({
          type: pType,
          id: pId,
          set: { inviteCodes: nextInvites, "custom.inviteCodes": nextInvites },
        });
        return NextResponse.json({ ok: true, invites: nextInvites });
      }

      const expiresHours = Number(body?.expiresHours || 0);
      const maxUsesNum = Number(body?.maxUses || 0);
      const customCode = String(body?.customCode || "")
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9-]/g, "")
        .slice(0, 20);

      const newInvite: ServerInviteRecord = {
        code: customCode || generateShortCode(),
        createdBy: userId || "member",
        createdAt: Date.now(),
        expiresAt:
          expiresHours > 0 ? Date.now() + expiresHours * 60 * 60 * 1000 : null,
        maxUses: maxUsesNum > 0 ? maxUsesNum : null,
        uses: 0,
      };

      const nextInvites = [
        newInvite,
        ...existing.filter((i) => i.code !== newInvite.code),
      ];
      await chat.updateChannelPartial({
        type: pType,
        id: pId,
        set: { inviteCodes: nextInvites, "custom.inviteCodes": nextInvites },
      });

      return NextResponse.json({ ok: true, invite: newInvite, invites: nextInvites });
    }
    if (!rawCode) {
      return NextResponse.json({ error: "Missing invite code" }, { status: 400 });
    }

    const matchingChannels = findServerChannels(rawCode);
    if (matchingChannels.length === 0) {
      return NextResponse.json(
        { error: "Invite link is invalid or this server no longer exists." },
        { status: 404 }
      );
    }

    const primary = matchingChannels[0]?.channel || matchingChannels[0];
    const primaryCustom = primary?.custom || {};
    const inviteList: ServerInviteRecord[] = Array.isArray(primary?.inviteCodes)
      ? primary.inviteCodes
      : Array.isArray(primaryCustom?.inviteCodes)
      ? primaryCustom.inviteCodes
      : [];

    const matchedInvite = inviteList.find(
      (i) => i.code.toLowerCase() === rawCode.toLowerCase()
    );

    if (matchedInvite) {
      if (matchedInvite.expiresAt && Date.now() > matchedInvite.expiresAt) {
        return NextResponse.json(
          { error: "This invite link has expired." },
          { status: 410 }
        );
      }
      if (
        matchedInvite.maxUses !== null &&
        matchedInvite.uses >= matchedInvite.maxUses
      ) {
        return NextResponse.json(
          { error: "This invite link has reached its maximum uses." },
          { status: 410 }
        );
      }
    }

    const serverName =
      primary?.server ||
      primaryCustom?.server ||
      primary?.serverId ||
      primaryCustom?.serverId ||
      rawCode;
    const serverIcon =
      primary?.serverImage || primary?.image || primaryCustom?.image || "";

    const memberSet = new Set<string>();
    for (const c of matchingChannels) {
      const members = c?.members || [];
      if (Array.isArray(members)) {
        for (const m of members) {
          const uid = String(m?.user_id || m?.user?.id || "");
          if (uid) memberSet.add(uid);
        }
      }
    }

    if (action === "lookup") {
      return NextResponse.json({
        ok: true,
        server: {
          name: serverName,
          image: serverIcon,
          channelCount: matchingChannels.length,
          memberCount: memberSet.size,
        },
      });
    }

    if (action === "join") {
      if (!userId) {
        return NextResponse.json(
          { error: "You must be signed in to join a server." },
          { status: 401 }
        );
      }

      for (const c of matchingChannels) {
        const data = c?.channel || c?.data || {};
        const cid = String(data.id || c?.id || "");
        const ctype = String(data.type || c?.type || "messaging");
        if (!cid) continue;
        const ch = chat.channel(ctype, cid);
        await ch.addMembers([userId]).catch(() => {});
      }

      if (matchedInvite) {
        const updatedInvites = inviteList.map((i) =>
          i.code.toLowerCase() === matchedInvite.code.toLowerCase()
            ? { ...i, uses: i.uses + 1 }
            : i
        );
        await chat
          .updateChannelPartial({
            type: String(primary?.type || "messaging"),
            id: String(primary?.id || ""),
            set: {
              inviteCodes: updatedInvites,
              "custom.inviteCodes": updatedInvites,
            },
          })
          .catch(() => {});
      }

      return NextResponse.json({
        ok: true,
        joined: true,
        serverName,
        defaultChannelId:
          matchingChannels[0]?.channel?.id || matchingChannels[0]?.id,
      });
    }

    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Invite lookup failed" },
      { status: 500 }
    );
  }
}