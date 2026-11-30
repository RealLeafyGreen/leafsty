import { NextRequest, NextResponse } from "next/server";
import { StreamClient } from "@stream-io/node-sdk";

export async function POST(req: NextRequest) {
  try {
    const { code, redirectUri, linkToUserId } = await req.json();
    if (!code || !redirectUri) {
      return NextResponse.json(
        { error: "Missing Google authorization code" },
        { status: 400 }
      );
    }

    const clientId = (process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || "").trim();
    const clientSecret = (process.env.GOOGLE_CLIENT_SECRET || "").trim();
    const apiKey =
      process.env.NEXT_PUBLIC_STREAM_API_KEY || process.env.STREAM_API_KEY;
    const apiSecret =
      process.env.STREAM_API_SECRET || process.env.STREAM_SECRET_KEY;

    if (!clientId || !clientSecret) {
      return NextResponse.json(
        { error: "Missing Google Client ID or GOOGLE_CLIENT_SECRET on server" },
        { status: 500 }
      );
    }

    if (!apiKey || !apiSecret) {
      return NextResponse.json(
        { error: "Stream credentials missing on server" },
        { status: 500 }
      );
    }

    // 1. Exchange authorization code for Google access token
    const tokenRes = await fetch("https://googleapis.com", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
        grant_type: "authorization_code",
      }),
    });

    const tokenData = await tokenRes.json();
    if (!tokenRes.ok || !tokenData?.access_token) {
      return NextResponse.json(
        {
          error:
            tokenData?.error_description || "Failed to exchange Google code",
        },
        { status: 401 }
      );
    }

    // 2. Fetch Google user profile
    const userRes = await fetch(
      "https://googleapis.com",
      {
        headers: { Authorization: `Bearer ${tokenData.access_token}` },
      }
    );
    const payload = await userRes.json();

    if (!userRes.ok || !payload?.sub || !payload?.email) {
      return NextResponse.json(
        { error: "Could not load Google user profile" },
        { status: 401 }
      );
    }

    const serverClient = new StreamClient(apiKey, apiSecret);
    const normalizedGoogleEmail = String(payload.email).trim().toLowerCase();
    const cleanLinkId = String(linkToUserId || "")
      .trim()
      .toLowerCase();

    // 3. If linking from Settings -> My Account, attach Google to that existing Leafsty user
    if (cleanLinkId) {
      const targetRes = await serverClient.queryUsers({
        payload: { filter_conditions: { id: { $eq: cleanLinkId } }, limit: 1 },
      });
      const targetUser: any = targetRes?.users?.[0];
      if (!targetUser) {
        return NextResponse.json(
          { error: "Existing Leafsty account not found." },
          { status: 404 }
        );
      }

      await (serverClient as any).updateUsersPartial({
        users: [
          {
            id: cleanLinkId,
            set: {
              googleSub: String(payload.sub),
              googleEmail: normalizedGoogleEmail,
              email: normalizedGoogleEmail,
              ...(targetUser.image
                ? {}
                : payload.picture
                ? { image: String(payload.picture) }
                : {}),
            },
          },
        ],
      });

      const token = serverClient.generateUserToken({ user_id: cleanLinkId });
      return NextResponse.json({
        ok: true,
        linked: true,
        token,
        apiKey,
        user: {
          ...(targetUser.custom || {}),
          ...targetUser,
          id: cleanLinkId,
          googleSub: String(payload.sub),
          googleEmail: normalizedGoogleEmail,
        },
      });
    }

    // 4. Otherwise (Sign-In screen): check if any existing Leafsty user already linked this Google account
    const allUsersRes = await serverClient.queryUsers({
      payload: { filter_conditions: {}, limit: 100 },
    });
    const linkedMatch = (allUsersRes?.users || []).find((u: any) => {
      const c = u?.custom || {};
      return (
        String(u?.googleSub || c?.googleSub || "") === String(payload.sub) ||
        String(u?.googleEmail || c?.googleEmail || "").toLowerCase() ===
          normalizedGoogleEmail
      );
    });

    const emailPrefix = normalizedGoogleEmail
      .split("@")[0]
      .replace(/[^a-z0-9_-]/g, "");
    const userId = linkedMatch
      ? String(linkedMatch.id).toLowerCase()
      : emailPrefix || `google_${String(payload.sub).slice(0, 16)}`;

    const existingRes = linkedMatch
      ? { users: [linkedMatch] }
      : await serverClient.queryUsers({
          payload: { filter_conditions: { id: { $eq: userId } }, limit: 1 },
        });
    const existingUser: any = existingRes?.users?.[0] || null;

    const displayName = String(payload.name || emailPrefix || "Leafsty User");
    const avatarUrl = String(payload.picture || "");

    if (existingUser) {
      await (serverClient as any).updateUsersPartial({
        users: [
          {
            id: userId,
            set: {
              googleSub: String(payload.sub),
              googleEmail: normalizedGoogleEmail,
              email: normalizedGoogleEmail,
            },
          },
        ],
      });
    } else {
      await serverClient.upsertUsers([
        {
          id: userId,
          name: displayName,
          image: avatarUrl,
          role: "user",
          custom: {
            googleSub: String(payload.sub),
            googleEmail: normalizedGoogleEmail,
            email: normalizedGoogleEmail,
          },
        },
      ]);
    }

    const token = serverClient.generateUserToken({ user_id: userId });

    return NextResponse.json({
      ok: true,
      token,
      apiKey,
      user: {
        ...(existingUser?.custom || {}),
        ...(existingUser || {}),
        id: userId,
        name: existingUser?.name || displayName,
        image: existingUser?.image || avatarUrl,
        googleEmail: normalizedGoogleEmail,
      },
    });
  } catch (err: any) {
    console.error("POST /api/google-auth error:", err);
    return NextResponse.json(
      { error: err?.message || "Google authentication failed" },
      { status: 500 }
    );
  }
}
