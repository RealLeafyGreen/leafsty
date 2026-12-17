import { NextResponse } from "next/server";
import { StreamClient } from "@stream-io/node-sdk";

const apiKey = process.env.NEXT_PUBLIC_STREAM_API_KEY || "";
const apiSecret = process.env.STREAM_API_SECRET || "";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const action = String(body?.action || "lookup");
    const rawCode = decodeURIComponent(String(body?.code || "")).trim();
    const userId = String(body?.userId || "").trim().toLowerCase();

    if (!rawCode) {
      return NextResponse.json({ error: "Missing invite code" }, { status: 400 });
    }

    const serverClient =
      apiKey && apiSecret ? new StreamClient(apiKey, apiSecret) : null;

    if (!serverClient) {
      return NextResponse.json(
        { error: "Server client unavailable" },
        { status: 500 }
      );
    }

    const chat = (serverClient as any).chat;
    const cleanSlug = rawCode.toLowerCase().replace(/[^a-z0-9_-]/g, "-");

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

    const matchingChannels = allChannels.filter((c: any) => {
      const data = c?.channel || c?.data || {};
      const cid = String(data.id || c?.id || "").toLowerCase();
      if (!cid || cid.startsWith("dm-") || cid.startsWith("gdm-")) return false;

      const srvName = String(data.server || data.serverId || "").trim();
      const srvSlug = srvName.toLowerCase().replace(/[^a-z0-9_-]/g, "-");
      const invCode = String(data.inviteCode || "").trim();

      return (
        (invCode && invCode.toLowerCase() === rawCode.toLowerCase()) ||
        srvName.toLowerCase() === rawCode.toLowerCase() ||
        srvSlug === cleanSlug ||
        cid.startsWith(`${cleanSlug}-`)
      );
    });

    if (matchingChannels.length === 0) {
      return NextResponse.json(
        { error: "Invite link is invalid or this server no longer exists." },
        { status: 404 }
      );
    }

    const firstData =
      matchingChannels[0]?.channel || matchingChannels[0]?.data || {};
    const serverName =
      firstData.server || firstData.serverId || rawCode;
    const serverIcon = firstData.serverImage || firstData.image || "";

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
        const ctype = String(data.type || c?.type || "team");
        if (!cid) continue;
        const ch = chat.channel(ctype, cid);
        await ch.addMembers([userId]).catch(() => {});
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
