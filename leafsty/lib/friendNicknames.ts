"use client";

import { useEffect, useState } from "react";

const NICK_CACHE_KEY = "leafsty_friend_nicknames_v1";

export function getCachedFriendNicknames(): Record<string, string> {
  if (typeof window === "undefined") return {};
  try {
    const raw = JSON.parse(localStorage.getItem(NICK_CACHE_KEY) || "{}");
    return raw && typeof raw === "object" ? raw : {};
  } catch {
    return {};
  }
}

export function setCachedFriendNicknames(map: Record<string, string>) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(NICK_CACHE_KEY, JSON.stringify(map || {}));
  } catch {}
}

export function useFriendNicknames(currentUserId?: string) {
  const [nicknames, setNicknames] = useState<Record<string, string>>(() =>
    getCachedFriendNicknames()
  );

  useEffect(() => {
    const uid = String(currentUserId || "").trim().toLowerCase();
    if (!uid) return;

    const refresh = async () => {
      try {
        const res = await fetch("/api/friends", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "list", userId: uid }),
        });
        const data = await res.json().catch(() => ({}));
        if (res.ok && data?.friendNicknames) {
          setNicknames(data.friendNicknames);
          setCachedFriendNicknames(data.friendNicknames);
        }
      } catch {}
    };

    refresh();
    const onUpdated = () => {
      setNicknames(getCachedFriendNicknames());
      refresh();
    };
    window.addEventListener("leafsty:friends-updated", onUpdated);
    return () =>
      window.removeEventListener("leafsty:friends-updated", onUpdated);
  }, [currentUserId]);

  return nicknames;
}