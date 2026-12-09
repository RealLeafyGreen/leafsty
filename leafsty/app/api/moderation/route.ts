import { NextResponse } from "next/server";
import { StreamClient } from "@stream-io/node-sdk";
import { isLeafstyAdmin, LEAFSTY_ADMIN_IDS } from "../../../lib/admins";

const apiKey = process.env.NEXT_PUBLIC_STREAM_API_KEY || "";
const apiSecret = process.env.STREAM_API_SECRET || "";

async function checkServerAdminOrMod(
  serverClient: StreamClient | null,
  userId: string
): Promise<boolean> {
  const clean = userId.trim().toLowerCase();
  if (isLeafstyAdmin(clean)) return true;
  if (!serverClient || !clean) return false;
  try {
    const q = await serverClient.queryUsers({
      payload: { filter_conditions: { id: clean } },
    });
    const u: any = q?.users?.[0];
    return Boolean(u?.custom?.isMod || u?.isMod);
  } catch {
    return false;
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const action = String(body?.action || "");
    const userId = String(body?.userId || "").trim().toLowerCase();
    const targetUserId = String(body?.targetUserId || "")
      .replace(/^@+/, "")
      .trim()
      .toLowerCase();

    const serverClient =
      apiKey && apiSecret ? new StreamClient(apiKey, apiSecret) : null;

    if (action === "list-mods") {
      if (!serverClient) {
        return NextResponse.json({
          mods: Array.from(LEAFSTY_ADMIN_IDS),
        });
      }
      const q = await serverClient
      .queryUsers({ payload: { filter_conditions: {}, limit: 100 } })
      .catch(() => ({ users: [] }));
      const dynamicMods = (q?.users || [])
        .filter((u: any) => Boolean(u?.custom?.isMod || u?.isMod))
        .map((u: any) => String(u.id).toLowerCase());
      return NextResponse.json({
        ok: true,
        mods: Array.from(new Set([...LEAFSTY_ADMIN_IDS, ...dynamicMods])),
      });
    }

    if (!userId || !targetUserId) {
      return NextResponse.json(
        { error: "Missing userId or targetUserId" },
        { status: 400 }
      );
    }

    if (action === "mod" || action === "unmod") {
      const canPromote = await checkServerAdminOrMod(serverClient, userId);
      if (!canPromote) {
        return NextResponse.json(
          { error: "Only Leafsty admins/mods can promote or demote moderators." },
          { status: 403 }
        );
      }
      if (action === "unmod" && LEAFSTY_ADMIN_IDS.has(targetUserId)) {
        return NextResponse.json(
          { error: "Cannot demote a core Leafsty owner." },
          { status: 400 }
        );
      }
      if (!serverClient) {
        return NextResponse.json(
          { error: "Server client unavailable" },
          { status: 500 }
        );
      }

      const q = await serverClient.queryUsers({
        payload: { filter_conditions: { id: targetUserId } },
      });
      const existing: any = q?.users?.[0];
      if (!existing) {
        return NextResponse.json(
          { error: `User "@${targetUserId}" not found.` },
          { status: 404 }
        );
      }

      const nextIsMod = action === "mod";
      await serverClient.upsertUsers([
        {
          id: targetUserId,
          custom: {
            ...(existing.custom || {}),
            isMod: nextIsMod,
          },
        },
      ]);

      return NextResponse.json({
        ok: true,
        targetUserId,
        isMod: nextIsMod,
      });
    }

    if (action === "block" || action === "unblock") {
      return NextResponse.json({
        ok: true,
        action,
        userId,
        targetUserId,
      });
    }

    if (action === "report") {
      const reason = String(body?.reason || "Inappropriate behavior").slice(0, 300);
      const details = String(body?.details || "").slice(0, 1000);
      console.warn("[LEAFSTY USER REPORT]", {
        reportedBy: userId,
        targetUserId,
        reason,
        details,
        timestamp: new Date().toISOString(),
      });
      return NextResponse.json({ ok: true, reported: true });
    }

    if (action === "delete-message") {
      const messageId = String(body?.messageId || "").trim();
      const senderId = String(body?.senderId || "").trim().toLowerCase();
      if (!messageId) {
        return NextResponse.json(
          { error: "Missing messageId" },
          { status: 400 }
        );
      }

      const isOwner = Boolean(senderId) && userId === senderId;
      const isAdmin = await checkServerAdminOrMod(serverClient, userId);
      if (!isOwner && !isAdmin) {
        return NextResponse.json(
          { error: "Not authorized to delete this message" },
          { status: 403 }
        );
      }

      if (serverClient) {
        await (serverClient as any).chat
          .deleteMessage({ id: messageId, hard: true })
          .catch(() => {});
      }

      return NextResponse.json({ ok: true, deletedMessageId: messageId });
    }

    if (action === "delete-user") {
      const isSelf = userId === targetUserId;
      const isAdmin = await checkServerAdminOrMod(serverClient, userId);
      if (!isSelf && !isAdmin) {
        return NextResponse.json(
          { error: "Not authorized to delete this user" },
          { status: 403 }
        );
      }

      if (serverClient) {
        await (serverClient as any)
          .deleteUsers({
            user_ids: [targetUserId],
            user: "hard",
            messages: "hard",
          })
          .catch(() => {});
      }

      return NextResponse.json({ ok: true, deletedUserId: targetUserId });
    }

    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Moderation request failed" },
      { status: 500 }
    );
  }
}
