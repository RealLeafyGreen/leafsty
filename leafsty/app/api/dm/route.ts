import { NextResponse } from "next/server";
import { StreamChat } from "stream-chat";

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

    const apiKey = process.env.NEXT_PUBLIC_STREAM_API_KEY!;
    const apiSecret =
      process.env.STREAM_SECRET_KEY || process.env.STREAM_API_SECRET!;

        const serverClient = new (StreamChat as any)(apiKey, apiSecret);

    await serverClient.upsertUsers({
      users: {
        [me]: { id: me, name: me, role: "user" },
        [friend]: { id: friend, name: friend, role: "user" },
      },
    });

    const sorted = [me, friend].sort();
    const channelId = `dm-${sorted.join("-")}`;

    const channel = serverClient.channel("messaging", channelId, {
      members: sorted.map((user_id) => ({ user_id })),
      created_by_id: me,
    });

    await channel.create();
    await channel.addMembers({
      members: sorted.map((user_id) => ({ user_id })),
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
