import { NextResponse } from "next/server";
import { StreamClient } from "@stream-io/node-sdk";

export async function POST(req: Request) {
  try {
    const { currentUserId, targetUserId } = await req.json();
    const me = String(currentUserId || "").trim().toLowerCase();
    const friend = String(targetUserId || "").trim().toLowerCase();

    if (!me || !friend || me === friend) {
      return NextResponse.json(
        { error: "Invalid user IDs" },
        { status: 400 }
      );
    }

    const apiKey = process.env.NEXT_PUBLIC_STREAM_API_KEY;
    const apiSecret =
      process.env.STREAM_API_SECRET || process.env.STREAM_SECRET_KEY;

    if (!apiKey || !apiSecret) {
      return NextResponse.json(
        { error: "Missing Stream API credentials" },
        { status: 500 }
      );
    }

    const serverClient = new StreamClient(apiKey, apiSecret);
    
        // Only create user records if they do not already exist (never overwrite profile data)
    const existingRes = await (serverClient as any).queryUsers({
      payload: {
        filter_conditions: { id: { $in: [me, friend] } },
        limit: 2,
      },
    });
    const existingIds = new Set(
      (existingRes?.users || []).map((u: any) => String(u?.id || "").toLowerCase())
    );
    const missingUsers = [me, friend]
      .filter((uid) => !existingIds.has(uid))
      .map((uid) => ({ id: uid, name: uid, role: "user" }));

    if (missingUsers.length > 0) {
      await serverClient.upsertUsers(missingUsers);
    }


    const sorted = [me, friend].sort();
    const channelId = `dm-${sorted.join("-")}`;

    // Create/fetch the DM channel via @stream-io/node-sdk chat client
    const channel = serverClient.chat.channel("messaging", channelId);
    await channel.getOrCreate({
      data: {
        created_by_id: me,
        members: sorted.map((user_id) => ({ user_id })),
      },
    });

    return NextResponse.json({ ok: true, channelId });
  } catch (err: any) {
    console.error("Create DM error:", err);
    return NextResponse.json(
      { error: err?.message || "Failed to create DM" },
      { status: 500 }
    );
  }
}
