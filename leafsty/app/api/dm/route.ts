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

    // Ensure both users exist on Stream
    await serverClient.upsertUsers([
      { id: me, name: me, role: "user" },
      { id: friend, name: friend, role: "user" },
    ]);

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
