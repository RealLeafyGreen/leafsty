import { NextResponse } from "next/server";
import { StreamClient } from "@stream-io/node-sdk";

const apiKey = process.env.NEXT_PUBLIC_STREAM_API_KEY || "";
const apiSecret = process.env.STREAM_API_SECRET || "";

function stripHeavyBase64(val: any): string {
  const s = String(val || "").trim();
  // Block legacy inline base64 images > 2 KB from bloating every user list fetch;
  // Vercel Blob HTTPS URLs are ~85 chars and pass untouched.
  if (s.startsWith("data:") && s.length > 2048) return "";
  return s;
}

export async function GET() {
  try {
    if (!apiKey || !apiSecret) {
      return NextResponse.json({ users: [] });
    }

    const serverClient = new StreamClient(apiKey, apiSecret);
    const res = await serverClient
      .queryUsers({
        payload: {
          filter_conditions: {},
          limit: 100,
        },
      })
      .catch(() => ({ users: [] }));

    const rawUsers: any[] = Array.isArray(res?.users) ? res.users : [];

    const users = rawUsers
      .filter((u: any) => u?.id && !String(u.id).startsWith("system-"))
      .map((u: any) => {
        const custom = u?.custom || {};
        const displayName =
          custom.displayName ||
          u.displayName ||
          custom.name ||
          u.name ||
          u.id;

        return {
          id: String(u.id),
          name: String(displayName),
          displayName: String(displayName),
          username: String(custom.username || u.username || u.id),
          image: stripHeavyBase64(custom.image || u.image),
          banner: stripHeavyBase64(
            custom.banner || custom.bannerColor || u.banner
          ),
          status: String(custom.status || u.status || "Encrypted • Online"),
          pronouns: String(custom.pronouns || u.pronouns || ""),
          bio: String(custom.bio || custom.aboutMe || u.bio || ""),
          socials: custom.socials || u.socials || {},
          online: Boolean(u.online),
          presence_status: String(
            custom.presence_status || u.presence_status || ""
          ),
          invisible: Boolean(custom.invisible || u.invisible),
          isMod: Boolean(custom.isMod || u.isMod),
        };
      });

    return NextResponse.json(
      { users },
      {
        headers: {
          // Served from Vercel Edge CDN for 30s (stale up to 60s) so 50 open tabs
          // share 1 cached response instead of hitting serverless origin every poll
          "Cache-Control": "public, s-maxage=30, stale-while-revalidate=60",
        },
      }
    );
  } catch (err: any) {
    return NextResponse.json(
      { users: [], error: err?.message || "Failed to load users" },
      { status: 500 }
    );
  }
}
