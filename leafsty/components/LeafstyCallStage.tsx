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
          await createdCall.camera.enable().catch(() => {});
        } else {
          await createdCall.camera.disable().catch(() => {});
        }

        await createdCall.join({ create: true });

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
      <section className="fixed inset-0 md:left-[312px] z-40 flex flex-col items-center justify-center bg-[#07110d] text-white p-6 gap-3">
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
      <section className="fixed inset-0 md:left-[312px] z-40 flex flex-col items-center justify-center bg-[#07110d] text-white p-6 gap-2">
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

  const remotePeer =
    Array.isArray(remoteParticipants) && remoteParticipants.length > 0
      ? remoteParticipants[0]
      : null;
  const peerConnected = Boolean(remotePeer);
  const micOn = !isMicMuted;
  const camOn = !isCamMuted;
  const sharingScreen = screenStatus === "enabled";

  useEffect(() => {
    if (peerConnected && !playedJoinSound) {
      setPlayedJoinSound(true);
      playSoundFile("join.wav", { volume: 0.75 });
    }
  }, [peerConnected, playedJoinSound]);

  // Detect any participant (remote first, then local) actively sharing their screen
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

  const remoteScreenSharer = (remoteParticipants || []).find((p: any) =>
    hasScreenTrack(p)
  );
  const activeScreenSharer =
    remoteScreenSharer ||
    (hasScreenTrack(localParticipant) || sharingScreen
      ? localParticipant
      : null) ||
    (hasOngoingScreenShare ? remotePeer || localParticipant : null);

  const localHasCam = Boolean(localParticipant?.videoStream || camOn);
  const remoteHasCam = Boolean(
    remotePeer?.videoStream ||
      (Array.isArray(remotePeer?.publishedTracks) &&
        remotePeer.publishedTracks.some(
          (t: any) => t === 2 || t === "2" || String(t).toLowerCase() === "video"
        ))
  );

  const renderAvatar = (
    name: string,
    imgUrl: string | undefined,
    speaking: boolean
  ) => (
    <div className="relative flex items-center justify-center">
      {speaking && (
        <span className="absolute -inset-3 rounded-full bg-emerald-500/25 animate-ping" />
      )}
      <div
        className={`relative w-20 h-20 rounded-full overflow-hidden flex items-center justify-center font-black text-2xl transition-all duration-150 ${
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
  // Floating Picture-in-Picture bar when browsing other servers/channels
  if (minimized) {
    return (
      <div className="fixed bottom-4 right-4 z-50 w-80 rounded-2xl bg-[#071611]/95 backdrop-blur-md border border-emerald-500/40 shadow-2xl p-3 text-white">
        <ParticipantsAudio participants={remoteParticipants} />
        <div className="flex items-center justify-between gap-2 mb-2.5">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse shrink-0" />
              <span className="text-xs font-extrabold truncate">{roomLabel}</span>
            </div>
            <p className="text-[11px] text-emerald-300/80 truncate">
              {peerConnected
                ? `Connected · ${remotePeer?.name || peerName || "Peer"}`
                : "Voice Connected"}
            </p>
          </div>
          {onToggleMinimize && (
            <button
              type="button"
              onClick={onToggleMinimize}
              title="Return to Call Stage"
              className="p-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/35 text-emerald-200 cursor-pointer shrink-0"
            >
              <Maximize2 className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => microphone.toggle().catch(() => {})}
            className={`flex-1 py-1.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer ${
              micOn ? "bg-white/10 hover:bg-white/15" : "bg-red-500"
            }`}
          >
            {micOn ? <Mic className="w-3.5 h-3.5" /> : <MicOff className="w-3.5 h-3.5" />}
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
    <section className="fixed inset-0 md:left-[312px] z-40 flex flex-col justify-between bg-[#07110d] text-white p-4 sm:p-5 overflow-hidden">
      <ParticipantsAudio participants={remoteParticipants} />

      <header className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <h3 className="text-sm font-extrabold truncate">{roomLabel}</h3>
          <p className="text-xs text-emerald-400 truncate">
            {peerConnected
              ? `Connected with ${remotePeer?.name || peerName || "Peer"}`
              : "Ringing peer..."}
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <span className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-xs font-bold text-emerald-300">
            <ShieldCheck className="w-3.5 h-3.5" /> E2EE Call
          </span>
          {onToggleMinimize && (
            <button
              type="button"
              onClick={onToggleMinimize}
              title="Minimize Call & Browse Servers"
              className="px-2.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Minimize2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Minimize</span>
            </button>
          )}
        </div>
      </header>

      <main className="flex-1 flex flex-col gap-3 my-3 min-h-0 overflow-hidden">
        {activeScreenSharer && (
          <div className="relative flex-[2] min-h-[200px] rounded-3xl bg-black border border-emerald-500/35 overflow-hidden flex items-center justify-center">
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

        <div className="flex-1 grid grid-cols-1 md:grid-cols-2 gap-3 min-h-[140px]">
          <article className="relative rounded-3xl bg-[#0d1c16] border border-emerald-500/20 overflow-hidden flex items-center justify-center min-h-[140px]">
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
              renderAvatar(
                currentUserId,
                currentUserImage,
                Boolean(localParticipant?.isSpeaking)
              )
            )}
            <span className="absolute bottom-3 left-3 px-2.5 py-1 rounded-lg bg-black/60 text-xs font-bold flex items-center gap-1.5 z-10">
              {localParticipant?.isSpeaking && (
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              )}
              You
            </span>
          </article>

          <article className="relative rounded-3xl bg-[#0d1c16] border border-emerald-500/20 overflow-hidden flex items-center justify-center min-h-[140px]">
            {remotePeer ? (
              remoteHasCam ? (
                <div className="w-full h-full [&_.str-video\_\_participant-view]:w-full [&_.str-video\_\_participant-view]:h-full [&_video]:w-full [&_video]:h-full [&_video]:object-cover">
                  <ParticipantView
                    participant={remotePeer}
                    trackType="videoTrack"
                    muteAudio
                    ParticipantViewUI={null}
                  />
                </div>
              ) : (
                <div className="flex flex-col items-center gap-3">
                  {renderAvatar(
                    remotePeer.name || peerName || "Peer",
                    remotePeer.image || peerImage,
                    Boolean(remotePeer.isSpeaking)
                  )}
                </div>
              )
            ) : (
              <div className="flex flex-col items-center gap-3">
                {renderAvatar(peerName || "Peer", peerImage, false)}
                <span className="text-xs font-semibold text-zinc-400">
                  Waiting for peer to answer...
                </span>
              </div>
            )}
            <span className="absolute bottom-3 left-3 px-2.5 py-1 rounded-lg bg-black/60 text-xs font-bold flex items-center gap-1.5 z-10">
              {remotePeer?.isSpeaking && (
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              )}
              {remotePeer?.name || peerName || "Peer"}
            </span>
          </article>
        </div>
      </main>

      <footer className="flex items-center justify-center gap-3 pb-1">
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
          onClick={() => camera.toggle().catch(() => {})}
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
