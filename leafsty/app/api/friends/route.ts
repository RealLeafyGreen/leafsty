import { NextResponse } from "next/server";
import { StreamClient } from "@stream-io/node-sdk";

const apiKey =
  process.env.NEXT_PUBLIC_STREAM_API_KEY || process.env.STREAM_API_KEY || "";
const apiSecret =
  process.env.STREAM_API_SECRET || process.env.STREAM_SECRET_KEY || "";

function readList(user: any, key: string): string[] {
  const raw = user?.custom?.[key] ?? user?.[key];
  if (!Array.isArray(raw)) return [];
  return Array.from(
    new Set(
      raw.map((x: any) => String(x || "").trim().toLowerCase()).filter(Boolean)
    )
  );
}

function readNicknames(user: any): Record<string, string> {
  const raw = user?.custom?.friendNicknames ?? user?.friendNicknames;
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  return { ...raw };
}

async function saveSocialState(
  serverClient: StreamClient,
  user: any,
  patch: {
    friends?: string[];
    incomingRequests?: string[];
    outgoingRequests?: string[];
    friendNicknames?: Record<string, string>;
  }
) {
  const uid = String(user.id);
  const nextFriends = patch.friends ?? readList(user, "friends");
  const nextIncoming =
    patch.incomingRequests ?? readList(user, "incomingRequests");
  const nextOutgoing =
    patch.outgoingRequests ?? readList(user, "outgoingRequests");
  const nextNicknames = patch.friendNicknames ?? readNicknames(user);

  const nextCustom = {
    ...(user.custom || {}),
    friends: nextFriends,
    incomingRequests: nextIncoming,
    outgoingRequests: nextOutgoing,
    friendNicknames: nextNicknames,
  };

  await serverClient
    .updateUsersPartial({
      users: [
        {
          id: uid,
          set: {
            friends: nextFriends,
            incomingRequests: nextIncoming,
            outgoingRequests: nextOutgoing,
            friendNicknames: nextNicknames,
            custom: nextCustom,
          },
        },
      ],
    })
    .catch(async () => {
      await serverClient.upsertUsers([
        {
          id: uid,
          name: user.name || uid,
          custom: nextCustom,
        },
      ]);
    });

  return {
    ...user,
    friends: nextFriends,
    incomingRequests: nextIncoming,
    outgoingRequests: nextOutgoing,
    friendNicknames: nextNicknames,
    custom: nextCustom,
  };
}

async function buildHydratedFriendsPayload(
  serverClient: StreamClient,
  me: any
) {
  const friendIds = readList(me, "friends");
  const incomingIds = readList(me, "incomingRequests");
  const outgoingIds = readList(me, "outgoingRequests");
  const friendNicknames = readNicknames(me);

  const allIds = Array.from(
    new Set([...friendIds, ...incomingIds, ...outgoingIds])
  );
  const profilesMap = new Map<string, any>();

  if (allIds.length > 0) {
    const rq = await serverClient
      .queryUsers({
        payload: {
          filter_conditions: { id: { $in: allIds } },
          limit: 100,
        },
      })
      .catch(() => ({ users: [] }));
    for (const u of rq?.users || []) {
      if (u?.id) profilesMap.set(String(u.id).toLowerCase(), u);
    }
  }

  const hydrate = (ids: string[]) =>
    ids.map((id) => {
      const u = profilesMap.get(id) || { id, name: id };
      const nick = friendNicknames[id] || "";
      return {
        ...u,
        id,
        nickname: nick,
        displayName:
          nick || u?.custom?.displayName || u?.displayName || u?.name || id,
      };
    });

  return {
    ok: true,
    friends: hydrate(friendIds),
    incoming: hydrate(incomingIds),
    outgoing: hydrate(outgoingIds),
    friendNicknames,
  };
}

export async function POST(req: Request) {
  try {
    if (!apiKey || !apiSecret) {
      return NextResponse.json(
        { error: "Missing Stream API credentials" },
        { status: 500 }
      );
    }

    const body = await req.json();
    const action = String(body?.action || "list").toLowerCase();
    const userId = String(body?.userId || "").trim().toLowerCase();
    const targetId = String(body?.targetUserId || body?.targetId || "")
      .replace(/^@+/, "")
      .trim()
      .toLowerCase();

    if (!userId) {
      return NextResponse.json({ error: "Missing userId" }, { status: 400 });
    }

    const serverClient = new StreamClient(apiKey, apiSecret);

    const queryIds = targetId ? [userId, targetId] : [userId];
    const q = await serverClient.queryUsers({
      payload: {
        filter_conditions: { id: { $in: queryIds } },
        limit: 5,
      },
    });

    const usersMap = new Map<string, any>();
    for (const u of q?.users || []) {
      if (u?.id) usersMap.set(String(u.id).toLowerCase(), u);
    }

    const me = usersMap.get(userId);
    if (!me) {
      return NextResponse.json(
        { error: "Current user not found" },
        { status: 404 }
      );
    }

    if (action === "list") {
      const payload = await buildHydratedFriendsPayload(serverClient, me);
      return NextResponse.json(payload);
    }

    if (!targetId || targetId === userId) {
      return NextResponse.json(
        { error: "Enter a valid username." },
        { status: 400 }
      );
    }

    const target = usersMap.get(targetId);
    if (!target) {
      return NextResponse.json(
        { error: `User "@${targetId}" does not exist.` },
        { status: 404 }
      );
    }

    const myFriends = readList(me, "friends");
    const myIncoming = readList(me, "incomingRequests");
    const myOutgoing = readList(me, "outgoingRequests");

    const theirFriends = readList(target, "friends");
    const theirIncoming = readList(target, "incomingRequests");
    const theirOutgoing = readList(target, "outgoingRequests");

    if (action === "request" || action === "send" || action === "add") {
      if (myFriends.includes(targetId)) {
        return NextResponse.json(
          { error: `You are already friends with @${targetId}.` },
          { status: 400 }
        );
      }

      if (myIncoming.includes(targetId) || theirOutgoing.includes(userId)) {
        const updatedMe = await saveSocialState(serverClient, me, {
          friends: Array.from(new Set([...myFriends, targetId])),
          incomingRequests: myIncoming.filter((id) => id !== targetId),
          outgoingRequests: myOutgoing.filter((id) => id !== targetId),
        });
        await saveSocialState(serverClient, target, {
          friends: Array.from(new Set([...theirFriends, userId])),
          incomingRequests: theirIncoming.filter((id) => id !== userId),
          outgoingRequests: theirOutgoing.filter((id) => id !== userId),
        });
        const payload = await buildHydratedFriendsPayload(
          serverClient,
          updatedMe
        );
        return NextResponse.json({ ...payload, accepted: true });
      }

      const updatedMe = await saveSocialState(serverClient, me, {
        outgoingRequests: Array.from(new Set([...myOutgoing, targetId])),
      });
      await saveSocialState(serverClient, target, {
        incomingRequests: Array.from(new Set([...theirIncoming, userId])),
      });

      const payload = await buildHydratedFriendsPayload(
        serverClient,
        updatedMe
      );
      return NextResponse.json({ ...payload, pending: true });
    }

    if (action === "accept") {
      const updatedMe = await saveSocialState(serverClient, me, {
        friends: Array.from(new Set([...myFriends, targetId])),
        incomingRequests: myIncoming.filter((id) => id !== targetId),
        outgoingRequests: myOutgoing.filter((id) => id !== targetId),
      });
      await saveSocialState(serverClient, target, {
        friends: Array.from(new Set([...theirFriends, userId])),
        incomingRequests: theirIncoming.filter((id) => id !== userId),
        outgoingRequests: theirOutgoing.filter((id) => id !== userId),
      });
      const payload = await buildHydratedFriendsPayload(
        serverClient,
        updatedMe
      );
      return NextResponse.json(payload);
    }

    if (action === "decline" || action === "cancel") {
      const updatedMe = await saveSocialState(serverClient, me, {
        incomingRequests: myIncoming.filter((id) => id !== targetId),
        outgoingRequests: myOutgoing.filter((id) => id !== targetId),
      });
      await saveSocialState(serverClient, target, {
        incomingRequests: theirIncoming.filter((id) => id !== userId),
        outgoingRequests: theirOutgoing.filter((id) => id !== userId),
      });
      const payload = await buildHydratedFriendsPayload(
        serverClient,
        updatedMe
      );
      return NextResponse.json(payload);
    }

    if (action === "remove" || action === "unfriend") {
      const updatedMe = await saveSocialState(serverClient, me, {
        friends: myFriends.filter((id) => id !== targetId),
      });
      await saveSocialState(serverClient, target, {
        friends: theirFriends.filter((id) => id !== userId),
      });
      const payload = await buildHydratedFriendsPayload(
        serverClient,
        updatedMe
      );
      return NextResponse.json(payload);
    }

    if (action === "nickname") {
      const nickname = String(body?.nickname || "").trim().slice(0, 32);
      const nextNicknames = readNicknames(me);
      if (nickname) {
        nextNicknames[targetId] = nickname;
      } else {
        delete nextNicknames[targetId];
      }
      const updatedMe = await saveSocialState(serverClient, me, {
        friendNicknames: nextNicknames,
      });
      const payload = await buildHydratedFriendsPayload(
        serverClient,
        updatedMe
      );
      return NextResponse.json(payload);
    }

    return NextResponse.json(
      { error: "Unknown friends action" },
      { status: 400 }
    );
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Friends request failed" },
      { status: 500 }
    );
  }
}