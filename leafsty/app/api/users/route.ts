import { NextResponse } from "next/server";
import { StreamClient } from "@stream-io/node-sdk";
import crypto from "crypto";

function createServerToken(secret: string) {
  const header = Buffer.from(JSON.stringify({ alg: "HS256", typ: "JWT" })).toString("base64url");
  const payload = Buffer.from(JSON.stringify({ server: true })).toString("base64url");
  const sig = crypto.createHmac("sha256", secret).update(`${header}.${payload}`).digest("base64url");
  return `${header}.${payload}.${sig}`;
}

function normalizeUserRecord(u: any) {
  const c = u?.custom || {};
  const resolvedDisplay =
    (u?.displayName && u.displayName !== u?.id ? u.displayName : "") ||
    (c?.displayName && c.displayName !== u?.id ? c.displayName : "") ||
    (c?.name && c.name !== u?.id ? c.name : "") ||
    (u?.name && u.name !== u?.id ? u.name : "") ||
    u?.name ||
    u?.id;

  return {
    ...c,
    ...u,
    name: resolvedDisplay,
    displayName: resolvedDisplay,
    username: u?.username || c?.username || u?.handle || c?.handle || u?.id,
    image: u?.image || c?.image || "",
    banner: u?.banner || u?.bannerColor || c?.banner || c?.bannerColor || "",
    bannerColor: u?.bannerColor || u?.banner || c?.bannerColor || c?.banner || "",
    bio: u?.bio || u?.aboutMe || c?.bio || c?.aboutMe || "",
    aboutMe: u?.aboutMe || u?.bio || c?.aboutMe || c?.bio || "",
    pronouns: u?.pronouns || c?.pronouns || "",
    status: u?.status || u?.statusText || c?.status || c?.statusText || "",
    socials: { ...(c?.socials || {}), ...(u?.socials || {}) },
    badges: Array.isArray(u?.badges)
      ? u.badges
      : Array.isArray(c?.badges)
      ? c.badges
      : [],
  };
}

export async function GET() {
  try {
    const apiKey = (process.env.NEXT_PUBLIC_STREAM_API_KEY || "").replace(/^["']|["']$/g, "").trim();
    const secret = (process.env.STREAM_API_SECRET || "").replace(/^["']|["']$/g, "").trim();

    if (!apiKey || !secret) {
      return NextResponse.json({ users: [] }, { status: 200 });
    }

    const serverClient = new StreamClient(apiKey, secret);
    const res = await (serverClient as any).queryUsers({
      payload: {
        filter_conditions: {},
        limit: 100,
      },
    });

    const rawUsers = Array.isArray(res?.users) ? res.users : [];
    const users = rawUsers.map(normalizeUserRecord);
    return NextResponse.json({ users });
  } catch (err: any) {
    console.error("GET /api/users error:", err);
    return NextResponse.json({ users: [] }, { status: 200 });
  }
}

export async function POST(req: Request) {
  try {
    const { userId, name, baseURL } = await req.json();
    const cleanId = String(userId || "").trim().toLowerCase().replace(/^@/, "");
    if (!cleanId) {
      return NextResponse.json({ error: "User ID required" }, { status: 400 });
    }

    const apiKey = (process.env.NEXT_PUBLIC_STREAM_API_KEY || "").replace(/^["']|["']$/g, "").trim();
    const secret = (process.env.STREAM_API_SECRET || "").replace(/^["']|["']$/g, "").trim();

    // Check if user already exists so we NEVER overwrite their saved profile fields
    const serverClient = new StreamClient(apiKey, secret);
    const existingRes = await (serverClient as any).queryUsers({
      payload: {
        filter_conditions: { id: { $eq: cleanId } },
        limit: 1,
      },
    });
    const existingUser = existingRes?.users?.[0];
    if (existingUser) {
      return NextResponse.json({
        ok: true,
        user: normalizeUserRecord(existingUser),
      });
    }

    const serverToken = createServerToken(secret);
    const streamHost = (baseURL || "https://stream-io-api.com").replace(/\/$/, "");

    const res = await fetch(
      `${streamHost}/users?api_key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: serverToken,
          "stream-auth-type": "jwt",
        },
        body: JSON.stringify({
          users: {
            [cleanId]: { id: cleanId, name: name || cleanId, role: "user" },
          },
        }),
      }
    );

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return NextResponse.json({ error: data.message || `Stream error ${res.status}` }, { status: res.status });
    }

    return NextResponse.json({ ok: true, user: data.users?.[cleanId] });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Server error" }, { status: 500 });
  }
}
