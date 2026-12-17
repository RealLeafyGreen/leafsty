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
      await (serverClient as any).chat.updateChannelPartial({
        type: cType,
        id: cId,
        set: {
          invite_status: "accepted",
          accepted_by: String(body?.userId || ""),
        },
      });
      return NextResponse.json({ ok: true });
    }

    if (action === "update") {
      const channelType = String(body?.channelType || body?.type || "messaging");
      const channelId = String(body?.channelId || body?.id || "").trim();
      if (!channelId) {
        return NextResponse.json({ error: "Missing channelId" }, { status: 400 });
      }
      const setFields: Record<string, any> = {};
      if (typeof body?.name === "string" && body.name.trim()) {
        setFields.name = body.name.trim();
      }
      if (typeof body?.image === "string") {
        const cleanImg = body.image.trim();
        if (cleanImg.length > 4000) {
          return NextResponse.json(
            { error: "Image URL too long — upload via Vercel Blob first." },
            { status: 400 }
          );
        }
        setFields.image = cleanImg;
      }
      if (typeof body?.channelKind === "string" && body.channelKind.trim()) {
        setFields.channelKind = body.channelKind.trim();
      }
      if (typeof body?.readOnly === "boolean") {
        setFields.readOnly = body.readOnly;
      }
      if (Object.keys(setFields).length === 0) {
        return NextResponse.json({ error: "Nothing to update" }, { status: 400 });
      }

      const chat = (serverClient as any).chat;
      if (typeof chat?.updateChannelPartial === "function") {
        await chat.updateChannelPartial({
          type: channelType,
          id: channelId,
          set: setFields,
        });
      } else {
        const ch = chat.channel(channelType, channelId);
        await ch.update({ data: setFields });
      }

      return NextResponse.json({ ok: true, updated: setFields });
    }

    if (action === "add-members") {
      const channelType = String(body?.channelType || "messaging");
      const channelId = String(body?.channelId || "").trim();
      const members = Array.isArray(body?.members)
        ? body.members
            .map((m: any) => String(m).trim().toLowerCase())
            .filter(Boolean)
        : [];

      if (!channelId || members.length === 0) {
        return NextResponse.json(
          { error: "Missing channelId or members" },
          { status: 400 }
        );
      }

      const ch = (serverClient as any).chat.channel(channelType, channelId);
      await ch.update({ add_members: members });
      const q = await ch
        .queryMembers({ payload: { filter_conditions: {}, limit: 100 } })
        .catch(() => ({ members: [] }));

      return NextResponse.json({
        ok: true,
        members: Array.isArray(q?.members) ? q.members : [],
      });
    }

    if (action === "remove-member") {
      const channelType = String(body?.channelType || "messaging");
      const channelId = String(body?.channelId || "").trim();
      const targetUserId = String(body?.targetUserId || "")
        .trim()
        .toLowerCase();

      if (!channelId || !targetUserId) {
        return NextResponse.json(
          { error: "Missing channelId or targetUserId" },
          { status: 400 }
        );
      }

      const ch = (serverClient as any).chat.channel(channelType, channelId);
      await ch.update({ remove_members: [targetUserId] });
      const q = await ch
        .queryMembers({ payload: { filter_conditions: {}, limit: 100 } })
        .catch(() => ({ members: [] }));

      return NextResponse.json({
        ok: true,
        members: Array.isArray(q?.members) ? q.members : [],
      });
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
      const srvId = String(body?.serverId || body?.server || "").trim();
      const srvName = String(body?.server || body?.serverId || "").trim();
      const srvImage = String(body?.image || body?.serverImage || "").trim();
      const channelKind = String(body?.channelKind || "text").trim();
      const readOnly = Boolean(
        body?.readOnly ||
          channelKind === "announcement" ||
          channelKind === "rules"
      );

      if (!cId || !creatorId) {
        return NextResponse.json(
          { error: "Missing channelId or userId" },
          { status: 400 }
        );
      }

      await serverClient.upsertUsers([
        { id: creatorId, name: creatorId, role: "user" },
      ]);

      const customData: Record<string, any> = {
        ...(body?.name ? { name: body.name } : {}),
        ...(srvId ? { serverId: srvId, server: srvName || srvId } : {}),
        ...(srvImage ? { image: srvImage } : {}),
        channelKind,
        readOnly,
        ...(cType === "messaging" && !srvId
          ? { invite_status: "pending", invited_by: creatorId }
          : {}),
        ...(body?.visibility ? { visibility: String(body.visibility) } : {})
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
      await (serverClient as any).chat
      .updateChannelPartial({
        type: cType,
        id: cId,
        set: {
          ...customData,
          custom: customData,
        },
      })
      .catch(() => {});

      return NextResponse.json({ ok: true, id: cId });
    }
    if (action === "delete") {
      const cType = String(body?.channelType || body?.type || "messaging");
      const cId = String(body?.channelId || body?.id || "").trim();
      if (!cId) {
        return NextResponse.json(
          { error: "Missing channelId" },
          { status: 400 }
        );
      }

      const chatApi = (serverClient as any).chat;
      try {
        if (typeof chatApi.deleteChannels === "function") {
          await chatApi.deleteChannels({
            cids: [`${cType}:${cId}`],
            hard_delete: true,
          });
        } else {
          await chatApi.channel(cType, cId).delete({ hard_delete: true });
        }
      } catch {
        for (const fallbackType of ["messaging", "team"]) {
          await chatApi
            .channel(fallbackType, cId)
            .delete({ hard_delete: true })
            .catch(() => {});
        }
      }

      return NextResponse.json({ ok: true, deletedId: cId });
    }

    if (action === "purge-generals") {
      const reqUserId = String(body?.userId || "").trim().toLowerCase();
      if (!reqUserId) {
        return NextResponse.json({ error: "Missing userId" }, { status: 400 });
      }

      const chatApi = (serverClient as any).chat;
      const cidsToDelete: string[] = [];

      for (const cType of ["messaging", "team"]) {
        const res = await chatApi
          .queryChannels({
            filter_conditions: {
              type: cType,
              members: { $in: [reqUserId] },
            },
            limit: 100,
          })
          .catch(() => ({ channels: [] }));

        const items = Array.isArray(res) ? res : res?.channels || [];
        for (const item of items) {
          const ch = item?.channel || item;
          const cid = String(ch?.id || "");
          const cname = String(
            ch?.name || ch?.custom?.name || ch?.data?.name || cid
          ).toLowerCase();
          const srv = String(
            ch?.server ||
              ch?.serverId ||
              ch?.custom?.server ||
              ch?.custom?.serverId ||
              ""
          ).toLowerCase();

          if (!cid || cid.startsWith("dm-")) continue;
          if (cid === "leafsty-leafers-general") continue;
          if (
            cname.includes("general") &&
            (srv.includes("leafsty") || cid.includes("leafsty-leafers"))
          ) {
            cidsToDelete.push(`${cType}:${cid}`);
          }
        }
      }

      if (cidsToDelete.length > 0) {
        if (typeof chatApi.deleteChannels === "function") {
          await chatApi
            .deleteChannels({ cids: cidsToDelete, hard_delete: true })
            .catch(async () => {
              for (const fullCid of cidsToDelete) {
                const [t, id] = fullCid.split(":");
                await chatApi
                  .channel(t, id)
                  .delete({ hard_delete: true })
                  .catch(() => {});
              }
            });
        } else {
          for (const fullCid of cidsToDelete) {
            const [t, id] = fullCid.split(":");
            await chatApi
              .channel(t, id)
              .delete({ hard_delete: true })
              .catch(() => {});
          }
        }
      }

      return NextResponse.json({
        ok: true,
        purgedCount: cidsToDelete.length,
        purged: cidsToDelete,
      });
    }

    const userId = String(body?.userId || "");
    const filterServerId = String(body?.serverId || "").trim();
    if (!userId) {
      return NextResponse.json({ error: "Missing userId" }, { status: 400 });
    }

    const baseFilter: any = filterServerId
      ? {
          type: { $in: ["messaging", "team"] },
          $or: [
            { members: { $in: [userId] } },
            { serverId: filterServerId },
            { server: filterServerId },
            { "custom.serverId": filterServerId },
            { "custom.server": filterServerId },
          ],
        }
      : {
          type: { $in: ["messaging", "team"] },
          members: { $in: [userId] },
        };

    const response = await (serverClient as any).chat.queryChannels({
      filter_conditions: baseFilter,
      sort: [{ last_message_at: -1 }, { updated_at: -1 }],
      limit: 100,
      state: true,
    });
    const list = Array.isArray(response)
      ? response
      : response?.channels || [];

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
