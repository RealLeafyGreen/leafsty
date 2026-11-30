import { NextRequest, NextResponse } from "next/server";
import { StreamClient } from "@stream-io/node-sdk";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const userId = String(body?.userId || "").trim().toLowerCase();
    if (!userId) {
      return NextResponse.json({ error: "Missing userId" }, { status: 400 });
    }

    const apiKey =
      process.env.NEXT_PUBLIC_STREAM_API_KEY || process.env.STREAM_API_KEY;
    const apiSecret = process.env.STREAM_API_SECRET;
    if (!apiKey || !apiSecret) {
      return NextResponse.json(
        { error: "Stream credentials missing" },
        { status: 500 }
      );
    }

    const serverClient = new StreamClient(apiKey, apiSecret);
    const updates = body?.updates || {};

    let cleanUsername: string | undefined;
    if (updates.username !== undefined) {
      cleanUsername = String(updates.username)
        .trim()
        .toLowerCase()
        .replace(/^@/, "")
        .replace(/[^a-z0-9_.-]/g, "");

      if (cleanUsername.length < 2) {
        return NextResponse.json(
          { error: "Username must be at least 2 characters." },
          { status: 400 }
        );
      }

      if (cleanUsername !== userId) {
        const dupRes = await (serverClient as any).queryUsers({
          payload: {
            filter_conditions: {
              $or: [
                { id: { $eq: cleanUsername } },
                { username: { $eq: cleanUsername } },
              ],
            },
            limit: 2,
          },
        });
        const takenByOther = (dupRes?.users || []).some(
          (u: any) => String(u.id).toLowerCase() !== userId
        );
        if (takenByOther) {
          return NextResponse.json(
            { error: `@${cleanUsername} is already taken.` },
            { status: 409 }
          );
        }
      }
    }

    const resolvedName =
      updates.displayName !== undefined
        ? String(updates.displayName)
        : updates.name !== undefined
        ? String(updates.name)
        : undefined;

    const rawImage =
      updates.image !== undefined ? String(updates.image) : undefined;
    const safeStreamImage =
      rawImage !== undefined && rawImage.length <= 1800 ? rawImage : undefined;

    const rawBanner =
      updates.banner !== undefined ? String(updates.banner) : undefined;
    const safeStreamBanner =
      rawBanner !== undefined && rawBanner.length <= 1800 ? rawBanner : undefined;

    const customSet: Record<string, any> = {
      ...(cleanUsername !== undefined
        ? { username: cleanUsername, handle: cleanUsername }
        : {}),
      ...(updates.pronouns !== undefined
        ? { pronouns: String(updates.pronouns).slice(0, 60) }
        : {}),
      ...(updates.bio !== undefined
        ? {
            bio: String(updates.bio).slice(0, 500),
            aboutMe: String(updates.bio).slice(0, 500),
          }
        : {}),
      ...(updates.status !== undefined
        ? {
            status: String(updates.status).slice(0, 120),
            statusText: String(updates.status).slice(0, 120),
          }
        : {}),
      ...(resolvedName !== undefined
        ? {
            name: resolvedName.slice(0, 60),
            displayName: resolvedName.slice(0, 60),
          }
        : {}),
      ...(safeStreamImage !== undefined ? { image: safeStreamImage } : {}),
      ...(safeStreamBanner !== undefined
        ? { banner: safeStreamBanner, bannerColor: safeStreamBanner }
        : updates.bannerColor !== undefined &&
          String(updates.bannerColor).length <= 300
        ? {
            banner: String(updates.bannerColor),
            bannerColor: String(updates.bannerColor),
          }
        : {}),
      ...(updates.socials !== undefined ? { socials: updates.socials } : {}),
      ...(Array.isArray(updates.badges) ? { badges: updates.badges } : {}),
    };

    await (serverClient as any).updateUsersPartial({
      users: [
        {
          id: userId,
          set: customSet,
        },
      ],
    });

    return NextResponse.json({
      ok: true,
      updates: {
        ...customSet,
        ...(rawImage ? { image: rawImage } : {}),
        ...(rawBanner ? { banner: rawBanner, bannerColor: rawBanner } : {}),
      },
    });
  } catch (err: any) {
    console.error("POST /api/profile error:", err);
    return NextResponse.json(
      { error: err?.message || "Failed to update profile" },
      { status: 500 }
    );
  }
}
