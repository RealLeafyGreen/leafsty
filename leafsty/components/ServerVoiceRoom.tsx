"use client";

import React, { useEffect, useRef, useState } from "react";
import { useChatContext } from "stream-chat-react";
import {
  StreamVideoClient,
  StreamVideo,
  StreamCall,
  useCallStateHooks,
  ParticipantView,
} from "@stream-io/video-react-sdk";
import "@stream-io/video-react-sdk/dist/css/styles.css";
import {
  Volume2,
  Mic,
  MicOff,
  Video,
  VideoOff,
  MonitorUp,
  PhoneOff,
  Users,
} from "lucide-react";

interface ServerVoiceRoomProps {
  channelId: string;
  channelName: string;
  serverName?: string;
  userId: string;
  userName?: string;
  userImage?: string;
  onLeave?: () => void;
}

export default function ServerVoiceRoom({
  channelId,
  channelName,
  serverName,
  userId,
  userName,
  userImage,
  onLeave,
}: ServerVoiceRoomProps) {
  const apiKey = process.env.NEXT_PUBLIC_STREAM_API_KEY || "";
  const [videoClient, setVideoClient] = useState<StreamVideoClient | null>(
    null
  );
  const [call, setCall] = useState<any>(null);
  const [joining, setJoining] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const joinedRef = useRef(false);

  useEffect(() => {
    if (!apiKey || !userId || !channelId) return;
    let cancelled = false;
    let activeClient: StreamVideoClient | null = null;
    let activeCall: any = null;

    const connectVoice = async () => {
      try {
        setJoining(true);
        setError(null);

        const res = await fetch("/api/token", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            userId,
            name: userName || userId,
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data?.token) {
          throw new Error(data?.error || "Could not authenticate voice session");
        }

        const vc = new StreamVideoClient({
          apiKey,
          user: {
            id: userId,
            name: userName || userId,
            image: userImage || undefined,
          },
          token: data.token,
        });

        const safeCallId = `voice-${channelId.replace(/[^a-zA-Z0-9_-]/g, "-")}`.slice(
          0,
          64
        );
        const c = vc.call("default", safeCallId);
        await c.camera.disable().catch(() => {});
        await c.microphone.enable().catch(() => {});
        await c.join({ create: true });

        if (cancelled) {
          await c.leave().catch(() => {});
          await vc.disconnectUser().catch(() => {});
          return;
        }

        activeClient = vc;
        activeCall = c;
        joinedRef.current = true;
        setVideoClient(vc);
        setCall(c);
      } catch (err: any) {
        if (!cancelled) {
          setError(err?.message || "Failed to join voice channel");
        }
      } finally {
        if (!cancelled) setJoining(false);
      }
    };

    connectVoice();

    return () => {
      cancelled = true;
      if (activeCall) activeCall.leave().catch(() => {});
      if (activeClient) activeClient.disconnectUser().catch(() => {});
      setCall(null);
      setVideoClient(null);
    };
  }, [apiKey, userId, userName, userImage, channelId]);
  const { client } = useChatContext() as any;
  useEffect(() => {
    if (!client || !channelId || !userId) return;
    const vcChannel = client.channel("messaging", channelId);
    let active = true;
  
    const announceJoin = async () => {
      if (!active) return;
      await vcChannel.watch().catch(() => {});
      await vcChannel
        .sendEvent({
          type: "leafsty_vc_presence" as any,
          vcAction: "join",
          channelId,
          user: {
            id: userId,
            name: userName || userId,
            image: userImage || "",
          },
        })
        .catch(() => {});
      window.dispatchEvent(
        new CustomEvent("leafsty:vc-presence", {
          detail: {
            vcAction: "join",
            channelId,
            user: { id: userId, name: userName || userId, image: userImage || "" },
          },
        })
      );
    };
  
    announceJoin();
    const hb = window.setInterval(announceJoin, 12000);
  
    return () => {
      active = false;
      window.clearInterval(hb);
      vcChannel
        .sendEvent({
          type: "leafsty_vc_presence" as any,
          vcAction: "leave",
          channelId,
          user: { id: userId, name: userName || userId, image: userImage || "" },
        })
        .catch(() => {});
      window.dispatchEvent(
        new CustomEvent("leafsty:vc-presence", {
          detail: {
            vcAction: "leave",
            channelId,
            user: { id: userId },
          },
        })
      );
    };
  }, [client, channelId, userId, userName, userImage]);  
  function VoiceStage({
    channelName,
    serverName,
    onDisconnect,
  }: {
    channelName: string;
    serverName?: string;
    onDisconnect: () => void;
  }) {
    const {
      useParticipants,
      useMicrophoneState,
      useCameraState,
      useScreenShareState,
    } = useCallStateHooks();
  
    const participants = useParticipants();
    const { microphone, isMute: isMicMuted } = useMicrophoneState();
    const { camera, isMute: isCamMuted } = useCameraState();
    const { screenShare, isMute: isScreenMuted } = useScreenShareState();
  
    const screenParticipant = participants.find(
      (p: any) => Array.isArray(p?.publishedTracks) && p.publishedTracks.includes(3)
    );
  
    return (
      <div className="flex-1 flex flex-col justify-between h-full min-h-0 bg-[#05110d] text-emerald-50 p-4 sm:p-6">
        <div className="flex items-center justify-between gap-3 pb-3 border-b border-emerald-500/15">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-2xl bg-emerald-500/15 border border-emerald-400/30 text-emerald-300 flex items-center justify-center shrink-0">
              <Volume2 className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-extrabold text-white truncate">
                {channelName}
              </div>
              <div className="text-[11px] text-emerald-300/70 truncate">
                {serverName ? `${serverName} · ` : ""}Live Voice &amp; Screen Share
              </div>
            </div>
          </div>
  
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-400/30 text-xs font-extrabold text-emerald-200 shrink-0">
            <Users className="w-3.5 h-3.5 text-emerald-400" />
            <span>{participants.length} Connected</span>
          </span>
        </div>
  
        <div className="flex-1 overflow-y-auto py-4 space-y-4">
          {screenParticipant && (
            <div className="w-full max-w-4xl mx-auto rounded-3xl overflow-hidden border-2 border-sky-400/40 bg-black aspect-video shadow-2xl">
              <ParticipantView
                participant={screenParticipant}
                trackType="screenShareTrack"
              />
            </div>
          )}
  
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 max-w-5xl mx-auto">
            {participants.map((p: any) => {
              const isSpeaking = Boolean(p?.isSpeaking);
              const hasVideo =
                Array.isArray(p?.publishedTracks) &&
                p.publishedTracks.includes(2);
              const pName = p?.name || p?.userId || "Member";
  
              return (
                <div
                  key={p.sessionId}
                  className={`relative rounded-3xl overflow-hidden border bg-[#081914] aspect-video flex items-center justify-center transition ${
                    isSpeaking
                      ? "border-emerald-400 ring-2 ring-emerald-400/40"
                      : "border-emerald-500/20"
                  }`}
                >
                  {hasVideo ? (
                    <ParticipantView participant={p} />
                  ) : (
                    <div className="flex flex-col items-center gap-2 p-4">
                      {p?.image ? (
                        <img
                          src={p.image}
                          alt={pName}
                          className="w-16 h-16 rounded-full object-cover border-2 border-emerald-400/40"
                        />
                      ) : (
                        <div className="w-16 h-16 rounded-full bg-emerald-600 flex items-center justify-center text-xl font-black text-white">
                          {pName.charAt(0).toUpperCase()}
                        </div>
                      )}
                      <span className="text-xs font-extrabold text-white truncate max-w-[160px]">
                        {pName}
                      </span>
                    </div>
                  )}
  
                  <div className="absolute bottom-2.5 left-3 px-2.5 py-1 rounded-full bg-black/65 backdrop-blur-xs text-[11px] font-bold text-white flex items-center gap-1.5">
                    <span
                      className={`w-2 h-2 rounded-full ${
                        isSpeaking ? "bg-emerald-400 animate-pulse" : "bg-zinc-400"
                      }`}
                    />
                    <span className="truncate max-w-[130px]">{pName}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
  
        <div className="pt-3 border-t border-emerald-500/15 flex flex-wrap items-center justify-center gap-2.5">
          <button
            type="button"
            onClick={() => microphone.toggle()}
            className={`px-4 py-2.5 rounded-2xl text-xs font-extrabold inline-flex items-center gap-2 transition cursor-pointer ${
              isMicMuted
                ? "bg-red-500/20 border border-red-400/40 text-red-200"
                : "bg-[#0d261e] hover:bg-emerald-500/20 border border-emerald-500/30 text-white"
            }`}
          >
            {isMicMuted ? (
              <MicOff className="w-4 h-4 text-red-400" />
            ) : (
              <Mic className="w-4 h-4 text-emerald-400" />
            )}
            <span>{isMicMuted ? "Unmute" : "Mute"}</span>
          </button>
  
          <button
            type="button"
            onClick={() => camera.toggle()}
            className={`px-4 py-2.5 rounded-2xl text-xs font-extrabold inline-flex items-center gap-2 transition cursor-pointer ${
              !isCamMuted
                ? "bg-emerald-600 text-white"
                : "bg-[#0d261e] hover:bg-emerald-500/20 border border-emerald-500/30 text-white"
            }`}
          >
            {isCamMuted ? (
              <VideoOff className="w-4 h-4 text-emerald-300" />
            ) : (
              <Video className="w-4 h-4" />
            )}
            <span>{isCamMuted ? "Turn On Camera" : "Stop Camera"}</span>
          </button>
  
          <button
            type="button"
            onClick={() => screenShare.toggle()}
            className={`px-4 py-2.5 rounded-2xl text-xs font-extrabold inline-flex items-center gap-2 transition cursor-pointer ${
              !isScreenMuted
                ? "bg-sky-600 text-white"
                : "bg-[#0d261e] hover:bg-sky-500/20 border border-sky-400/30 text-sky-200"
            }`}
          >
            <MonitorUp className="w-4 h-4" />
            <span>{isScreenMuted ? "Share Screen" : "Stop Sharing"}</span>
          </button>
  
          <button
            type="button"
            onClick={onDisconnect}
            className="px-4 py-2.5 rounded-2xl bg-red-600 hover:bg-red-500 text-white text-xs font-extrabold inline-flex items-center gap-2 transition cursor-pointer shadow-md"
          >
            <PhoneOff className="w-4 h-4" />
            <span>Disconnect</span>
          </button>
        </div>
      </div>
    );
  }
  if (joining) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center bg-[#05110d] text-emerald-200 p-6 gap-2">
        <Volume2 className="w-8 h-8 text-emerald-400 animate-pulse" />
        <div className="text-sm font-extrabold">
          Connecting to #{channelName} Voice...
        </div>
      </div>
    );
  }

  if (error || !videoClient || !call) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center bg-[#05110d] text-red-300 p-6 gap-3 text-center">
        <div className="text-sm font-extrabold">
          {error || "Could not connect to Voice Room"}
        </div>
        {onLeave && (
          <button
            type="button"
            onClick={onLeave}
            className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-extrabold cursor-pointer"
          >
            Leave Voice Channel
          </button>
        )}
      </div>
    );
  }

  return (
    <StreamVideo client={videoClient}>
      <StreamCall call={call}>
        <VoiceStage
          channelName={channelName}
          serverName={serverName}
          onDisconnect={async () => {
            await call.leave().catch(() => {});
            await videoClient.disconnectUser().catch(() => {});
            onLeave?.();
          }}
        />
      </StreamCall>
    </StreamVideo>
  );
}
