"use client";

import React, { useEffect, useState } from "react";
import {
  StreamVideo,
  StreamVideoClient,
  StreamCall,
  Call,
  useCallStateHooks,
  ParticipantView,
  ParticipantsAudio,
} from "@stream-io/video-react-sdk";
import "@stream-io/video-react-sdk/dist/css/styles.css";
import {
  Mic,
  MicOff,
  Video,
  VideoOff,
  PhoneOff,
  MonitorUp,
  ShieldCheck,
  Maximize2,
  Minimize2,
  PictureInPicture2,
} from "lucide-react";
import { playSoundFile } from "../utils/leafstySounds";

interface LeafstyCallStageProps {
  channel: any;
  currentUserId: string;
  currentUserImage?: string;
  peerName?: string;
  peerImage?: string;
  roomLabel: string;
  startWithVideo?: boolean;
  minimized?: boolean;
  onToggleMinimize?: () => void;
  onLeave: () => void;
}

export default function LeafstyCallStage({
  channel,
  currentUserId,
  currentUserImage,
  peerName,
  peerImage,
  roomLabel,
  startWithVideo = false,
  minimized = false,
  onToggleMinimize,
  onLeave,
}: LeafstyCallStageProps) {
  const [videoClient, setVideoClient] = useState<StreamVideoClient | null>(
    null
  );
  const [call, setCall] = useState<Call | null>(null);
  const [errorText, setErrorText] = useState<string | null>(null);

  useEffect(() => {
    if (!channel?.id || !currentUserId) return;
    let active = true;
    let createdCall: Call | null = null;

    (async () => {
      try {
        const apiKey = process.env.NEXT_PUBLIC_STREAM_API_KEY || "";
        if (!apiKey) {
          setErrorText("Missing Stream API key");
          return;
        }

        const res = await fetch("/api/token", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ userId: currentUserId }),
        });
        const data = await res.json();
        if (!res.ok || !data?.token) {
          setErrorText(data?.error || "Could not get call token");
          return;
        }

        if (!active) return;

        const createdClient = StreamVideoClient.getOrCreateInstance({
          apiKey,
          user: {
            id: currentUserId.toLowerCase(),
            name: currentUserId,
            image: currentUserImage || undefined,
          },
          token: data.token,
        });

        const safeCallId = String(channel.id)
          .replace(/[^a-zA-Z0-9_-]/g, "_")
          .slice(0, 60);

        createdCall = createdClient.call("default", `leafsty_${safeCallId}`);

        await createdCall.microphone.enable().catch(() => {});
        if (startWithVideo) {
          await (createdCall.camera as any)
            .setConstraints?.({
              facingMode: "user",
              width: { ideal: 1280, max: 1920 },
              height: { ideal: 720, max: 1080 },
              frameRate: { ideal: 30 },
            })
            ?.catch(() => {});
          await createdCall.camera.enable().catch(() => {});
        } else {
          await createdCall.camera.disable().catch(() => {});
        }

        await createdCall.join({ create: true });

        try {
          await (createdCall as any).updatePublishOptions?.({
            video: {
              maxBitrate: 2500000,
              maxFramerate: 30,
              scaleResolutionDownBy: 1,
            },
          });
          const localStream = (createdCall.camera as any)?.state?.mediaStream;
          const videoTrack = localStream?.getVideoTracks?.()?.[0];
          if (videoTrack?.applyConstraints) {
            await videoTrack.applyConstraints({
              width: { ideal: 1280, max: 1920 },
              height: { ideal: 720, max: 1080 },
              frameRate: { ideal: 30 },
            });
          }
        } catch {}

        if (!active) {
          await createdCall.leave().catch(() => {});
          return;
        }

        setVideoClient(createdClient);
        setCall(createdCall);
      } catch (err: any) {
        if (active) {
          setErrorText(err?.message || "Failed to connect call");
        }
      }
    })();

    return () => {
      active = false;
      createdCall?.leave().catch(() => {});
    };
  }, [channel?.id, currentUserId, currentUserImage, startWithVideo]);

  if (errorText) {
    return (
      <section
        style={{
          position: "absolute",
          inset: 0,
          zIndex: 40,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          gap: "12px",
        }}
        className="bg-[#07110d] text-white p-6"
      >
        <p className="text-sm font-bold text-red-400">{errorText}</p>
        <button
          type="button"
          onClick={onLeave}
          className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-xs font-extrabold cursor-pointer"
        >
          Close Call
        </button>
      </section>
    );
  }

  if (!videoClient || !call) {
    return (
      <section
        style={{
          position: "absolute",
          inset: 0,
          zIndex: 40,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          gap: "10px",
        }}
        className="bg-[#07110d] text-white p-6"
      >
        <div className="w-8 h-8 rounded-full border-2 border-emerald-400 border-t-transparent animate-spin" />
        <p className="text-xs font-bold text-emerald-300">
          Connecting encrypted call...
        </p>
      </section>
    );
  }

  return (
    <StreamVideo client={videoClient}>
      <StreamCall call={call}>
        <LeafstyCallRoomUI
          call={call}
          currentUserId={currentUserId}
          currentUserImage={currentUserImage}
          peerName={peerName}
          peerImage={peerImage}
          roomLabel={roomLabel}
          minimized={minimized}
          onToggleMinimize={onToggleMinimize}
          onLeave={onLeave}
        />
      </StreamCall>
    </StreamVideo>
  );
}
function LeafstyCallRoomUI({
  call,
  currentUserId,
  currentUserImage,
  peerName,
  peerImage,
  roomLabel,
  minimized,
  onToggleMinimize,
  onLeave,
}: {
  call: Call;
  currentUserId: string;
  currentUserImage?: string;
  peerName?: string;
  peerImage?: string;
  roomLabel: string;
  minimized?: boolean;
  onToggleMinimize?: () => void;
  onLeave: () => void;
}) {
  const {
    useLocalParticipant,
    useRemoteParticipants,
    useMicrophoneState,
    useCameraState,
    useScreenShareState,
    useHasOngoingScreenShare,
  } = useCallStateHooks();

  const localParticipant = useLocalParticipant();
  const remoteParticipants = useRemoteParticipants();
  const { microphone, isMute: isMicMuted } = useMicrophoneState();
  const { camera, isMute: isCamMuted } = useCameraState();
  const { screenShare, status: screenStatus } = useScreenShareState();
  const hasOngoingScreenShare = useHasOngoingScreenShare();

  const [playedJoinSound, setPlayedJoinSound] = useState(false);

  const localUserId = String(
    localParticipant?.userId || currentUserId || ""
  ).toLowerCase();

  const uniqueRemotes = Array.from(
    new Map(
      (Array.isArray(remoteParticipants) ? remoteParticipants : [])
        .filter(
          (p: any) =>
            p?.userId && String(p.userId).toLowerCase() !== localUserId
        )
        .map((p: any) => [String(p.userId).toLowerCase(), p])
    ).values()
  );

  const remotePeer = uniqueRemotes.length > 0 ? uniqueRemotes[0] : null;
  const peerConnected = Boolean(remotePeer);
  const micOn = !isMicMuted;
  const camOn = !isCamMuted;
  const sharingScreen = screenStatus === "enabled";

  useEffect(() => {
    if (!call?.on) return;
    const handleClosed = () => {
      try {
        sessionStorage.removeItem("leafsty_active_call");
        localStorage.removeItem("leafsty_active_call");
      } catch {}
      onLeave();
    };
    const unsubEnded = call.on("call.ended", handleClosed);
    const unsubRejected = call.on("call.rejected", handleClosed);
    return () => {
      unsubEnded?.();
      unsubRejected?.();
    };
  }, [call, onLeave]);

  useEffect(() => {
    if (peerConnected && !playedJoinSound) {
      setPlayedJoinSound(true);
      playSoundFile("join.wav", { volume: 0.75 });
    }
  }, [peerConnected, playedJoinSound]);

  const hasScreenTrack = (p: any) =>
    Boolean(
      p?.screenShareStream ||
        (Array.isArray(p?.publishedTracks) &&
          p.publishedTracks.some(
            (t: any) =>
              t === 3 ||
              t === "3" ||
              String(t).toLowerCase().includes("screen")
          ))
    );

  const remoteScreenSharer = uniqueRemotes.find((p: any) => hasScreenTrack(p));
  const activeScreenSharer =
    remoteScreenSharer ||
    (hasScreenTrack(localParticipant) || sharingScreen
      ? localParticipant
      : null) ||
    (hasOngoingScreenShare && remotePeer ? remotePeer : null);

  const [pipPref, setPipPref] = useState<"ask" | "allow" | "deny">(() => {
    try {
      const saved = localStorage.getItem("leafsty_auto_pip");
      if (saved === "allow" || saved === "deny") return saved;
    } catch {}
    return "ask";
  });

  const pipWindowRef = React.useRef<Window | null>(null);

  const openDiscordPipPopout = React.useCallback(async () => {
    try {
      const docPip = (window as any).documentPictureInPicture;
      if (!docPip?.requestWindow) return;

      if (pipWindowRef.current && !pipWindowRef.current.closed) {
        pipWindowRef.current.focus();
        return;
      }

      const pipWin: Window = await docPip.requestWindow({
        width: 340,
        height: 230,
      });
      pipWindowRef.current = pipWin;

      pipWin.document.title = `${roomLabel} — Leafsty Call`;
      pipWin.document.body.style.cssText =
        "margin:0;background:#071410;color:#ecfdf5;font-family:system-ui,sans-serif;display:flex;flex-direction:column;height:100vh;overflow:hidden;user-select:none;";

      const container = pipWin.document.createElement("div");
      container.style.cssText =
        "flex:1;display:flex;flex-direction:column;justify-content:space-between;padding:12px;gap:8px;";

      const header = pipWin.document.createElement("div");
      header.style.cssText =
        "display:flex;align-items:center;justify-content:space-between;font-size:12px;font-weight:800;";
      header.innerHTML = `<span style="display:flex;align-items:center;gap:6px;"><span style="width:8px;height:8px;border-radius:999px;background:#34d399;display:inline-block;"></span>${roomLabel}</span><span style="font-size:10px;color:#6ee7b7;">E2EE PiP</span>`;

      const stage = pipWin.document.createElement("div");
      stage.style.cssText =
        "flex:1;border-radius:14px;background:#0d1c16;border:1px solid rgba(16,185,129,0.25);display:flex;align-items:center;justify-content:center;overflow:hidden;position:relative;";

      const activeStream =
        (activeScreenSharer as any)?.screenShareStream ||
        (remotePeer as any)?.videoStream ||
        (localParticipant as any)?.videoStream ||
        null;

      if (activeStream) {
        const vid = pipWin.document.createElement("video");
        vid.autoplay = true;
        vid.muted = true;
        vid.playsInline = true;
        vid.srcObject = activeStream;
        vid.style.cssText =
          "width:100%;height:100%;object-fit:contain;background:#000;";
        stage.appendChild(vid);
        vid.play().catch(() => {});
      } else {
        const label = remotePeer?.name || peerName || roomLabel || "Call";
        stage.innerHTML = `<div style="width:52px;height:52px;border-radius:999px;background:#059669;color:#fff;display:flex;align-items:center;justify-content:center;font-weight:900;font-size:20px;">${label
          .charAt(0)
          .toUpperCase()}</div>`;
      }

      const controls = pipWin.document.createElement("div");
      controls.style.cssText =
        "display:flex;align-items:center;justify-content:center;gap:10px;";

      const muteBtn = pipWin.document.createElement("button");
      muteBtn.textContent = micOn ? "Mute" : "Unmute";
      muteBtn.style.cssText =
        "flex:1;padding:7px 10px;border-radius:10px;border:1px solid rgba(16,185,129,0.3);background:#0d261e;color:#ecfdf5;font-size:11px;font-weight:800;cursor:pointer;";
      muteBtn.onclick = async () => {
        await microphone.toggle().catch(() => {});
        muteBtn.textContent =
          muteBtn.textContent === "Mute" ? "Unmute" : "Mute";
      };

      const endBtn = pipWin.document.createElement("button");
      endBtn.textContent = "Leave Call";
      endBtn.style.cssText =
        "padding:7px 12px;border-radius:10px;border:none;background:#dc2626;color:#fff;font-size:11px;font-weight:800;cursor:pointer;";
      endBtn.onclick = async () => {
        playSoundFile("leave.wav", { volume: 0.75 });
        await call.leave().catch(() => {});
        pipWin.close();
        onLeave();
      };

      controls.append(muteBtn, endBtn);
      container.append(header, stage, controls);
      pipWin.document.body.appendChild(container);

      pipWin.addEventListener("pagehide", () => {
        pipWindowRef.current = null;
      });
    } catch {}
  }, [
    roomLabel,
    activeScreenSharer,
    remotePeer,
    localParticipant,
    peerName,
    micOn,
    microphone,
    call,
    onLeave,
  ]);

  const savePipPref = (choice: "allow" | "deny") => {
    setPipPref(choice);
    try {
      localStorage.setItem("leafsty_auto_pip", choice);
    } catch {}
  };

  useEffect(() => {
    const onVisChange = () => {
      if (
        document.visibilityState === "hidden" &&
        document.hidden &&
        !document.hasFocus() &&
        pipPref === "allow"
      ) {
        openDiscordPipPopout();
      }
    };
    document.addEventListener("visibilitychange", onVisChange);
    return () => {
      document.removeEventListener("visibilitychange", onVisChange);
    };
  }, [openDiscordPipPopout, pipPref]);

  useEffect(() => {
    return () => {
      if (pipWindowRef.current && !pipWindowRef.current.closed) {
        pipWindowRef.current.close();
        pipWindowRef.current = null;
      }
    };
  }, []);

  const participantHasCam = (p: any) =>
    Boolean(
      p?.videoStream ||
        (Array.isArray(p?.publishedTracks) &&
          p.publishedTracks.some(
            (t: any) =>
              t === 2 || t === "2" || String(t).toLowerCase() === "video"
          ))
    );

  const localHasCam = Boolean(localParticipant?.videoStream || camOn);
  const remoteHasCam = participantHasCam(remotePeer);
  const renderAvatar = (
    name: string,
    imgUrl: string | undefined,
    speaking: boolean,
    sizeClass = "w-20 h-20 text-2xl"
  ) => (
    <div className="relative flex items-center justify-center">
      {speaking && (
        <span className="absolute -inset-2.5 rounded-full bg-emerald-500/25 animate-ping" />
      )}
      <div
        className={`relative ${sizeClass} rounded-full overflow-hidden flex items-center justify-center font-black transition-all duration-150 ${
          speaking
            ? "ring-4 ring-emerald-400 scale-105 shadow-lg shadow-emerald-500/40"
            : "ring-2 ring-emerald-500/20"
        } bg-emerald-600 text-white`}
      >
        {imgUrl ? (
          <img
            src={imgUrl}
            alt={name}
            className="w-full h-full object-cover"
          />
        ) : (
          name.charAt(0).toUpperCase()
        )}
      </div>
    </div>
  );

  const [pipPos, setPipPos] = useState<{ x: number; y: number } | null>(null);
  const dragStateRef = React.useRef<{
    pointerId: number;
    dx: number;
    dy: number;
    w: number;
    h: number;
  } | null>(null);

  const handleStartPipDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest("button")) return;
    const el = e.currentTarget;
    const rect = el.getBoundingClientRect();
    el.setPointerCapture(e.pointerId);
    dragStateRef.current = {
      pointerId: e.pointerId,
      dx: e.clientX - rect.left,
      dy: e.clientY - rect.top,
      w: rect.width,
      h: rect.height,
    };
  };

  const handleMovePipDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragStateRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    const maxX = Math.max(8, window.innerWidth - drag.w - 8);
    const maxY = Math.max(8, window.innerHeight - drag.h - 8);
    const nextX = Math.min(maxX, Math.max(8, e.clientX - drag.dx));
    const nextY = Math.min(maxY, Math.max(8, e.clientY - drag.dy));
    setPipPos({ x: nextX, y: nextY });
  };

  const handleEndPipDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragStateRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {}
    dragStateRef.current = null;
  };

  if (minimized) {
    const miniHasVisual = Boolean(
      activeScreenSharer || (remotePeer && remoteHasCam) || localHasCam
    );

    return (
      <div
        onPointerDown={handleStartPipDrag}
        onPointerMove={handleMovePipDrag}
        onPointerUp={handleEndPipDrag}
        onPointerCancel={handleEndPipDrag}
        style={
          pipPos
            ? {
                left: `${pipPos.x}px`,
                top: `${pipPos.y}px`,
                right: "auto",
                bottom: "auto",
              }
            : { right: "16px", bottom: "16px" }
        }
        className="fixed z-[90] w-72 sm:w-80 rounded-2xl bg-[#071611]/95 backdrop-blur-md border border-emerald-500/40 shadow-2xl p-3 text-white cursor-grab active:cursor-grabbing touch-none select-none space-y-2.5"
      >
        <ParticipantsAudio participants={uniqueRemotes} />
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse shrink-0" />
              <span className="text-xs font-extrabold truncate">{roomLabel}</span>
            </div>
            <p className="text-[11px] text-emerald-300/80 truncate">
              {peerConnected
                ? uniqueRemotes.length > 1
                  ? `${uniqueRemotes.length + 1} in call`
                  : `Connected · ${remotePeer?.name || peerName || "Peer"}`
                : "Voice Connected · Drag to move"}
            </p>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={openDiscordPipPopout}
              title="Pop Out Floating Window"
              className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-emerald-200 cursor-pointer"
            >
              <PictureInPicture2 className="w-3.5 h-3.5" />
            </button>
            {onToggleMinimize && (
              <button
                type="button"
                onClick={onToggleMinimize}
                title="Return to Call Stage"
                className="p-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/35 text-emerald-200 cursor-pointer"
              >
                <Maximize2 className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {miniHasVisual && (
          <div className="relative w-full aspect-video rounded-xl bg-black border border-emerald-500/25 overflow-hidden">
            <div className="w-full h-full [&_.str-video\_\_participant-view]:w-full [&_.str-video\_\_participant-view]:h-full [&_video]:w-full [&_video]:h-full [&_video]:object-contain">
              {activeScreenSharer ? (
                <ParticipantView
                  participant={activeScreenSharer}
                  trackType="screenShareTrack"
                  muteAudio
                  ParticipantViewUI={null}
                />
              ) : remotePeer && remoteHasCam ? (
                <ParticipantView
                  participant={remotePeer}
                  trackType="videoTrack"
                  muteAudio
                  ParticipantViewUI={null}
                />
              ) : localParticipant && localHasCam ? (
                <ParticipantView
                  participant={localParticipant}
                  trackType="videoTrack"
                  muteAudio
                  ParticipantViewUI={null}
                />
              ) : null}
            </div>
            <span className="absolute bottom-1.5 left-2 px-1.5 py-0.5 rounded bg-black/70 text-[10px] font-bold text-emerald-200">
              {activeScreenSharer
                ? "Screen Share"
                : remotePeer && remoteHasCam
                ? remotePeer.name || peerName || "Peer"
                : "You"}
            </span>
          </div>
        )}

        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => microphone.toggle().catch(() => {})}
            className={`flex-1 py-1.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer ${
              micOn ? "bg-white/10 hover:bg-white/15" : "bg-red-500"
            }`}
          >
            {micOn ? (
              <Mic className="w-3.5 h-3.5" />
            ) : (
              <MicOff className="w-3.5 h-3.5" />
            )}
            <span>{micOn ? "Mute" : "Muted"}</span>
          </button>
          <button
            type="button"
            onClick={async () => {
              playSoundFile("leave.wav", { volume: 0.75 });
              await call.leave().catch(() => {});
              onLeave();
            }}
            className="px-3 py-1.5 rounded-xl bg-red-600 hover:bg-red-500 text-xs font-extrabold flex items-center gap-1 cursor-pointer"
          >
            <PhoneOff className="w-3.5 h-3.5" />
            <span>Leave</span>
          </button>
        </div>
      </div>
    );
  }
  return (
    <section className="absolute inset-0 z-40 flex flex-col justify-between bg-[#07110d] text-white p-3 sm:p-5 overflow-hidden">
      <ParticipantsAudio participants={uniqueRemotes} />
      <header className="flex items-center justify-between gap-2 min-w-0">
        <div className="min-w-0 flex-1">
          <h3 className="text-sm font-extrabold truncate">{roomLabel}</h3>
          <p className="text-xs text-emerald-400 truncate">
            {peerConnected
              ? uniqueRemotes.length > 1
                ? `${uniqueRemotes.length + 1} participants connected`
                : `Connected with ${remotePeer?.name || peerName || "Peer"}`
              : "Waiting for peer to join..."}
          </p>
        </div>
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <span className="hidden lg:inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-xs font-bold text-emerald-300">
            <ShieldCheck className="w-3.5 h-3.5" /> E2EE Call
          </span>
          {pipPref !== "ask" && (
            <button
              type="button"
              onClick={() =>
                savePipPref(pipPref === "allow" ? "deny" : "allow")
              }
              title="Toggle Auto-PiP on tab switch"
              className={`px-2 py-1.5 rounded-xl text-[11px] font-bold cursor-pointer border ${
                pipPref === "allow"
                  ? "bg-emerald-500/20 border-emerald-400/40 text-emerald-200"
                  : "bg-white/5 border-white/10 text-zinc-400"
              }`}
            >
              Auto-PiP: {pipPref === "allow" ? "On" : "Off"}
            </button>
          )}
          <button
            type="button"
            onClick={openDiscordPipPopout}
            title="Pop Out Floating Call Window"
            className="px-2.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <PictureInPicture2 className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Pop Out</span>
          </button>
          {onToggleMinimize && (
            <button
              type="button"
              onClick={onToggleMinimize}
              title="Minimize Call & Browse Servers/DMs"
              className="px-2.5 py-1.5 rounded-xl bg-emerald-600/25 hover:bg-emerald-600/40 border border-emerald-500/30 text-emerald-200 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Minimize2 className="w-3.5 h-3.5" />
              <span>Minimize</span>
            </button>
          )}
        </div>
      </header>

      {pipPref === "ask" && (
        <div className="mt-2 px-3.5 py-2 rounded-2xl bg-[#0d261e] border border-emerald-500/30 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 text-emerald-100">
            <PictureInPicture2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>Auto-popout call when switching tabs?</span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => savePipPref("deny")}
              className="px-2.5 py-1 rounded-xl bg-white/10 hover:bg-white/15 text-emerald-200 font-bold cursor-pointer"
            >
              Never
            </button>
            <button
              type="button"
              onClick={() => savePipPref("allow")}
              className="px-2.5 py-1 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold cursor-pointer"
            >
              Always Allow
            </button>
          </div>
        </div>
      )}

      <main className="flex-1 flex flex-col gap-3 my-3 min-h-0 min-w-0 overflow-hidden">
        {activeScreenSharer && (
          <div className="relative flex-[2] min-h-[180px] min-w-0 rounded-3xl bg-black border border-emerald-500/35 overflow-hidden flex items-center justify-center">
            <div className="w-full h-full [&_.str-video\_\_participant-view]:w-full [&_.str-video\_\_participant-view]:h-full [&_video]:w-full [&_video]:h-full [&_video]:object-contain">
              <ParticipantView
                participant={activeScreenSharer}
                trackType="screenShareTrack"
                muteAudio
                ParticipantViewUI={null}
              />
            </div>
            <span className="absolute top-3 left-3 px-2.5 py-1 rounded-lg bg-emerald-600/90 text-white text-[11px] font-extrabold z-10">
              {activeScreenSharer.userId === localParticipant?.userId
                ? "You are sharing your screen"
                : `${activeScreenSharer.name || peerName || "Peer"}'s Screen`}
            </span>
          </div>
        )}

        <div
          className={`flex-1 grid gap-3 min-h-[130px] min-w-0 ${
            uniqueRemotes.length === 0
              ? "grid-cols-1"
              : uniqueRemotes.length === 1
              ? "grid-cols-1 md:grid-cols-2"
              : "grid-cols-2 lg:grid-cols-3"
          }`}
        >
          <article className="relative rounded-3xl bg-[#0d1c16] border border-emerald-500/20 overflow-hidden flex items-center justify-center min-h-[130px] min-w-0">
            {localParticipant && localHasCam ? (
              <div className="w-full h-full [&_.str-video\_\_participant-view]:w-full [&_.str-video\_\_participant-view]:h-full [&_video]:w-full [&_video]:h-full [&_video]:object-cover">
                <ParticipantView
                  participant={localParticipant}
                  trackType="videoTrack"
                  muteAudio
                  ParticipantViewUI={null}
                />
              </div>
            ) : (
              <div className="flex flex-col items-center gap-2">
                {renderAvatar(
                  currentUserId,
                  currentUserImage,
                  Boolean(localParticipant?.isSpeaking)
                )}
                {uniqueRemotes.length === 0 && (
                  <span className="text-xs font-semibold text-zinc-400">
                    Waiting for others to join...
                  </span>
                )}
              </div>
            )}
            <span className="absolute bottom-3 left-3 px-2.5 py-1 rounded-lg bg-black/60 text-xs font-bold flex items-center gap-1.5 z-10">
              {localParticipant?.isSpeaking && (
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              )}
              You
            </span>
          </article>

          {uniqueRemotes.map((peer: any) => {
            const pHasCam = participantHasCam(peer);
            const pName = peer.name || peerName || peer.userId || "Peer";
            return (
              <article
                key={peer.userId || peer.sessionId}
                className="relative rounded-3xl bg-[#0d1c16] border border-emerald-500/20 overflow-hidden flex items-center justify-center min-h-[130px] min-w-0"
              >
                {pHasCam ? (
                  <div className="w-full h-full [&_.str-video\_\_participant-view]:w-full [&_.str-video\_\_participant-view]:h-full [&_video]:w-full [&_video]:h-full [&_video]:object-cover">
                    <ParticipantView
                      participant={peer}
                      trackType="videoTrack"
                      muteAudio
                      ParticipantViewUI={null}
                    />
                  </div>
                ) : (
                  renderAvatar(
                    pName,
                    peer.image || peerImage,
                    Boolean(peer.isSpeaking)
                  )
                )}
                <span className="absolute bottom-3 left-3 px-2.5 py-1 rounded-lg bg-black/60 text-xs font-bold flex items-center gap-1.5 z-10">
                  {peer.isSpeaking && (
                    <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                  )}
                  {pName}
                </span>
              </article>
            );
          })}
        </div>
      </main>

      <footer className="flex items-center justify-center gap-3 pb-1 shrink-0">
        <button
          type="button"
          onClick={() => microphone.toggle().catch(() => {})}
          title={micOn ? "Mute Mic" : "Unmute Mic"}
          className={`w-12 h-12 rounded-full flex items-center justify-center cursor-pointer ${
            micOn ? "bg-white/10" : "bg-red-500"
          }`}
        >
          {micOn ? <Mic className="w-5 h-5" /> : <MicOff className="w-5 h-5" />}
        </button>

        <button
          type="button"
          onClick={async () => {
            if (camOn) {
              await camera.disable().catch(() => {});
            } else {
              await (camera as any)
                .setConstraints?.({
                  facingMode: "user",
                  width: { ideal: 1280, max: 1920 },
                  height: { ideal: 720, max: 1080 },
                  frameRate: { ideal: 30 },
                })
                ?.catch(() => {});
              await camera.enable().catch(() => {});
            }
          }}
          title={camOn ? "Turn Off Camera" : "Turn On Camera"}
          className={`w-12 h-12 rounded-full flex items-center justify-center cursor-pointer ${
            camOn ? "bg-emerald-600" : "bg-white/10"
          }`}
        >
          {camOn ? (
            <Video className="w-5 h-5" />
          ) : (
            <VideoOff className="w-5 h-5" />
          )}
        </button>

        <button
          type="button"
          onClick={() => screenShare.toggle().catch(() => {})}
          title="Share Screen"
          className={`w-12 h-12 rounded-full flex items-center justify-center cursor-pointer ${
            sharingScreen ? "bg-emerald-600" : "bg-white/10"
          }`}
        >
          <MonitorUp className="w-5 h-5" />
        </button>

        <button
          type="button"
          onClick={async () => {
            playSoundFile("leave.wav", { volume: 0.75 });
            await call.leave().catch(() => {});
            onLeave();
          }}
          title="Leave Call"
          className="w-14 h-12 rounded-full bg-red-600 hover:bg-red-500 flex items-center justify-center cursor-pointer"
        >
          <PhoneOff className="w-5 h-5" />
        </button>
      </footer>
    </section>
  );
}
