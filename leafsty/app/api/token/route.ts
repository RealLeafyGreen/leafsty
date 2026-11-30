import { NextResponse } from "next/server";
import { StreamClient } from "@stream-io/node-sdk";

async function issueUserToken(rawId: string) {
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

  const serverClient = new StreamClient(apiKey, apiSecret);

  const qRes = await (serverClient as any).queryUsers({
    payload: {
      filter_conditions: { id: { $eq: userId } },
      limit: 1,
    },
  });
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
      await (serverClient as any).updateUsersPartial({
        users: [
          {
            id: userId,
            set: {
              leafstyBanned: false,
              leafstyBanReason: null,
              leafstyBanExpiresAt: null,
            },
          },
        ],
      });
    } else {
      return NextResponse.json(
        { banned: true, reason, expiresAt },
        { status: 403 }
      );
    }
  }

  const token = serverClient.generateUserToken({ user_id: userId });
  return NextResponse.json({ token, userId });
}

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    return await issueUserToken(body.userId || body.id);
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
    return await issueUserToken(searchParams.get("userId") || "");
  } catch (error: any) {
    return NextResponse.json(
      { error: error?.message || "Could not verify session" },
      { status: 500 }
    );
  }
}
