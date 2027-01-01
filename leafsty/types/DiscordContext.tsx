"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import type { Channel } from "stream-chat";
import ServerSettingsModal from "../components/ServerSettingsModal";

export interface ServerRole {
  id: string;
  name: string;
  color: string;
  icon?: string;
  hoist?: boolean;
  canPostAnnouncements?: boolean;
  canManageChannels?: boolean;
  canModerate?: boolean;
}
export type ServerChannelKind =
  | "text"
  | "announcement"
  | "rules"
  | "forum"
  | "voice";

export interface ServerObject {
  id?: string;
  name: string;
  image?: string;
  ownerId?: string;
  isDefault?: boolean;
  roles?: ServerRole[];
  memberRoles?: Record<string, string[]>;
  rulesText?: string;
  agreedUserIds?: string[];
  visibility?: "public" | "private";
  description?: string;
  category?: "Community" | "Gaming" | "Tech" | "Art & Music" | "Study";
  banner?: string;
}

export interface ServerContextMenuState {
  server: ServerObject;
  x: number;
  y: number;
}

export const DEFAULT_LEAFSTY_SERVER: ServerObject = {
  id: "leafsty-leafers",
  name: "Leafsty Leafers",
  image: "/logoEyes.png",
  isDefault: true,
};

const SERVERS_STORAGE_KEY = "leafsty_servers_v1";

interface DiscordContextType {
  viewMode: "dms" | "server";
  server: ServerObject | null;
  settingsServer: ServerObject | null;
  setSettingsServer: (server: ServerObject | null) => void;
  activeServer: ServerObject | null;
  servers: ServerObject[];
  changeServer: (server: ServerObject | null) => void;
  setActiveServer: (server: ServerObject | null) => void;
  addServer: (server: ServerObject) => void;
  updateServer: (updated: ServerObject) => void;
  renameServer: (serverKey: string, newName: string) => void;
  leaveServer: (serverKey: string) => void;
  activeChannel: Channel | null;
  setActiveChannel: (channel: Channel | null) => void;
  serverContextMenu: ServerContextMenuState | null;
  openServerContextMenu: (
    e: React.MouseEvent,
    server: ServerObject
  ) => void;
  closeServerContextMenu: () => void;
}

const DiscordContext = createContext<DiscordContextType>({
  viewMode: "dms",
  server: null,
  activeServer: null,
  servers: [DEFAULT_LEAFSTY_SERVER],
  changeServer: () => {},
  setActiveServer: () => {},
  addServer: () => {},
  updateServer: () => {},
  renameServer: () => {},
  leaveServer: () => {},
  activeChannel: null,
  setActiveChannel: () => {},
  serverContextMenu: null,
  openServerContextMenu: () => {},
  closeServerContextMenu: () => {},
  settingsServer: null,
  setSettingsServer: () => {},
});

export const DiscordContextProvider = ({
  children,
}: {
  children: React.ReactNode;
}) => {
  const [activeServer, setActiveServerState] = useState<ServerObject | null>(
    null
  );
  const [activeChannel, setActiveChannel] = useState<Channel | null>(null);
  const [customServers, setCustomServers] = useState<ServerObject[]>([]);
  const [serverContextMenu, setServerContextMenu] =
    useState<ServerContextMenuState | null>(null);
  const [renameModalServer, setRenameModalServer] =
    useState<ServerObject | null>(null);
  const [renameDraft, setRenameDraft] = useState("");
  const [settingsServer, setSettingsServer] = useState<ServerObject | null>(null);

  useEffect(() => {
    try {
      const saved = JSON.parse(
        localStorage.getItem(SERVERS_STORAGE_KEY) || "[]"
      );
      if (Array.isArray(saved)) {
        setCustomServers(
          saved.filter(
            (s: any) =>
              s?.name &&
              String(s.id || s.name).toLowerCase() !== "leafsty-leafers" &&
              String(s.name).toLowerCase() !== "leafsty leafers"
          )
        );
      }
    } catch {}
  }, []);

  const persistServers = (next: ServerObject[]) => {
    setCustomServers(next);
    try {
      localStorage.setItem(SERVERS_STORAGE_KEY, JSON.stringify(next));
    } catch {}
  };

  const changeServer = (nextServer: ServerObject | null) => {
    const prevKey = String(activeServer?.id || activeServer?.name || "");
    const nextKey = String(nextServer?.id || nextServer?.name || "");
    setActiveServerState(nextServer);
    if (prevKey !== nextKey) {
      setActiveChannel(null);
    }
  };

  const addServer = (srv: ServerObject) => {
    const key = String(srv.id || srv.name).toLowerCase();
    if (!key || key === "leafsty-leafers" || key === "leafsty leafers") return;
    const exists = customServers.some(
      (s) => String(s.id || s.name).toLowerCase() === key
    );
    if (!exists) {
      persistServers([...customServers, srv]);
    }
  };

  const updateServer = (updated: ServerObject) => {
    const key = String(updated.id || updated.name).toLowerCase();
    if (!key) return;
    persistServers(
      customServers.map((s) =>
        String(s.id || s.name).toLowerCase() === key ? updated : s
      )
    );
    if (
      activeServer &&
      String(activeServer.id || activeServer.name).toLowerCase() === key
    ) {
      setActiveServerState(updated);
    }
  };

  const renameServer = (serverKey: string, newName: string) => {
    const clean = newName.trim();
    if (!clean) return;
    const target = serverKey.toLowerCase();
    if (target === "leafsty-leafers" || target === "leafsty leafers") return;

    const updated = customServers.map((s) => {
      const k = String(s.id || s.name).toLowerCase();
      return k === target ? { ...s, name: clean } : s;
    });
    persistServers(updated);

    if (
      activeServer &&
      String(activeServer.id || activeServer.name).toLowerCase() === target
    ) {
      setActiveServerState({ ...activeServer, name: clean });
    }
  };

  const leaveServer = (serverKey: string) => {
    const target = serverKey.trim().toLowerCase();
    if (!target || target === "leafsty-leafers" || target === "leafsty leafers") return;

    try {
      const leftMap = JSON.parse(
        localStorage.getItem("leafsty_left_servers") || "{}"
      );
      leftMap[target] = true;
      localStorage.setItem("leafsty_left_servers", JSON.stringify(leftMap));
    } catch {}

    const filtered = customServers.filter(
      (s) => String(s.id || s.name).trim().toLowerCase() !== target
    );
    persistServers(filtered);

    if (
      activeServer &&
      String(activeServer.id || activeServer.name).trim().toLowerCase() === target
    ) {
      setActiveServerState(null);
      setActiveChannel(null);
    }

    window.dispatchEvent(
      new CustomEvent("leafsty:leave-server", { detail: { serverKey: target } })
    );
  };
  const openServerContextMenu = (
    e: React.MouseEvent,
    srv: ServerObject
  ) => {
    e.preventDefault();
    e.stopPropagation();
    const x = Math.min(e.clientX, window.innerWidth - 210);
    const y = Math.min(e.clientY, window.innerHeight - 230);
    setServerContextMenu({ server: srv, x, y });
  };

  const closeServerContextMenu = () => setServerContextMenu(null);

  useEffect(() => {
    if (!serverContextMenu) return;
    const close = () => setServerContextMenu(null);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    window.addEventListener("click", close);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("click", close);
      window.removeEventListener("keydown", onKey);
    };
  }, [serverContextMenu]);

  const servers = [DEFAULT_LEAFSTY_SERVER, ...customServers];
  const viewMode = activeServer ? "server" : "dms";

  return (
    <DiscordContext.Provider
      value={{
        viewMode,
        server: activeServer,
        activeServer,
        servers,
        changeServer,
        setActiveServer: changeServer,
        addServer,
        updateServer,
        renameServer,
        leaveServer,
        activeChannel,
        setActiveChannel,
        serverContextMenu,
        openServerContextMenu,
        closeServerContextMenu,
        settingsServer,
        setSettingsServer,
      }}
    >
      {children}

      {serverContextMenu && (
        <div
          style={{
            top: serverContextMenu.y,
            left: serverContextMenu.x,
          }}
          onClick={(e) => e.stopPropagation()}
          onContextMenu={(e) => e.preventDefault()}
          className="fixed z-50 w-48 rounded-xl bg-[#061410] border border-emerald-500/30 shadow-2xl p-1.5 text-xs font-bold text-emerald-50 select-none"
        >
          <div className="px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider text-emerald-400/75 truncate">
            {serverContextMenu.server.name}
          </div>

          <button
            type="button"
            onClick={() => {
              changeServer(serverContextMenu.server);
              closeServerContextMenu();
            }}
            className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-emerald-500/20 text-emerald-100 transition cursor-pointer"
          >
            Open Server
          </button>

          <button
            type="button"
            onClick={() => {
              const key = String(
                serverContextMenu.server.id || serverContextMenu.server.name
              );
              navigator.clipboard?.writeText(key).catch(() => {});
              closeServerContextMenu();
            }}
            className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-emerald-500/20 text-emerald-100 transition cursor-pointer"
          >
            Copy Server ID
          </button>

          {!serverContextMenu.server.isDefault &&
            String(serverContextMenu.server.id || "").toLowerCase() !==
              "leafsty-leafers" && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setRenameDraft(serverContextMenu.server.name || "");
                    setRenameModalServer(serverContextMenu.server);
                    closeServerContextMenu();
                  }}
                  className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-emerald-500/20 text-emerald-100 transition cursor-pointer"
                >
                  Rename Server
                </button>

                <div className="my-1 border-t border-emerald-500/15" />

                <button
                  type="button"
                  onClick={() => {
                    const key = String(
                      serverContextMenu.server.id ||
                        serverContextMenu.server.name
                    );
                    leaveServer(key);
                    closeServerContextMenu();
                  }}
                  className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-red-500/20 text-red-400 transition cursor-pointer"
                >
                  Leave Server
                </button>
              </>
            )}
        </div>
      )}

      {renameModalServer && (
        <div
          onClick={() => setRenameModalServer(null)}
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={(e) => {
              e.preventDefault();
              const key = String(
                renameModalServer.id || renameModalServer.name
              );
              if (renameDraft.trim()) {
                renameServer(key, renameDraft.trim());
                window.dispatchEvent(new Event("leafsty:server-updated"));
              }
              setRenameModalServer(null);
            }}
            className="w-full max-w-sm rounded-2xl bg-[#081914] border border-emerald-500/30 p-5 text-emerald-50 shadow-2xl space-y-4"
          >
            <div>
              <h3 className="text-sm font-extrabold text-white">
                Rename Server
              </h3>
              <p className="text-xs text-emerald-300/70 mt-0.5">
                Choose a new name for{" "}
                <span className="font-bold text-emerald-200">
                  {renameModalServer.name}
                </span>
              </p>
            </div>

            <input
              type="text"
              value={renameDraft}
              onChange={(e) => setRenameDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Escape") setRenameModalServer(null);
              }}
              placeholder="Server name"
              autoFocus
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#0d261e] border border-emerald-500/30 text-sm text-emerald-50 placeholder:text-emerald-300/40 focus:outline-none focus:border-emerald-400"
            />

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setRenameModalServer(null)}
                className="px-3.5 py-2 rounded-xl bg-[#0d261e] hover:bg-emerald-500/15 border border-emerald-500/25 text-xs font-bold text-emerald-200 transition cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!renameDraft.trim()}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-45 text-white text-xs font-extrabold transition cursor-pointer"
              >
                Save Name
              </button>
            </div>
          </form>
        </div>
      )}

      <ServerSettingsModal
        server={settingsServer}
        onClose={() => setSettingsServer(null)}
        onUpdateServer={(updated) => updateServer(updated)}
        onLeaveServer={(key) => leaveServer(key)}
      />
    </DiscordContext.Provider>
  );
};

export const useDiscordContext = () => useContext(DiscordContext);