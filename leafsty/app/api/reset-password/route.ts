import { NextResponse } from "next/server";
import { StreamClient } from "@stream-io/node-sdk";
import crypto from "crypto";
import { isLeafstyAdmin } from "../../../lib/admins";

function hashPassword(pw: string): string {
  return crypto.createHash("sha256").update(pw).digest("hex");
}

export async function POST(request: Request) {
  try {
    const apiKey =
      process.env.NEXT_PUBLIC_STREAM_API_KEY || process.env.STREAM_API_KEY;
    const apiSecret =
      process.env.STREAM_API_SECRET || process.env.STREAM_SECRET_KEY;

    if (!apiKey || !apiSecret) {
      return NextResponse.json(
        { error: "Missing Stream API credentials" },
        { status: 500 }
      );
    }

    const body = await request.json();
    const rawUsername = String(body?.userId || body?.username || "").trim();
    const cleanId = rawUsername.toLowerCase().replace(/[^a-z0-9_-]/g, "");
    const currentPassword = String(body?.currentPassword || "");
    const newPassword = String(body?.newPassword || "").trim();
    const adminUserId = String(body?.adminUserId || "").trim().toLowerCase();

    if (!cleanId) {
      return NextResponse.json(
        { error: "Please enter a valid username." },
        { status: 400 }
      );
    }
    if (!newPassword || newPassword.length < 4) {
      return NextResponse.json(
        { error: "New password must be at least 4 characters." },
        { status: 400 }
      );
    }

    const serverClient = new StreamClient(apiKey, apiSecret);
    const existing = await serverClient.queryUsers({
      payload: {
        filter_conditions: {
          id: { $in: Array.from(new Set([cleanId, rawUsername])) },
        },
      },
    });
    const existingUser: any = existing.users?.[0];
    if (!existingUser) {
      return NextResponse.json(
        { error: `Account "@${cleanId}" not found.` },
        { status: 404 }
      );
    }

    const resolvedId = String(existingUser.id);
    const storedHash: string =
      existingUser?.custom?.passwordHash || existingUser?.passwordHash || "";

    const isAdminOverride = Boolean(adminUserId && isLeafstyAdmin(adminUserId));

    if (storedHash && !isAdminOverride) {
      if (!currentPassword) {
        return NextResponse.json(
          { error: "Enter your current password to set a new password." },
          { status: 401 }
        );
      }
      if (hashPassword(currentPassword) !== storedHash) {
        return NextResponse.json(
          { error: "Current password is incorrect." },
          { status: 401 }
        );
      }
    }

    const nextHash = hashPassword(newPassword);
    const nextCustom = {
      ...(existingUser.custom || {}),
      passwordHash: nextHash,
    };

    await serverClient
      .updateUsersPartial({
        users: [
          {
            id: resolvedId,
            set: {
              passwordHash: nextHash,
              custom: nextCustom,
            },
          },
        ],
      })
      .catch(async () => {
        await serverClient.upsertUsers([
          {
            id: resolvedId,
            name: existingUser?.name || resolvedId,
            custom: nextCustom,
          },
        ]);
      });

    return NextResponse.json({ ok: true, userId: resolvedId });
  } catch (error: any) {
    return NextResponse.json(
      { error: error?.message || "Failed to reset password" },
      { status: 500 }
    );
  }
}