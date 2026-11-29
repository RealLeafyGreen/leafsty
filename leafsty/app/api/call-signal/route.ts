import { NextResponse } from "next/server";
import { StreamClient } from "@stream-io/node-sdk";

const apiKey = process.env.NEXT_PUBLIC_STREAM_API_KEY || "";
const apiSecret = process.env.STREAM_API_SECRET || "";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { channelType = "messaging", channelId, userId, payload } = body || {};

    if (!channelId || !userId || !payload) {
      return NextResponse.json({ error: "Missing fields" }, { status: 400 });
    }

    const serverClient = new StreamClient(apiKey, apiSecret);
    const ch = (serverClient.chat as any).channel(
      String(channelType),
      String(channelId)
    );

    await ch.sendEvent({
      event: {
        type: "leafsty_webrtc",
        user_id: String(userId),
        data: payload,
      },
    });

    return NextResponse.json({ ok: true });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Signal failed" },
      { status: 500 }
    );
  }
}
