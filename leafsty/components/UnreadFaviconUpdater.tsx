"use client";

import { useEffect, useRef, useState } from "react";
import { useChatContext } from "stream-chat-react";

export default function UnreadFaviconUpdater({
  baseIconSrc = "/favicon.ico",
  baseTitle = "Leafsty",
}: {
  baseIconSrc?: string;
  baseTitle?: string;
}) {
  const { client } = useChatContext();
  const [unreadDmCount, setUnreadDmCount] = useState(0);
  const seenMsgIdsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (!client) return;
    const me = String(client.userID || (client.user as any)?.id || "");

    const isDmChannel = (cidOrId: string, ch?: any) => {
      const id = String(cidOrId || ch?.id || "");
      const hasServer = Boolean(
        ch?.data?.server ||
          ch?.data?.serverId ||
          ch?.data?.custom?.server ||
          ch?.custom?.server
      );
      return !hasServer && (id.startsWith("dm-") || id.includes("messaging:dm-"));
    };

    const getReadMap = (): Record<string, number> => {
      try {
        return JSON.parse(localStorage.getItem("leafsty_read_ts") || "{}");
      } catch {
        return {};
      }
    };

    const markChannelTimestamp = (cidOrId: string) => {
      const cleanId = String(cidOrId || "").replace(/^messaging:/, "");
      if (!cleanId) return;
      try {
        const map = getReadMap();
        map[cleanId] = Date.now();
        localStorage.setItem("leafsty_read_ts", JSON.stringify(map));
      } catch {}
    };

    const recalculateFromActive = () => {
      const active = Object.values((client as any).activeChannels || {}) as any[];
      const readMap = getReadMap();
      let sum = 0;
      for (const ch of active) {
        if (!isDmChannel(ch?.id || ch?.cid, ch)) continue;
        const lastReadMs = readMap[String(ch?.id || "")] || 0;
        const lastMsgMs = ch?.state?.last_message_at
          ? new Date(ch.state.last_message_at).getTime()
          : 0;
        if (lastReadMs && lastMsgMs && lastMsgMs <= lastReadMs) continue;

        const count =
          typeof ch.countUnread === "function" ? ch.countUnread() : 0;
        sum += count || 0;
      }
      setUnreadDmCount(sum);
    };

        const fetchInitialUnreadDms = async () => {
      try {
        const res = await (client as any).queryChannels({
          filter_conditions: {
            type: "messaging",
            members: { $in: [me] },
          },
          watch: true,
          state: true,
          limit: 40,
        });
        const list = Array.isArray(res) ? res : res?.channels || [];
        const readMap = getReadMap();
        let sum = 0;

        for (const item of list) {
          const ch = item?.channel || item;
          if (!isDmChannel(ch?.id || ch?.cid, ch)) continue;

          const lastReadMs = readMap[String(ch?.id || "")] || 0;
          const rawLastMsg =
            ch?.state?.last_message_at ||
            ch?.data?.last_message_at ||
            ch?.last_message_at ||
            item?.channel?.last_message_at;
          const lastMsgMs = rawLastMsg ? new Date(rawLastMsg).getTime() : 0;

          if (lastReadMs > 0 && (!lastMsgMs || lastMsgMs <= lastReadMs)) {
            continue;
          }

          const unread =
            typeof ch.countUnread === "function"
              ? ch.countUnread()
              : Number(item?.read?.?.unread_messages || 0);
          sum += unread || 0;
        }
        setUnreadDmCount(sum);
      } catch {
        recalculateFromActive();
      }
    };

    fetchInitialUnreadDms();

    const handleIncoming = (event: any) => {
      const msg = event?.message;
      const msgId = String(msg?.id || "");
      const senderId = String(msg?.user?.id || event?.user?.id || "");
      const cid = String(event?.cid || event?.channel_id || msg?.cid || "");

      if (!msgId || senderId === me) return;
      if (seenMsgIdsRef.current.has(msgId)) return;
      seenMsgIdsRef.current.add(msgId);

      const chObj = (client as any).activeChannels?.[cid] || event?.channel;
      if (!isDmChannel(cid, chObj)) return;

      setUnreadDmCount((prev) => prev + 1);
    };

    const handleRead = (event: any) => {
      const readerId = String(event?.user?.id || "");
      if (readerId && readerId !== me) return;
      markChannelTimestamp(event?.cid || event?.channel_id || "");
      recalculateFromActive();
    };

    const handleLocalRead = (e: any) => {
      const id = e?.detail?.id;
      if (id) markChannelTimestamp(id);
      recalculateFromActive();
    };

    const subNew = client.on("message.new", handleIncoming);
    const subNotif = client.on("notification.message_new", handleIncoming);
    const subRead = client.on("message.read", handleRead);
    const subMarkRead = client.on("notification.mark_read", handleRead);
    window.addEventListener("leafsty:channel-read", handleLocalRead);

    return () => {
      subNew.unsubscribe();
      subNotif.unsubscribe();
      subRead.unsubscribe();
      subMarkRead.unsubscribe();
      window.removeEventListener("leafsty:channel-read", handleLocalRead);
    };


    fetchInitialUnreadDms();

    const handleIncoming = (event: any) => {
      const msg = event?.message;
      const msgId = String(msg?.id || "");
      const senderId = String(msg?.user?.id || event?.user?.id || "");
      const cid = String(event?.cid || event?.channel_id || msg?.cid || "");

      if (!msgId || senderId === me) return;
      if (seenMsgIdsRef.current.has(msgId)) return;
      seenMsgIdsRef.current.add(msgId);

      const chObj = (client as any).activeChannels?.[cid] || event?.channel;
      if (!isDmChannel(cid, chObj)) return;

      setUnreadDmCount((prev) => prev + 1);
    };

    const handleRead = (event: any) => {
      const readerId = String(event?.user?.id || "");
      if (readerId && readerId !== me) return;
      markChannelTimestamp(event?.cid || event?.channel_id || "");
      recalculateFromActive();
    };

    const subNew = client.on("message.new", handleIncoming);
    const subNotif = client.on("notification.message_new", handleIncoming);
    const subRead = client.on("message.read", handleRead);
    const subMarkRead = client.on("notification.mark_read", handleRead);

    return () => {
      subNew.unsubscribe();
      subNotif.unsubscribe();
      subRead.unsubscribe();
      subMarkRead.unsubscribe();
    };
  }, [client]);

  useEffect(() => {
    if (typeof document === "undefined") return;

    document.title =
      unreadDmCount > 0 ? `(${unreadDmCount}) ${baseTitle}` : baseTitle;

    const renderFavicon = (img: HTMLImageElement | null) => {
      const size = 64;
      const canvas = document.createElement("canvas");
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      ctx.clearRect(0, 0, size, size);

      if (img && img.complete && img.naturalWidth > 0) {
        ctx.drawImage(img, 0, 0, size, size);
      } else {
        ctx.fillStyle = "#059669";
        ctx.beginPath();
        ctx.roundRect(0, 0, size, size, 16);
        ctx.fill();
        ctx.fillStyle = "#ffffff";
        ctx.font = "bold 38px sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("L", size / 2, size / 2 + 2);
      }

      if (unreadDmCount > 0) {
        const label = unreadDmCount > 9 ? "9+" : String(unreadDmCount);
        const radius = 17;
        const cx = size - radius;
        const cy = size - radius;

        ctx.beginPath();
        ctx.arc(cx, cy, radius + 2.5, 0, Math.PI * 2);
        ctx.fillStyle = "#071410";
        ctx.fill();

        ctx.beginPath();
        ctx.arc(cx, cy, radius, 0, Math.PI * 2);
        ctx.fillStyle = "#ef4444";
        ctx.fill();

        ctx.fillStyle = "#ffffff";
        ctx.font = label.length > 1 ? "900 20px sans-serif" : "900 24px sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(label, cx, cy + 1);
      }

      const dataUrl = canvas.toDataURL("image/png");

      const existingLinks = Array.from(
        document.querySelectorAll("link[rel*='icon']")
      ) as HTMLLinkElement[];

      if (existingLinks.length === 0) {
        const link = document.createElement("link");
        link.rel = "icon";
        link.type = "image/png";
        link.href = dataUrl;
        document.head.appendChild(link);
      } else {
        existingLinks.forEach((link) => {
          link.type = "image/png";
          link.href = dataUrl;
        });
      }
    };

    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => renderFavicon(img);
    img.onerror = () => {
      if (img.src.endsWith(baseIconSrc) && baseIconSrc !== "/favicon.ico") {
        img.src = "/favicon.ico";
      } else {
        renderFavicon(null);
      }
    };
    img.src = baseIconSrc;
  }, [unreadDmCount, baseIconSrc, baseTitle]);

  return null;
}
