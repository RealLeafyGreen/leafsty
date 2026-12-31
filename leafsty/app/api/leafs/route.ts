import { NextRequest, NextResponse } from "next/server";
import { StreamClient } from "@stream-io/node-sdk";

const apiKey =
  process.env.NEXT_PUBLIC_STREAM_API_KEY || process.env.STREAM_API_KEY || "";
const apiSecret = process.env.STREAM_API_SECRET || "";

const STARTING_LEAFS = 100;
const DAILY_AMOUNT = 150;

function readLeafBalance(user: any): {
  leafs: number;
  initialized: boolean;
  lastDailyDate: string;
} {
  const c = user?.custom || {};
  const rawDate = String(c.lastDailyDate || user?.lastDailyDate || "");
  const legacyTs = Number(c.lastDailyLeafsAt || user?.lastDailyLeafsAt || 0);
  const lastDailyDate = /^\d{4}-\d{2}-\d{2}$/.test(rawDate)
    ? rawDate
    : legacyTs > 0
    ? new Date(legacyTs).toISOString().slice(0, 10)
    : "";

  const candidates = [c.leafs, user?.leafs];
  for (const val of candidates) {
    if (val !== undefined && val !== null && val !== "") {
      const num = Number(val);
      if (Number.isFinite(num) && num >= 0) {
        return {
          leafs: Math.floor(num),
          initialized: true,
          lastDailyDate,
        };
      }
    }
  }
  return {
    leafs: STARTING_LEAFS,
    initialized: false,
    lastDailyDate,
  };
}

async function saveUserLeafsFields(
  serverClient: any,
  user: any,
  fields: Record<string, any>
) {
  const uid = String(user.id).toLowerCase();
  const nextCustom = {
    ...(user.custom || {}),
    ...fields,
  };
  await serverClient
    .updateUsersPartial({
      users: [
        {
          id: uid,
          set: {
            ...fields,
            custom: nextCustom,
          },
        },
      ],
    })
    .catch(async () => {
      await serverClient.upsertUsers([
        {
          id: uid,
          custom: nextCustom,
        },
      ]);
    });
}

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
      payload: { filter_conditions: { id: { $eq: userId } }, limit: 1 },
    });
    const user: any = q?.users?.[0];
    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    const custom = { ...(user.custom || {}) };
    const {
      leafs: currentLeafs,
      initialized: hasExistingLeafs,
      lastDailyDate,
    } = readLeafBalance(user);

    const rawLocalDate = String(body?.localDate || "").trim();
    const todayKey = /^\d{4}-\d{2}-\d{2}$/.test(rawLocalDate)
      ? rawLocalDate
      : new Date().toISOString().slice(0, 10);
    const canClaimDaily = lastDailyDate !== todayKey;

    if (action === "balance") {
      if (!hasExistingLeafs) {
        await saveUserLeafsFields(serverClient, user, {
          leafs: STARTING_LEAFS,
        });
      }
      return NextResponse.json({
        ok: true,
        leafs: currentLeafs,
        canClaimDaily,
        ownedMarketIds: Array.isArray(custom.ownedMarketIds)
          ? custom.ownedMarketIds
          : Array.isArray(user.ownedMarketIds)
          ? user.ownedMarketIds
          : [],
        equippedAvatarDeco: String(
          custom.equippedAvatarDeco || user.equippedAvatarDeco || ""
        ),
        banner: String(custom.banner || user.banner || ""),
      });
    }

    if (action === "create-drop" || action === "claim-drop") {
      const DROPS_ID = "system-leafsty-drops";
      const dq = await serverClient
        .queryUsers({
          payload: { filter_conditions: { id: { $eq: DROPS_ID } }, limit: 1 },
        })
        .catch(() => ({ users: [] }));
      const dropsUser: any = dq?.users?.[0];
      const dropsMap: Record<string, any> = {
        ...(dropsUser?.custom?.drops || dropsUser?.drops || {}),
      };

      const saveDropsMap = async (nextDrops: Record<string, any>) => {
        const entries = Object.entries(nextDrops).slice(-200);
        const trimmedDrops = Object.fromEntries(entries);
        await serverClient.upsertUsers([
          {
            id: DROPS_ID,
            name: "Leafsty Drops",
            custom: { drops: trimmedDrops },
          },
        ]);
      };

      if (action === "create-drop") {
        const amount = Math.floor(Number(body?.amount || 0));
        if (amount < 5 || amount > 50_000) {
          return NextResponse.json(
            { error: "Drop amount must be between 5 and 50,000 Leafs." },
            { status: 400 }
          );
        }
        if (currentLeafs < amount) {
          return NextResponse.json(
            { error: `Not enough Leafs (you have ${currentLeafs}).` },
            { status: 400 }
          );
        }

        const dropId = `drop_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
        const nextSenderLeafs = currentLeafs - amount;
        await saveUserLeafsFields(serverClient, user, {
          leafs: nextSenderLeafs,
        });

        const dropObj = {
          id: dropId,
          senderId: userId,
          amount,
          createdAt: Date.now(),
          claimedBy: null,
          claimedAt: null,
        };
        dropsMap[dropId] = dropObj;
        await saveDropsMap(dropsMap);

        return NextResponse.json({
          ok: true,
          drop: dropObj,
          leafs: nextSenderLeafs,
        });
      }

      if (action === "claim-drop") {
        const dropId = String(body?.dropId || "").trim();
        const drop = dropsMap[dropId];
        if (!dropId || !drop) {
          return NextResponse.json(
            { error: "Drop not found." },
            { status: 404 }
          );
        }

        if (drop.claimedBy) {
          return NextResponse.json({
            ok: false,
            alreadyClaimed: true,
            drop,
            leafs: currentLeafs,
          });
        }

        drop.claimedBy = userId;
        drop.claimedAt = Date.now();
        dropsMap[dropId] = drop;

        const nextClaimerLeafs = currentLeafs + Number(drop.amount || 0);
        await saveUserLeafsFields(serverClient, user, {
          leafs: nextClaimerLeafs,
        });
        await saveDropsMap(dropsMap);

        return NextResponse.json({
          ok: true,
          drop,
          leafs: nextClaimerLeafs,
        });
      }
    }

    if (action === "daily") {
      if (!canClaimDaily) {
        return NextResponse.json(
          {
            error: "Already claimed today — resets at 12:00 AM!",
            leafs: currentLeafs,
            canClaimDaily: false,
          },
          { status: 400 }
        );
      }

      const updatedLeafs = currentLeafs + DAILY_AMOUNT;
      await saveUserLeafsFields(serverClient, user, {
        leafs: updatedLeafs,
        lastDailyDate: todayKey,
        lastDailyLeafsAt: Date.now(),
      });

      return NextResponse.json({
        ok: true,
        added: DAILY_AMOUNT,
        leafs: updatedLeafs,
        canClaimDaily: false,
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
        payload: { filter_conditions: { id: { $eq: targetUserId } }, limit: 1 },
      });
      const targetUser: any = tq?.users?.[0];
      if (!targetUser) {
        return NextResponse.json(
          { error: `User "@${targetUserId}" not found.` },
          { status: 404 }
        );
      }

      const { leafs: targetCurrent } = readLeafBalance(targetUser);
      const nextSenderLeafs = currentLeafs - amount;
      const nextTargetLeafs = targetCurrent + amount;

      await saveUserLeafsFields(serverClient, user, { leafs: nextSenderLeafs });
      await saveUserLeafsFields(serverClient, targetUser, {
        leafs: nextTargetLeafs,
      });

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

      await saveUserLeafsFields(serverClient, user, { leafs: nextLeafs });

      return NextResponse.json({ ok: true, leafs: nextLeafs });
    }

    if (action === "leaderboard") {
      const allQ = await serverClient
        .queryUsers({ payload: { filter_conditions: {}, limit: 100 } })
        .catch(() => ({ users: [] }));

      const board = (allQ?.users || [])
        .filter((u: any) => u?.id && !String(u.id).startsWith("system-"))
        .map((u: any) => {
          const c = u.custom || {};
          const { leafs } = readLeafBalance(u);
          return {
            id: String(u.id),
            name: String(c.displayName || u.displayName || u.name || u.id),
            image: String(c.image || u.image || ""),
            leafs,
          };
        })
        .sort((a: any, b: any) => b.leafs - a.leafs)
        .slice(0, 25);

      return NextResponse.json({ ok: true, leaderboard: board });
    }

    if (
      action === "list-market" ||
      action === "submit-item" ||
      action === "approve-item" ||
      action === "reject-item" ||
      action === "edit-item" ||
      action === "delete-item" ||
      action === "buy-item"
    ) {
      const MARKET_ID = "system-leafsty-market";
      const mq = await serverClient
        .queryUsers({
          payload: { filter_conditions: { id: { $eq: MARKET_ID } }, limit: 1 },
        })
        .catch(() => ({ users: [] }));
      const marketUser: any = mq?.users?.[0];
      const items: any[] = Array.isArray(marketUser?.custom?.items)
        ? [...marketUser.custom.items]
        : Array.isArray(marketUser?.items)
        ? [...marketUser.items]
        : [];

      const saveMarketItems = async (nextItems: any[]) => {
        await serverClient.upsertUsers([
          {
            id: MARKET_ID,
            name: "Leafsty Market",
            custom: { items: nextItems },
          },
        ]);
      };

      if (action === "list-market") {
        return NextResponse.json({ ok: true, items });
      }

      if (action === "submit-item") {
        const title = String(body?.title || "").trim().slice(0, 40);
        const category = ["sticker_pack", "avatar_deco", "banner"].includes(
          body?.category
        )
          ? String(body.category)
          : "sticker_pack";
        const price = Math.max(
          5,
          Math.min(50000, Math.floor(Number(body?.price || 50)))
        );
        const limitedHours = Math.max(
          0,
          Math.floor(Number(body?.limitedHours || 0))
        );
        const expiresAt =
          limitedHours > 0 ? Date.now() + limitedHours * 60 * 60 * 1000 : null;

        const rawStickers = Array.isArray(body?.stickers)
          ? body.stickers
          : body?.url
          ? [{ title, url: String(body.url).trim() }]
          : [];

        const cleanStickers = rawStickers
          .map((s: any, i: number) => ({
            title: String(s?.title || `${title} #${i + 1}`).trim().slice(0, 32),
            url: String(s?.url || "").trim(),
          }))
          .filter((s: any) => Boolean(s.url))
          .slice(0, category === "sticker_pack" ? 30 : 1);

        if (!title || cleanStickers.length === 0) {
          return NextResponse.json(
            { error: "Title and at least 1 image are required." },
            { status: 400 }
          );
        }

        const newItem = {
          id: `mkt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          title,
          category,
          url: cleanStickers[0].url,
          stickers: cleanStickers,
          price,
          expiresAt,
          creatorId: userId,
          creatorName: String(
            custom.displayName || user.displayName || user.name || userId
          ),
          status: "pending",
          sales: 0,
          earnedLeafs: 0,
          createdAt: Date.now(),
        };

        const nextItems = [newItem, ...items];
        await saveMarketItems(nextItems);

        return NextResponse.json({ ok: true, item: newItem, items: nextItems });
      }
      if (action === "approve-item" || action === "reject-item") {
        const { isLeafstyAdmin } = await import("@/lib/admins");
        const canReview =
          isLeafstyAdmin(userId, user) || Boolean(custom.isMod || user.isMod);
        if (!canReview) {
          return NextResponse.json(
            { error: "Only Leafsty admins/mods can approve items." },
            { status: 403 }
          );
        }

        const itemId = String(body?.itemId || "");
        const nextItems =
          action === "reject-item"
            ? items.filter((it: any) => it.id !== itemId)
            : items.map((it: any) =>
                it.id === itemId ? { ...it, status: "approved" } : it
              );

        await saveMarketItems(nextItems);
        return NextResponse.json({ ok: true, items: nextItems });
      }

      if (action === "edit-item") {
        const itemId = String(body?.itemId || "");
        const idx = items.findIndex((it: any) => it.id === itemId);
        if (idx === -1) {
          return NextResponse.json({ error: "Item not found." }, { status: 404 });
        }

        const { isLeafstyAdmin } = await import("@/lib/admins");
        const canEdit =
          items[idx].creatorId === userId ||
          isLeafstyAdmin(userId, user) ||
          Boolean(custom.isMod || user.isMod);

        if (!canEdit) {
          return NextResponse.json(
            { error: "Only the creator or a Leafsty mod can edit this item." },
            { status: 403 }
          );
        }

        const title = String(body?.title || items[idx].title)
          .trim()
          .slice(0, 40);
        const category = ["sticker_pack", "avatar_deco", "banner"].includes(
          body?.category
        )
          ? String(body.category)
          : items[idx].category || "sticker_pack";
        const price = Math.max(
          5,
          Math.min(
            50000,
            Math.floor(Number(body?.price || items[idx].price || 50))
          )
        );

        const rawStickers = Array.isArray(body?.stickers)
          ? body.stickers
          : items[idx].stickers || [{ title, url: items[idx].url }];

        const cleanStickers = rawStickers
          .map((s: any, i: number) => ({
            title: String(s?.title || `${title} #${i + 1}`).trim().slice(0, 32),
            url: String(s?.url || "").trim(),
          }))
          .filter((s: any) => Boolean(s.url))
          .slice(0, category === "sticker_pack" ? 30 : 1);

        if (!title || cleanStickers.length === 0) {
          return NextResponse.json(
            { error: "Title and at least 1 image are required." },
            { status: 400 }
          );
        }

        let expiresAt = items[idx].expiresAt ?? null;
        if (body?.limitedHours !== undefined) {
          const hrs = Math.max(0, Math.floor(Number(body.limitedHours || 0)));
          expiresAt = hrs > 0 ? Date.now() + hrs * 60 * 60 * 1000 : null;
        }

        items[idx] = {
          ...items[idx],
          title,
          category,
          url: cleanStickers[0].url,
          stickers: cleanStickers,
          price,
          expiresAt,
          updatedAt: Date.now(),
        };

        await saveMarketItems(items);
        return NextResponse.json({ ok: true, item: items[idx], items });
      }

      if (action === "delete-item") {
        const itemId = String(body?.itemId || "");
        const target = items.find((it: any) => it.id === itemId);
        if (!target) {
          return NextResponse.json({ error: "Item not found." }, { status: 404 });
        }

        const { isLeafstyAdmin } = await import("@/lib/admins");
        const canDelete =
          target.creatorId === userId ||
          isLeafstyAdmin(userId, user) ||
          Boolean(custom.isMod || user.isMod);

        if (!canDelete) {
          return NextResponse.json(
            { error: "Only the creator or a Leafsty mod can delete this item." },
            { status: 403 }
          );
        }

        const nextItems = items.filter((it: any) => it.id !== itemId);
        await saveMarketItems(nextItems);
        return NextResponse.json({ ok: true, items: nextItems });
      }

      if (action === "buy-item") {
        const itemId = String(body?.itemId || "");
        const idx = items.findIndex((it: any) => it.id === itemId);
        if (idx === -1 || items[idx].status !== "approved") {
          return NextResponse.json(
            { error: "Item is not available for purchase." },
            { status: 404 }
          );
        }

        const item = items[idx];
        if (item.expiresAt && Date.now() > Number(item.expiresAt)) {
          return NextResponse.json(
            { error: "This Limited-Time drop has ended!" },
            { status: 400 }
          );
        }

        const price = Number(item.price || 0);
        const ownedIds: string[] = Array.isArray(custom.ownedMarketIds)
          ? custom.ownedMarketIds
          : Array.isArray(user.ownedMarketIds)
          ? user.ownedMarketIds
          : [];

        if (ownedIds.includes(itemId)) {
          return NextResponse.json(
            { error: "You already own this item!" },
            { status: 400 }
          );
        }
        if (item.creatorId === userId) {
          return NextResponse.json(
            { error: "You created this item—it's already yours!" },
            { status: 400 }
          );
        }
        if (currentLeafs < price) {
          return NextResponse.json(
            { error: `Need ${price} Leafs (you have ${currentLeafs}).` },
            { status: 400 }
          );
        }

        const commission = Math.max(1, Math.floor(price * 0.8));
        const nextBuyerLeafs = currentLeafs - price;

        const cq = await serverClient
          .queryUsers({
            payload: { filter_conditions: { id: { $eq: item.creatorId } }, limit: 1 },
          })
          .catch(() => ({ users: [] }));
        const creatorUser: any = cq?.users?.[0];

        const buyerPatch: Record<string, any> = {
          leafs: nextBuyerLeafs,
          ownedMarketIds: [...ownedIds, itemId],
        };
        if (item.category === "avatar_deco") {
          buyerPatch.equippedAvatarDeco = item.url;
        } else if (item.category === "banner") {
          buyerPatch.banner = item.url;
        }

        await saveUserLeafsFields(serverClient, user, buyerPatch);

        if (creatorUser) {
          const { leafs: creatorLeafs } = readLeafBalance(creatorUser);
          await saveUserLeafsFields(serverClient, creatorUser, {
            leafs: creatorLeafs + commission,
          });
        }

        items[idx] = {
          ...item,
          sales: Number(item.sales || 0) + 1,
          earnedLeafs: Number(item.earnedLeafs || 0) + commission,
        };
        await saveMarketItems(items);

        return NextResponse.json({
          ok: true,
          leafs: nextBuyerLeafs,
          equippedAvatarDeco: String(
            buyerPatch.equippedAvatarDeco || custom.equippedAvatarDeco || ""
          ),
          banner: String(buyerPatch.banner || custom.banner || ""),
          item: items[idx],
          items,
        });
      }
    }

    if (action === "equip-deco") {
      const decoType = String(body?.decoType || "avatar_deco");
      const decoUrl = String(body?.url || "");
      const patch: Record<string, any> =
        decoType === "banner"
          ? { banner: decoUrl || "#064e3b" }
          : { equippedAvatarDeco: decoUrl };
      await saveUserLeafsFields(serverClient, user, patch);
      return NextResponse.json({
        ok: true,
        equippedAvatarDeco: String(
          patch.equippedAvatarDeco ?? custom.equippedAvatarDeco ?? ""
        ),
        banner: String(patch.banner ?? custom.banner ?? ""),
      });
    }

    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Leafs request failed" },
      { status: 500 }
    );
  }
}
