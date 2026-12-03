"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useChatContext } from "stream-chat-react";
import {
  useDiscordContext,
  ServerObject,
  DEFAULT_LEAFSTY_SERVER,
} from "../types/DiscordContext";
import { Plus } from "lucide-react";

export default function ServerList() {
  const router = useRouter();
  const { client } = useChatContext();
  const {
    activeServer,
    setActiveServer,
    changeServer,
    setActiveChannel,
    openServerContextMenu,
    closeServerContextMenu,
  } = useDiscordContext() as any;
  const updateServer = changeServer || setActiveServer;

  const [serverList, setServerList] = useState<ServerObject[]>([
    DEFAULT_LEAFSTY_SERVER,
  ]);
  const searchParams = useSearchParams();
  const showCreateServer = searchParams.get("createServer") === "true";

  const loadServerList = useCallback(async (): Promise<void> => {
    let leftServers: Record<string, boolean> = {};
    try {
      leftServers = JSON.parse(
        localStorage.getItem("leafsty_left_servers") || "{}"
      );
    } catch {}

    const serversMap = new Map<string, ServerObject>();
    serversMap.set("leafsty-leafers", DEFAULT_LEAFSTY_SERVER);

    try {
      const savedLocal = JSON.parse(
        localStorage.getItem("leafsty_servers_v1") || "[]"
      );
      if (Array.isArray(savedLocal)) {
        for (const s of savedLocal) {
          const k = String(s?.id || s?.name || "").trim().toLowerCase();
          if (k && !leftServers[k] && k !== "leafsty-leafers" && !serversMap.has(k)) {
            serversMap.set(k, s);
          }
        }
      }
    } catch {}

    const hasToken = Boolean((client as any)?.tokenManager?.token);
    if (!client || !client.userID || !hasToken) {
      setServerList(Array.from(serversMap.values()));
      return;
    }

    try {
      const channels = await (client as any).queryChannels({
        filter_conditions: {
          type: { $in: ["team", "messaging"] },
          members: { $in: [client.userID] },
        },
        sort: [{ field: "last_message_at", direction: -1 }],
        watch: false,
        state: true,
        limit: 40,
      });   

      const inMemoryChannels = Object.values(
        (client as any).activeChannels || {}
      );

      const list = Array.isArray(channels)
        ? channels
        : (channels as any)?.channels || [];
      const allItems = [...list, ...inMemoryChannels];

      allItems.forEach((item: any) => {
        const ch = item.channel || item;
        const custom = ch.custom || ch.data?.custom || ch.data || {};
        const serverName = custom.server || ch.data?.server || ch.server;

        if (serverName) {
          const key = String(serverName).trim().toLowerCase();
          if (leftServers[key]) return;
          if (key === "leafsty-leafers" || key === "leafsty leafers") return;
          if (!serversMap.has(key)) {
            serversMap.set(key, {
              id: serverName,
              name: serverName,
              image: ch.image || ch.data?.image || custom.image || "",
            });
          }
        }
      });

      setServerList((prev) => {
        for (const existing of prev) {
          const k = String(existing.id || existing.name || "")
            .trim()
            .toLowerCase();
          if (k && !leftServers[k] && !serversMap.has(k)) {
            serversMap.set(k, existing);
          }
        }
        return Array.from(serversMap.values());
      });
    } catch (error) {
      console.error("Error loading server list:", error);
      setServerList(Array.from(serversMap.values()));
    }
  }, [client]);

    useEffect(() => {
    loadServerList();
    if (!client) return;

    const handleChannelCreated = (event: any) => {
      const ch = event?.channel;
      const custom = ch?.custom || ch?.data?.custom || ch?.data || {};
      const serverName = custom.server || ch?.data?.server || ch?.server;

      if (serverName) {
        const key = String(serverName).trim().toLowerCase();
        try {
          const leftMap = JSON.parse(
            localStorage.getItem("leafsty_left_servers") || "{}"
          );
          if (leftMap[key]) {
            delete leftMap[key];
            localStorage.setItem("leafsty_left_servers", JSON.stringify(leftMap));
          }
        } catch {}

        if (key !== "leafsty-leafers" && key !== "leafsty leafers") {
          const newSrv: ServerObject = {
            id: serverName,
            name: serverName,
            image: ch?.image || ch?.data?.image || custom.image || "",
          };
          try {
            const saved = JSON.parse(
              localStorage.getItem("leafsty_servers_v1") || "[]"
            );
            if (
              Array.isArray(saved) &&
              !saved.some(
                (s: any) =>
                  String(s?.id || s?.name || "").trim().toLowerCase() === key
              )
            ) {
              saved.push(newSrv);
              localStorage.setItem("leafsty_servers_v1", JSON.stringify(saved));
            }
          } catch {}

          setServerList((prev) => {
            const exists = prev.some(
              (s) => String(s.id || s.name || "").trim().toLowerCase() === key
            );
            return exists ? prev : [...prev, newSrv];
          });
        }
      }
    };

    const handleLeaveEvent = async (e: any) => {
      const target = String(e?.detail?.serverKey || "").trim().toLowerCase();
      if (!target) return;
      setServerList((prev) =>
        prev.filter(
          (s) => String(s.id || s.name || "").trim().toLowerCase() !== target
        )
      );
      try {
        const res = await (client as any).queryChannels({
          filter_conditions: {
            type: { $in: ["team", "messaging"] },
            members: { $in: [client.userID] },
          },
          limit: 50,
        });   
        const list = Array.isArray(res) ? res : res?.channels || [];
        for (const ch of list) {
          const srv = String(
            ch?.data?.server || ch?.data?.serverId || ch?.data?.custom?.server || ""
          )
            .trim()
            .toLowerCase();
          if (srv === target) {
            await ch.removeMembers?.([client.userID]).catch(() => {});
            await ch.hide?.().catch(() => {});
          }
        }
      } catch {}
    };

    const subAdded = client.on("notification.added_to_channel", handleChannelCreated);
    const subCreated = client.on("channel.created", handleChannelCreated);
    window.addEventListener("leafsty:server-updated", loadServerList);
    window.addEventListener("leafsty:leave-server", handleLeaveEvent);

    return () => {
      subAdded.unsubscribe();
      subCreated.unsubscribe();
      window.removeEventListener("leafsty:server-updated", loadServerList);
      window.removeEventListener("leafsty:leave-server", handleLeaveEvent);
    };
  }, [client, showCreateServer, loadServerList]);

  return (
    <aside className="w-[74px] bg-[#0f241d] border-r border-emerald-950 flex flex-col items-center py-4 select-none shrink-0 z-20">
      <button
        type="button"
        onClick={() => {
          closeServerContextMenu?.();
          updateServer?.(null);
          setActiveChannel?.(null);
        }}
        onContextMenu={(e) => {
          e.preventDefault();
          closeServerContextMenu?.();
        }}
        title="Home & Direct Messages"
        className="relative group mb-2 cursor-pointer"
      >
        <span
          className={`absolute -left-3.5 top-1/2 -translate-y-1/2 w-1.5 rounded-r-full bg-emerald-400 transition-all ${
            !activeServer
              ? "h-7 opacity-100"
              : "h-0 opacity-0 group-hover:h-4 group-hover:opacity-70"
          }`}
        />
        <div
          className={`w-12 h-12 flex items-center justify-center rounded-2xl transition-all shadow-sm ${
            !activeServer
              ? "bg-emerald-500 text-white shadow-emerald-500/30"
              : "bg-[#18352b] text-emerald-200 hover:bg-emerald-600 hover:text-white"
          }`}
        >
          <img
            src="/logo.png"
            alt="Leafsty"
            className="w-7 h-7 object-contain"
          />
        </div>
      </button>

      <div className="w-7 h-[1px] bg-emerald-800/70 my-2" />

      <div className="flex-1 w-full flex flex-col items-center space-y-2.5 overflow-y-auto py-1">
        {serverList.map((srv) => {
          const isSelected =
            String(activeServer?.id || activeServer?.name || "").toLowerCase() ===
            String(srv.id || srv.name || "").toLowerCase();
          const initials = (srv.name || "Server")
            .split(" ")
            .filter(Boolean)
            .map((w: string) => w[0])
            .join("")
            .slice(0, 2)
            .toUpperCase();

          return (
            <button
              key={srv.id || srv.name}
              type="button"
              onClick={() => {
                closeServerContextMenu?.();
                updateServer?.(srv);
                setActiveChannel?.(null);
              }}
              onContextMenu={(e) => openServerContextMenu?.(e, srv)}
              title={`${srv.name} (Right-click for Server Settings & Options)`}
              className="relative group cursor-pointer"
            >
              <span
                className={`absolute -left-3.5 top-1/2 -translate-y-1/2 w-1.5 rounded-r-full bg-emerald-400 transition-all ${
                  isSelected
                    ? "h-7 opacity-100"
                    : "h-0 opacity-0 group-hover:h-4 group-hover:opacity-70"
                }`}
              />
              {srv.image ? (
                <img
                  src={srv.image}
                  alt={srv.name}
                  className={`w-12 h-12 object-cover rounded-2xl transition-all ${
                    isSelected
                      ? "ring-2 ring-emerald-400 ring-offset-2 ring-offset-[#0f241d]"
                      : "opacity-85 group-hover:opacity-100"
                  }`}
                />
              ) : (
                <div
                  className={`w-12 h-12 flex items-center justify-center rounded-2xl font-bold text-sm transition-all ${
                    isSelected
                      ? "bg-emerald-500 text-white shadow-md shadow-emerald-500/25"
                      : "bg-[#18352b] text-emerald-100 hover:bg-emerald-600 hover:text-white"
                  }`}
                >
                  {initials}
                </div>
              )}
            </button>
          );
        })}

        <button
          type="button"
          onClick={() => {
            router.push("/?createServer=true");
            window.dispatchEvent(new Event("leafsty:open-create-server"));
          }}
          title="Create a New Server"
          className="mt-1 w-12 h-12 flex items-center justify-center rounded-2xl border border-dashed border-emerald-600/70 bg-[#142d24] text-emerald-400 hover:bg-emerald-600 hover:border-emerald-500 hover:text-white transition-all cursor-pointer"
        >
          <Plus className="w-5 h-5" />
        </button>
      </div>
    </aside>
  );
}
