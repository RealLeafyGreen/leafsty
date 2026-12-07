import { NextResponse } from "next/server";
import { StreamClient } from "@stream-io/node-sdk";
import { isLeafstyAdmin } from "../../../lib/admins";

const apiKey = process.env.NEXT_PUBLIC_STREAM_API_KEY || "";
const apiSecret = process.env.STREAM_API_SECRET || "";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const action = String(body?.action || "");
    const userId = String(body?.userId || "").trim().toLowerCase();
    const targetUserId = String(body?.targetUserId || "").trim().toLowerCase();

    if (!userId || !targetUserId) {
      return NextResponse.json(
        { error: "Missing userId or targetUserId" },
        { status: 400 }
      );
    }

    const serverClient =
      apiKey && apiSecret ? new StreamClient(apiKey, apiSecret) : null;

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
        const isAdmin = isLeafstyAdmin(userId);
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
      const isAdmin = isLeafstyAdmin(userId);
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
