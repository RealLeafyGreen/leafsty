import { NextRequest, NextResponse } from "next/server";
import { StreamClient } from "@stream-io/node-sdk";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const action = String(body?.action || "list");

    const apiKey =
      process.env.NEXT_PUBLIC_STREAM_API_KEY || process.env.STREAM_API_KEY;
    const apiSecret =
      process.env.STREAM_API_SECRET || process.env.STREAM_SECRET_KEY;

    if (!apiKey || !apiSecret) {
      return NextResponse.json(
        { error: "Stream credentials missing on server" },
        { status: 500 }
      );
    }

    const serverClient = new StreamClient(apiKey, apiSecret);

    if (action === "accept") {
      const cType = String(body?.channelType || "messaging");
      const cId = String(body?.channelId || body?.id || "");
      if (!cId) {
        return NextResponse.json(
          { error: "Missing channelId" },
          { status: 400 }
        );
      }
      const ch = (serverClient as any).chat.channel(cType, cId);
      await ch.updatePartial({
        set: {
          invite_status: "accepted",
          accepted_by: String(body?.userId || ""),
        },
      });
      return NextResponse.json({ ok: true });
    }

       if (action === "create") {
      const cType = String(body?.channelType || body?.type || "messaging");
      const cId = String(body?.channelId || body?.id || "");
      const creatorId = String(body?.userId || "").trim().toLowerCase();
      const rawMembers: string[] = Array.isArray(body?.members)
        ? body.members.map((m: any) => String(m).trim().toLowerCase()).filter(Boolean)
        : [];
      if (creatorId && !rawMembers.includes(creatorId)) {
        rawMembers.push(creatorId);
      }
      const srv = String(body?.serverId || body?.server || "").trim();
      const srvImage = String(body?.image || body?.serverImage || "").trim();

      if (!cId || !creatorId) {
        return NextResponse.json(
          { error: "Missing channelId or userId" },
          { status: 400 }
        );
      }

      // Ensure creator exists on Stream
      await serverClient.upsertUsers([
        { id: creatorId, name: creatorId, role: "user" },
      ]);

      const customData: Record<string, any> = {
        ...(body?.name ? { name: body.name } : {}),
        ...(srv ? { serverId: srv, server: srv } : {}),
        ...(srvImage ? { image: srvImage } : {}),
        ...(cType === "messaging" && !srv
          ? { invite_status: "pending", invited_by: creatorId }
          : {}),
      };

      const ch = (serverClient as any).chat.channel(cType, cId);
      await ch.getOrCreate({
        data: {
          created_by_id: creatorId,
          members: rawMembers.map((user_id) => ({ user_id })),
          ...customData,
          custom: customData,
        },
      });

      return NextResponse.json({ ok: true, id: cId });
    }

    const userId = String(body?.userId || "");
    if (!userId) {
      return NextResponse.json({ error: "Missing userId" }, { status: 400 });
    }

    const response = await (serverClient as any).chat.queryChannels({
      filter_conditions: {
        type: "messaging",
        members: { $in: [userId] },
      },
      sort: [{ last_message_at: -1 }, { updated_at: -1 }],
      limit: 50,
      state: true,
    });
    const list = Array.isArray(response)
      ? response
      : response?.channels || [];

    // Collect every unique member ID across all channels so we can hydrate full names & avatars immediately
    const allMemberIds = new Set<string>();
    for (const item of list) {
      const ch = item?.channel || item;
      const membersList = Array.isArray(item?.members)
        ? item.members
        : Object.values(ch?.state?.members || item?.state?.members || {});
      for (const m of membersList as any[]) {
        const uid = String(m?.user_id || m?.user?.id || "");
        if (uid) allMemberIds.add(uid);
      }
    }

    const hydratedUsers = new Map<string, any>();
    if (allMemberIds.size > 0) {
      try {
        const usersRes = await (serverClient as any).queryUsers({
          payload: {
            filter_conditions: { id: { $in: Array.from(allMemberIds) } },
            limit: Math.min(allMemberIds.size, 100),
          },
        });
        for (const u of usersRes?.users || []) {
          if (u?.id) hydratedUsers.set(String(u.id), u);
        }
      } catch {}
    }

    const serialized = list.map((item: any) => {
      const ch = item?.channel || item;
      const membersList = Array.isArray(item?.members)
        ? item.members
        : Object.values(ch?.state?.members || item?.state?.members || {});

      const membersMap: Record<string, any> = {};
      for (const m of membersList as any[]) {
        const uid = String(m?.user_id || m?.user?.id || "");
        if (uid) {
          const fullUser = hydratedUsers.get(uid) || m?.user || { id: uid };
          membersMap[uid] = {
            user_id: uid,
            user: {
              id: uid,
              name: fullUser?.name || m?.user?.name || uid,
              image: fullUser?.image || m?.user?.image || "",
              status: fullUser?.status || "",
              presence_status: fullUser?.presence_status || "",
              online: Boolean(fullUser?.online ?? m?.user?.online),
            },
          };
        }
      }

      return {
        id: ch?.id,
        type: ch?.type || "messaging",
        channel: ch || {},
        members: membersMap,
      };
    });

    return NextResponse.json({ channels: serialized });
  } catch (err: any) {
    console.error("POST /api/channel error:", err);
    return NextResponse.json(
      { error: err?.message || "Channel request failed" },
      { status: 500 }
    );
  }
}