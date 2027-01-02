import { NextResponse } from "next/server";
import { StreamClient } from "@stream-io/node-sdk";
import { isLeafstyAdmin, LEAFSTY_ADMIN_IDS } from "../../../lib/admins";
import { StreamChat } from "stream-chat";

const apiKey = process.env.NEXT_PUBLIC_STREAM_API_KEY || "";
const apiSecret = process.env.STREAM_API_SECRET || "";
const REPORTS_USER_ID = "system-leafsty-reports";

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

async function readStoredReports(serverClient: StreamClient | null): Promise<any[]> {
  if (!serverClient) return [];
  try {
    const rq = await serverClient.queryUsers({
      payload: { filter_conditions: { id: { $eq: REPORTS_USER_ID } }, limit: 1 },
    });
    const repUser: any = rq?.users?.[0];
    if (Array.isArray(repUser?.custom?.reports)) return repUser.custom.reports;
    if (Array.isArray(repUser?.reports)) return repUser.reports;
    return [];
  } catch {
    return [];
  }
}

async function saveStoredReports(
  serverClient: StreamClient | null,
  reports: any[]
) {
  if (!serverClient) return;
  await serverClient.upsertUsers([
    {
      id: REPORTS_USER_ID,
      name: "Leafsty Reports",
      custom: { reports: reports.slice(0, 250) },
    },
  ]);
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

    if (action === "list-reports") {
      const canView = await checkServerAdminOrMod(serverClient, userId);
      if (!canView) {
        return NextResponse.json({ error: "Not authorized" }, { status: 403 });
      }
      const reports = await readStoredReports(serverClient);
      return NextResponse.json({ ok: true, reports });
    }

    if (action === "dismiss-report") {
      const canView = await checkServerAdminOrMod(serverClient, userId);
      if (!canView) {
        return NextResponse.json({ error: "Not authorized" }, { status: 403 });
      }
      const reportId = String(body?.reportId || "").trim();
      const existing = await readStoredReports(serverClient);
      const nextReports = existing.filter((r: any) => String(r.id) !== reportId);
      await saveStoredReports(serverClient, nextReports);
      return NextResponse.json({ ok: true, reports: nextReports });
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

    if (action === "ban" || action === "unban") {
      const canBan = await checkServerAdminOrMod(serverClient, userId);
      if (!canBan) {
        return NextResponse.json(
          { error: "Only Leafsty admins/mods can ban or unban users." },
          { status: 403 }
        );
      }
      if (LEAFSTY_ADMIN_IDS.has(targetUserId)) {
        return NextResponse.json(
          { error: "Cannot ban a core Leafsty admin." },
          { status: 400 }
        );
      }
      if (!serverClient) {
        return NextResponse.json(
          { error: "Server client unavailable" },
          { status: 500 }
        );
      }

      const isBan = action === "ban";
      const reason = String(body?.reason || "Violation of Leafsty rules").slice(0, 300);

      const q = await serverClient.queryUsers({
        payload: { filter_conditions: { id: targetUserId } },
      });
      const existing: any = q?.users?.[0];
      if (existing) {
        await serverClient.upsertUsers([
          {
            id: targetUserId,
            custom: {
              ...(existing.custom || {}),
              banned: isBan,
              banReason: isBan ? reason : "",
            },
          },
        ]);
      }

      if (isBan) {
        await (serverClient as any).banUser?.({
          target_user_id: targetUserId,
          banned_by_id: userId,
          reason,
        }).catch(() => {});
      } else {
        await (serverClient as any).unbanUser?.({
          target_user_id: targetUserId,
        }).catch(() => {});
      }

      return NextResponse.json({
        ok: true,
        action,
        targetUserId,
        banned: isBan,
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
      const newReport = {
        id: `rep-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        userId,
        targetUserId,
        reason,
        details,
        createdAt: Date.now(),
      };
      const existing = await readStoredReports(serverClient);
      await saveStoredReports(serverClient, [newReport, ...existing]);
      return NextResponse.json({ ok: true, reported: true, report: newReport });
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
      const targetMsgId = String(body?.messageId || "").trim();
      if (targetMsgId && apiKey && apiSecret) {
        const chatServer = StreamChat.getInstance(apiKey, apiSecret);
        await chatServer.deleteMessage(targetMsgId, true);
      }      
    }

    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Moderation request failed" },
      { status: 500 }
    );
  }
}