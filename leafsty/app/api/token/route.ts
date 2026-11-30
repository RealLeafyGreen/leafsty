import { NextResponse } from "next/server";
import { StreamChat } from "stream-chat";

async function issueChatToken(rawId: string, rawName?: string) {
  const apiKey = process.env.NEXT_PUBLIC_STREAM_API_KEY;
  const apiSecret = process.env.STREAM_API_SECRET;
  if (!apiKey || !apiSecret) {
    return NextResponse.json(
      { error: "Missing Stream API credentials" },
      { status: 500 }
    );
  }

  const userId = String(rawId || "").trim().toLowerCase();
  if (!userId) {
    return NextResponse.json({ error: "userId is required" }, { status: 400 });
  }

  const serverChat = StreamChat.getInstance(apiKey, apiSecret);

  // Check ban status safely
  try {
    const qRes = await serverChat.queryUsers({ id: { $eq: userId } });
    const u: any = Array.isArray(qRes?.users) ? qRes.users[0] : null;
    const isBanned = Boolean(
      u?.leafstyBanned || u?.custom?.leafstyBanned || u?.banned
    );

    if (isBanned) {
      const expiresAt: string | null =
        u?.leafstyBanExpiresAt || u?.custom?.leafstyBanExpiresAt || null;
      const reason: string =
        u?.leafstyBanReason ||
        u?.custom?.leafstyBanReason ||
        "Violation of Leafsty community rules";

      if (expiresAt && new Date(expiresAt).getTime() <= Date.now()) {
        await serverChat.partialUpdateUser({
          id: userId,
          set: {
            leafstyBanned: false,
            leafstyBanReason: null,
            leafstyBanExpiresAt: null,
          },
        });
      } else {
        return NextResponse.json(
          { banned: true, reason, expiresAt },
          { status: 403 }
        );
      }
    }
  } catch (banCheckErr) {
    console.warn("Ban check skipped:", banCheckErr);
  }

  // Ensure user exists in Stream Chat and issue a native Stream Chat JWT
  await serverChat.upsertUser({
    id: userId,
    name: String(rawName || userId),
  });

  const token = serverChat.createToken(userId);
  return NextResponse.json({ token, userId });
}

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    return await issueChatToken(body.userId || body.id, body.name);
  } catch (error: any) {
    return NextResponse.json(
      { error: error?.message || "Could not verify session" },
      { status: 500 }
    );
  }
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    return await issueChatToken(
      searchParams.get("userId") || "",
      searchParams.get("name") || undefined
    );
  } catch (error: any) {
    return NextResponse.json(
      { error: error?.message || "Could not verify session" },
      { status: 500 }
    );
  }
}
