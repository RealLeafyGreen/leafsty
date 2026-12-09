"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useChatContext } from "stream-chat-react";
import { BarChart3, CheckCircle2 } from "lucide-react";

export default function PollCard({
  message,
  question,
  options,
  activeChannel,
}: {
  message: any;
  question: string;
  options: string[];
  activeChannel: any;
}) {
  const { client } = useChatContext() as any;
  const currentUserId = String(client?.userID || client?.user?.id || "");

  const [optimisticIdx, setOptimisticIdx] = useState<number | null | undefined>(
    undefined
  );
  const [busy, setBusy] = useState(false);
  const [, setLiveTick] = useState(0);
  const [fetchedReactions, setFetchedReactions] = useState<any[] | null>(null);

  // Listen for live reaction updates from any member in the room
  useEffect(() => {
    if (!activeChannel?.on || !message?.id) return;

    const onReactionEvent = (e: any) => {
      const targetMsgId = String(e?.message?.id || e?.reaction?.message_id || "");
      if (targetMsgId && targetMsgId !== String(message.id)) return;
      setOptimisticIdx(undefined);
      setLiveTick((t) => t + 1);

      // Re-fetch exact reactions for this poll message so counts never drift
      if (typeof activeChannel.getReactions === "function") {
        activeChannel
          .getReactions(message.id, { limit: 100 })
          .then((res: any) => {
            if (Array.isArray(res?.reactions)) {
              setFetchedReactions(res.reactions);
            }
          })
          .catch(() => {});
      }
    };

    const subNew = activeChannel.on("reaction.new", onReactionEvent);
    const subDel = activeChannel.on("reaction.deleted", onReactionEvent);
    const subUpd = activeChannel.on("reaction.updated", onReactionEvent);

    return () => {
      subNew?.unsubscribe?.();
      subDel?.unsubscribe?.();
      subUpd?.unsubscribe?.();
    };
  }, [activeChannel, message?.id]);

  // Hydrate reactions on mount so counts & own vote are always accurate
  useEffect(() => {
    if (!activeChannel?.getReactions || !message?.id) return;
    if (String(message.id).startsWith("temp-")) return;
    let cancelled = false;
    activeChannel
      .getReactions(message.id, { limit: 100 })
      .then((res: any) => {
        if (!cancelled && Array.isArray(res?.reactions)) {
          setFetchedReactions(res.reactions);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [activeChannel, message?.id]);

  const { serverVotedIdx, baseCounts } = useMemo(() => {
    const counts = options.map(() => 0);
    let myIdx: number | null = null;

    if (Array.isArray(fetchedReactions)) {
      const seenUserVote = new Map<string, number>();
      for (const r of fetchedReactions) {
        const t = String(r?.type || "");
        if (!t.startsWith("poll_vote_")) continue;
        const idx = Number(t.replace("poll_vote_", ""));
        if (Number.isNaN(idx) || idx < 0 || idx >= options.length) continue;
        const uid = String(r?.user?.id || r?.user_id || "");
        if (uid) {
          seenUserVote.set(uid, idx);
        } else {
          counts[idx] += 1;
        }
      }
      for (const [uid, idx] of seenUserVote.entries()) {
        counts[idx] += 1;
        if (currentUserId && uid === currentUserId) {
          myIdx = idx;
        }
      }
      return { serverVotedIdx: myIdx, baseCounts: counts };
    }

    // Fallback to message.reaction_counts + message.own_reactions
    for (let i = 0; i < options.length; i++) {
      const key = `poll_vote_${i}`;
      counts[i] = Math.max(0, Number(message?.reaction_counts?.[key] || 0));
    }
    if (Array.isArray(message?.own_reactions)) {
      for (const r of message.own_reactions) {
        const t = String(r?.type || "");
        if (t.startsWith("poll_vote_")) {
          const idx = Number(t.replace("poll_vote_", ""));
          if (!Number.isNaN(idx) && idx >= 0 && idx < options.length) {
            myIdx = idx;
          }
        }
      }
    }
    return { serverVotedIdx: myIdx, baseCounts: counts };
  }, [
    fetchedReactions,
    options,
    message?.reaction_counts,
    message?.own_reactions,
    currentUserId,
  ]);

  const activeVoteIdx =
    optimisticIdx !== undefined ? optimisticIdx : serverVotedIdx;

  const voteCounts = useMemo(() => {
    const counts = [...baseCounts];
    if (optimisticIdx !== undefined && optimisticIdx !== serverVotedIdx) {
      if (serverVotedIdx !== null && counts[serverVotedIdx] !== undefined) {
        counts[serverVotedIdx] = Math.max(0, counts[serverVotedIdx] - 1);
      }
      if (optimisticIdx !== null && counts[optimisticIdx] !== undefined) {
        counts[optimisticIdx] += 1;
      }
    }
    return counts;
  }, [baseCounts, optimisticIdx, serverVotedIdx]);

  const totalVotes = voteCounts.reduce((acc, n) => acc + n, 0);

  const handleVote = async (idx: number) => {
    if (busy || !message?.id || !activeChannel) return;
    if (String(message.id).startsWith("temp-")) return;

    setBusy(true);
    const prevIdx = activeVoteIdx;
    // Clicking the already-selected option retracts your vote
    const nextIdx = prevIdx === idx ? null : idx;
    setOptimisticIdx(nextIdx);

    try {
      if (prevIdx !== null) {
        await activeChannel
          .deleteReaction?.(message.id, `poll_vote_${prevIdx}`)
          .catch(() => {});
      }
      if (nextIdx !== null) {
        await activeChannel.sendReaction?.(message.id, {
          type: `poll_vote_${nextIdx}`,
        });
      }

      if (typeof activeChannel.getReactions === "function") {
        const res = await activeChannel
          .getReactions(message.id, { limit: 100 })
          .catch(() => null);
        if (Array.isArray(res?.reactions)) {
          setFetchedReactions(res.reactions);
          setOptimisticIdx(undefined);
        }
      }
    } catch {
      setOptimisticIdx(prevIdx);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="w-full max-w-sm rounded-2xl bg-[#0b211a] border border-emerald-500/30 p-3.5 shadow-lg space-y-2.5">
      <div className="flex items-start gap-2">
        <div className="w-7 h-7 rounded-lg bg-emerald-500/20 text-emerald-300 flex items-center justify-center shrink-0 mt-0.5">
          <BarChart3 className="w-4 h-4" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-400">
            Live Poll
          </div>
          <div className="text-sm font-extrabold text-emerald-50 leading-snug">
            {question}
          </div>
        </div>
      </div>

      <div className="space-y-1.5">
        {options.map((opt, idx) => {
          const count = voteCounts.at(idx) ?? 0;
          const pct =
            totalVotes > 0 ? Math.round((count / totalVotes) * 100) : 0;
          const isSelected = activeVoteIdx === idx;

          return (
            <button
              key={idx}
              type="button"
              onClick={() => handleVote(idx)}
              className={`relative w-full text-left rounded-xl border px-3 py-2 overflow-hidden transition cursor-pointer ${
                isSelected
                  ? "border-emerald-400 bg-emerald-500/15 text-white"
                  : "border-emerald-500/20 bg-[#071611] hover:border-emerald-400/45 text-emerald-100"
              }`}
            >
              <div
                style={{ width: `${pct}%` }}
                className={`absolute inset-y-0 left-0 transition-all duration-300 ${
                  isSelected ? "bg-emerald-500/30" : "bg-emerald-500/15"
                }`}
              />
              <div className="relative flex items-center justify-between gap-2 text-xs">
                <span className="font-bold flex items-center gap-1.5 truncate">
                  {isSelected && (
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  )}
                  <span className="truncate">{opt}</span>
                </span>
                <span className="font-mono text-[11px] text-emerald-300/85 shrink-0">
                  {pct}% ({count})
                </span>
              </div>
            </button>
          );
        })}
      </div>

      <div className="text-[10px] text-emerald-400/70 font-semibold flex items-center justify-between">
        <span>
          {totalVotes} {totalVotes === 1 ? "vote" : "votes"}
        </span>
        <span>
          {activeVoteIdx !== null
            ? "Click again to retract vote"
            : "Click an option to vote"}
        </span>
      </div>
    </div>
  );
}
