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
    let createdClient: StreamVideoClient | null = null;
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

        createdClient = StreamVideoClient.getOrCreateInstance({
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
      <section className="flex-1 flex flex-col items-center justify-center bg-[#07110d] text-white p-6 gap-3">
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
      <section className="flex-1 flex flex-col items-center justify-center bg-[#07110d] text-white p-6 gap-2">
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
  onLeave,
}: {
  call: Call;
  currentUserId: string;
  currentUserImage?: string;
  peerName?: string;
  peerImage?: string;
  roomLabel: string;
  onLeave: () => void;
}) {
  const {
    useLocalParticipant,
    useRemoteParticipants,
    useMicrophoneState,
    useCameraState,
    useScreenShareState,
  } = useCallStateHooks();

  const localParticipant = useLocalParticipant();
  const remoteParticipants = useRemoteParticipants();
  const { microphone, isMute: isMicMuted } = useMicrophoneState();
  const { camera, isMute: isCamMuted } = useCameraState();
  const { screenShare, status: screenStatus } = useScreenShareState();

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

  const localHasVideo = Boolean(
    localParticipant?.videoStream ||
      localParticipant?.screenShareStream ||
      camOn ||
      sharingScreen
  );

  const remoteHasVideo = Boolean(
    remotePeer?.videoStream ||
      remotePeer?.screenShareStream ||
      (Array.isArray(remotePeer?.publishedTracks) &&
        (remotePeer.publishedTracks.includes(2 as any) ||
          remotePeer.publishedTracks.includes(3 as any)))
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
  return (
    <section className="flex-1 flex flex-col justify-between bg-[#07110d] text-white p-5 overflow-hidden">
      <ParticipantsAudio participants={remoteParticipants} />

      <header className="flex items-center justify-between">
        <div>
          <h3 className="text-sm font-extrabold">{roomLabel}</h3>
          <p className="text-xs text-emerald-400">
            {peerConnected
              ? `Connected with ${remotePeer?.name || peerName || "Peer"}`
              : "Ringing peer..."}
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-xs font-bold text-emerald-300">
          <ShieldCheck className="w-3.5 h-3.5" /> E2EE Call
        </span>
      </header>

      <main className="grid grid-cols-1 md:grid-cols-2 gap-4 my-4 flex-1 min-h-0">
        <article className="relative rounded-3xl bg-[#0d1c16] border border-emerald-500/20 overflow-hidden flex items-center justify-center min-h-[180px]">
          {localParticipant && localHasVideo ? (
            <div className="w-full h-full [&_.str-video\_\_participant-view]:w-full [&_.str-video\_\_participant-view]:h-full [&_video]:w-full [&_video]:h-full [&_video]:object-cover">
                        <ParticipantView
             participant={localParticipant}
             trackType={
               localParticipant.screenShareStream
                 ? "screenShareTrack"
                 : "videoTrack"
             }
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

        <article className="relative rounded-3xl bg-[#0d1c16] border border-emerald-500/20 overflow-hidden flex items-center justify-center min-h-[180px]">
          {remotePeer ? (
            remoteHasVideo ? (  
            <div className="w-full h-full [&_.str-video\_\_participant-view]:w-full [&_.str-video\_\_participant-view]:h-full [&_video]:w-full [&_video]:h-full [&_video]:object-cover">
                         <ParticipantView
             participant={remotePeer}
             trackType={
               remotePeer.screenShareStream
                 ? "screenShareTrack"
                 : "videoTrack"
             }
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
      </main>

      <footer className="flex items-center justify-center gap-3 pb-2">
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
