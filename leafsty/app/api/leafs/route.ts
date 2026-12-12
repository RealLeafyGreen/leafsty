import { NextRequest, NextResponse } from "next/server";
import { StreamClient } from "@stream-io/node-sdk";

const apiKey =
  process.env.NEXT_PUBLIC_STREAM_API_KEY || process.env.STREAM_API_KEY || "";
const apiSecret = process.env.STREAM_API_SECRET || "";

const STARTING_LEAFS = 100;
const DAILY_AMOUNT = 150;
const DAILY_COOLDOWN_MS = 24 * 60 * 60 * 1000;

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const action = String(body?.action || "balance");
    const userId = String(body?.userId || "").trim().toLowerCase();

    if (!userId) {
      return NextResponse.json({ error: "Missing userId" }, { status: 400 });
    }
    if (!apiKey || !apiSecret) {
      return NextResponse.json(
        { error: "Server credentials missing" },
        { status: 500 }
      );
    }

    const serverClient = new StreamClient(apiKey, apiSecret);
    const q = await serverClient.queryUsers({
      payload: { filter_conditions: { id: userId }, limit: 1 },
    });
    const user: any = q?.users?.[0];
    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    const custom = { ...(user.custom || {}) };
    const currentLeafs =
      typeof custom.leafs === "number" ? custom.leafs : STARTING_LEAFS;
    const lastDailyAt = Number(custom.lastDailyLeafsAt || 0);

    if (action === "balance") {
      if (typeof custom.leafs !== "number") {
        await serverClient.upsertUsers([
          { id: userId, custom: { ...custom, leafs: STARTING_LEAFS } },
        ]);
      }
      const nextDailyAt = lastDailyAt ? lastDailyAt + DAILY_COOLDOWN_MS : 0;
      return NextResponse.json({
        ok: true,
        leafs: currentLeafs,
        canClaimDaily: Date.now() >= nextDailyAt,
        nextDailyAt,
      });
    }

    if (action === "daily") {
      const nextDailyAt = lastDailyAt ? lastDailyAt + DAILY_COOLDOWN_MS : 0;
      if (Date.now() < nextDailyAt) {
        return NextResponse.json(
          {
            error: "Daily Leafs already claimed! Come back later.",
            leafs: currentLeafs,
            canClaimDaily: false,
            nextDailyAt,
          },
          { status: 400 }
        );
      }

      const updatedLeafs = currentLeafs + DAILY_AMOUNT;
      const now = Date.now();
      await serverClient.upsertUsers([
        {
          id: userId,
          custom: {
            ...custom,
            leafs: updatedLeafs,
            lastDailyLeafsAt: now,
          },
        },
      ]);

      return NextResponse.json({
        ok: true,
        added: DAILY_AMOUNT,
        leafs: updatedLeafs,
        canClaimDaily: false,
        nextDailyAt: now + DAILY_COOLDOWN_MS,
      });
    }

    if (action === "tip") {
      const targetUserId = String(body?.targetUserId || "")
        .replace(/^@+/, "")
        .trim()
        .toLowerCase();
      const amount = Math.floor(Number(body?.amount || 0));

      if (!targetUserId || targetUserId === userId) {
        return NextResponse.json(
          { error: "Enter a valid friend's username to tip." },
          { status: 400 }
        );
      }
      if (!Number.isFinite(amount) || amount < 1) {
        return NextResponse.json(
          { error: "Tip amount must be at least 1 Leaf." },
          { status: 400 }
        );
      }
      if (currentLeafs < amount) {
        return NextResponse.json(
          { error: `Not enough Leafs (you have ${currentLeafs}).` },
          { status: 400 }
        );
      }

      const tq = await serverClient.queryUsers({
        payload: { filter_conditions: { id: targetUserId }, limit: 1 },
      });
      const targetUser: any = tq?.users?.[0];
      if (!targetUser) {
        return NextResponse.json(
          { error: `User "@${targetUserId}" not found.` },
          { status: 404 }
        );
      }

      const targetCustom = { ...(targetUser.custom || {}) };
      const targetCurrent =
        typeof targetCustom.leafs === "number"
          ? targetCustom.leafs
          : STARTING_LEAFS;

      const nextSenderLeafs = currentLeafs - amount;
      const nextTargetLeafs = targetCurrent + amount;

      await serverClient.upsertUsers([
        { id: userId, custom: { ...custom, leafs: nextSenderLeafs } },
        {
          id: targetUserId,
          custom: { ...targetCustom, leafs: nextTargetLeafs },
        },
      ]);

      return NextResponse.json({
        ok: true,
        leafs: nextSenderLeafs,
        targetUserId,
        amount,
      });
    }

    if (action === "reward" || action === "spend") {
      const delta = Math.floor(Number(body?.amount || 0));
      if (!Number.isFinite(delta) || delta <= 0) {
        return NextResponse.json({ error: "Invalid amount" }, { status: 400 });
      }
      if (action === "spend" && currentLeafs < delta) {
        return NextResponse.json(
          { error: "Not enough Leafs!" },
          { status: 400 }
        );
      }
      const nextLeafs =
        action === "reward" ? currentLeafs + delta : currentLeafs - delta;

      await serverClient.upsertUsers([
        { id: userId, custom: { ...custom, leafs: nextLeafs } },
      ]);

      return NextResponse.json({ ok: true, leafs: nextLeafs });
    }

    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Leafs request failed" },
      { status: 500 }
    );
  }
}
