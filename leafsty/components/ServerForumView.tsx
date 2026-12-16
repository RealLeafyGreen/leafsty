"use client";

import React, { useEffect, useState } from "react";
import { useChatContext } from "stream-chat-react";
import {
  ScrollText,
  CheckCircle2,
  MessageSquareText,
  Plus,
  Send,
  Tag,
  Megaphone,
  Search,
} from "lucide-react";
import { ServerObject } from "../types/DiscordContext";
import { getLeafstyChannelKind } from "./CustomChannelList";

interface ServerForumViewProps {
  channel: any;
  server?: ServerObject | null;
  onUpdateServer?: (updated: ServerObject) => void;
}

const FORUM_TAGS = ["Discussion", "Question", "Showcase", "Feedback", "Help"];

export default function ServerForumView({
  channel,
  server,
  onUpdateServer,
}: ServerForumViewProps) {
  const { client } = useChatContext() as any;
  const currentUserId = String(
    client?.userID || client?.user?.id || ""
  ).toLowerCase();

  const channelId = String(channel?.id || "");
  const channelKind = getLeafstyChannelKind(channel);

  const [posts, setPosts] = useState<any[]>([]);
  const [loadingPosts, setLoadingPosts] = useState(false);
  const [selectedPost, setSelectedPost] = useState<any | null>(null);
  const [replies, setReplies] = useState<any[]>([]);
  const [loadingReplies, setLoadingReplies] = useState(false);

  const [showNewPost, setShowNewPost] = useState(false);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [tag, setTag] = useState(FORUM_TAGS[0]);
  const [posting, setPosting] = useState(false);
  const [replyText, setReplyText] = useState("");
  const [sendingReply, setSendingReply] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [activeTagFilter, setActiveTagFilter] = useState<string>("All");

  useEffect(() => {
    if (!channel || channelKind !== "forum") return;
    let cancelled = false;

    const loadForumPosts = async () => {
      try {
        setLoadingPosts(true);
        const res = await channel.query?.({
          state: true,
          watch: true,
          messages: { limit: 100 },
        });
        const msgs: any[] = res?.messages || channel?.state?.messages || [];
        const topLevel = msgs
          .filter((m: any) => !m?.parent_id && !m?.deleted_at)
          .reverse();
        if (!cancelled) setPosts(topLevel);
      } catch {
        const fallback = (channel?.state?.messages || [])
          .filter((m: any) => !m?.parent_id && !m?.deleted_at)
          .reverse();
        if (!cancelled) setPosts(fallback);
      } finally {
        if (!cancelled) setLoadingPosts(false);
      }
    };

    loadForumPosts();
    setSelectedPost(null);
    setShowNewPost(false);

    const onNewMsg = (e: any) => {
      const m = e?.message;
      if (!m || m.deleted_at) return;
      if (!m.parent_id) {
        setPosts((prev) =>
          prev.some((p) => p.id === m.id) ? prev : [m, ...prev]
        );
      } else {
        setPosts((prev) =>
          prev.map((p) =>
            p.id === m.parent_id
              ? { ...p, reply_count: (p.reply_count || 0) + 1 }
              : p
          )
        );
        setSelectedPost((curr: any) => {
          if (curr?.id === m.parent_id) {
            setReplies((prev) =>
              prev.some((r) => r.id === m.id) ? prev : [...prev, m]
            );
          }
          return curr;
        });
      }
    };

    const sub = channel.on?.("message.new", onNewMsg);
    return () => {
      cancelled = true;
      sub?.unsubscribe?.();
    };
  }, [channel, channelId, channelKind]);

  const openPostThread = async (post: any) => {
    setSelectedPost(post);
    setShowNewPost(false);
    setReplies([]);
    if (!post?.id || typeof channel?.getReplies !== "function") return;
    try {
      setLoadingReplies(true);
      const res = await channel.getReplies(post.id, { limit: 100 });
      setReplies(Array.isArray(res?.messages) ? res.messages : []);
    } catch {
      setReplies([]);
    } finally {
      setLoadingReplies(false);
    }
  };

  if (channelKind === "rules") {
    const agreedList = Array.isArray(server?.agreedUserIds)
      ? server!.agreedUserIds
      : [];
    const hasAgreed = agreedList
      .map((id) => String(id).toLowerCase())
      .includes(currentUserId);

    const rulesBody =
      server?.rulesText ||
      channel?.data?.rulesText ||
      "1. Be respectful to everyone.\n2. Keep posts relevant to the server.\n3. Follow Leafsty community guidelines.";

    return (
      <div className="p-4 sm:p-6 max-w-2xl mx-auto w-full space-y-4">
        <div className="p-5 rounded-3xl bg-[#081914] border border-purple-400/35 shadow-xl space-y-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-purple-500/20 border border-purple-400/35 text-purple-300 flex items-center justify-center shrink-0">
              <ScrollText className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-white">
                {server?.name || "Server"} Rules
              </h3>
              <p className="text-xs text-emerald-300/75">
                Read the guidelines below and confirm to accept server rules
              </p>
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-[#061410] border border-emerald-500/20 text-xs sm:text-sm text-emerald-50 whitespace-pre-wrap leading-relaxed">
            {rulesBody}
          </div>

          <div className="flex items-center justify-between gap-3 pt-1">
            <span className="text-[11px] text-emerald-300/70">
              {agreedList.length}{" "}
              {agreedList.length === 1 ? "member has" : "members have"} agreed
            </span>

            {hasAgreed ? (
              <span className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-500/20 border border-emerald-400/40 text-xs font-extrabold text-emerald-200">
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                <span>Rules Accepted</span>
              </span>
            ) : (
              <button
                type="button"
                onClick={() => {
                  if (!server || !currentUserId) return;
                  const nextAgreed = Array.from(
                    new Set([...agreedList, currentUserId])
                  );
                  onUpdateServer?.({
                    ...server,
                    agreedUserIds: nextAgreed,
                  });
                }}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer shadow-md"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>I Agree to the Rules</span>
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  if (channelKind === "announcement") {
    return (
      <div className="px-4 pt-3 pb-1">
        <div className="px-4 py-2.5 rounded-2xl bg-amber-500/10 border border-amber-400/30 flex items-center gap-2.5 text-xs text-amber-200">
          <Megaphone className="w-4 h-4 text-amber-300 shrink-0" />
          <span>
            <strong className="font-extrabold">Announcement Channel:</strong>{" "}
            Official server updates from Admins &amp; Announcers.
          </span>
        </div>
      </div>
    );
  }
  const handleCreatePost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !body.trim() || posting || !channel) return;
    setPosting(true);
    try {
      const cleanTitle = title.trim();
      const cleanBody = body.trim();
      await channel.sendMessage({
        text: `**${cleanTitle}**\n${cleanBody}`,
        forum_post: true,
        forum_title: cleanTitle,
        forum_body: cleanBody,
        forum_tag: tag,
      } as any);
      setTitle("");
      setBody("");
      setShowNewPost(false);
    } catch (err) {
      console.error("Failed to create forum post:", err);
    } finally {
      setPosting(false);
    }
  };

  const handleAddReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPost?.id || !replyText.trim() || sendingReply || !channel) return;
    setSendingReply(true);
    try {
      await channel.sendMessage({
        text: replyText.trim(),
        parent_id: selectedPost.id,
        show_in_channel: false,
      } as any);
      setReplyText("");
    } catch (err) {
      console.error("Failed to send forum reply:", err);
    } finally {
      setSendingReply(false);
    }
  };

  const parsePostFields = (m: any) => {
    const rawText = String(m?.text || "");
    const lines = rawText.split("\n");
    const derivedTitle =
      m?.forum_title ||
      lines[0]?.replace(/^\*\*|\*\*$/g, "").trim() ||
      "Untitled Post";
    const derivedBody =
      m?.forum_body ||
      (lines.length > 1 ? lines.slice(1).join("\n").trim() : rawText);
    const derivedTag = m?.forum_tag || "Discussion";
    const authorName =
      m?.user?.displayName || m?.user?.name || m?.user?.id || "Member";
    const timeStr = m?.created_at
      ? new Date(m.created_at).toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
        })
      : "";
    return { derivedTitle, derivedBody, derivedTag, authorName, timeStr };
  };

  const filteredPosts = posts.filter((p) => {
    const { derivedTitle, derivedBody, derivedTag } = parsePostFields(p);
    if (activeTagFilter !== "All" && derivedTag !== activeTagFilter) {
      return false;
    }
    const q = searchTerm.trim().toLowerCase();
    if (!q) return true;
    return (
      derivedTitle.toLowerCase().includes(q) ||
      derivedBody.toLowerCase().includes(q)
    );
  });

  return (
    <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-2xl bg-[#081914] border border-sky-400/25">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-sky-500/15 border border-sky-400/30 text-sky-300 flex items-center justify-center shrink-0">
            <MessageSquareText className="w-5 h-5" />
          </div>
          <div>
            <div className="text-sm font-extrabold text-white">
              #{channel?.data?.name || "forum"} — Forum
            </div>
            <div className="text-[11px] text-emerald-300/70">
              Create topic posts &amp; discuss inside dedicated threads
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            setSelectedPost(null);
            setShowNewPost((v) => !v);
          }}
          className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer shadow-sm"
        >
          <Plus className="w-4 h-4" />
          <span>{showNewPost ? "Cancel" : "New Post"}</span>
        </button>
      </div>

      {!selectedPost && !showNewPost && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {["All", ...FORUM_TAGS].map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setActiveTagFilter(t)}
                className={`px-2.5 py-1 rounded-full text-[11px] font-extrabold transition cursor-pointer ${
                  activeTagFilter === t
                    ? "bg-sky-500 text-white"
                    : "bg-[#081914] border border-emerald-500/20 text-emerald-200/75 hover:text-white"
                }`}
              >
                {t}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-56">
            <Search className="w-3.5 h-3.5 text-emerald-400/60 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search forum posts..."
              className="w-full pl-8 pr-3 py-1.5 rounded-xl bg-[#081914] border border-emerald-500/20 text-xs text-white placeholder:text-emerald-300/45 focus:outline-none focus:border-sky-400"
            />
          </div>
        </div>
      )}

      {showNewPost && (
        <form
          onSubmit={handleCreatePost}
          className="p-4 rounded-2xl bg-[#081914] border border-emerald-500/30 space-y-3"
        >
          <div className="text-xs font-extrabold text-white">
            Start a New Forum Post
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {FORUM_TAGS.map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTag(t)}
                className={`px-2.5 py-1 rounded-full text-[11px] font-extrabold cursor-pointer ${
                  tag === t
                    ? "bg-sky-500 text-white"
                    : "bg-[#0d261e] text-emerald-200/75"
                }`}
              >
                {t}
              </button>
            ))}
          </div>

          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Post title..."
            autoFocus
            className="w-full px-3.5 py-2 rounded-xl bg-[#0d261e] border border-emerald-500/25 text-xs text-white focus:outline-none focus:border-sky-400"
          />

          <textarea
            rows={4}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Write your topic details..."
            className="w-full p-3 rounded-xl bg-[#0d261e] border border-emerald-500/25 text-xs text-white focus:outline-none focus:border-sky-400"
          />

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowNewPost(false)}
              className="px-3.5 py-2 rounded-xl bg-[#0d261e] text-xs font-bold text-emerald-200 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={posting || !title.trim() || !body.trim()}
              className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-45 text-white text-xs font-extrabold cursor-pointer"
            >
              {posting ? "Publishing..." : "Publish Post"}
            </button>
          </div>
        </form>
      )}
      {selectedPost ? (
        (() => {
          const { derivedTitle, derivedBody, derivedTag, authorName, timeStr } =
            parsePostFields(selectedPost);
          return (
            <div className="space-y-4">
              <button
                type="button"
                onClick={() => setSelectedPost(null)}
                className="text-xs font-bold text-emerald-300 hover:underline cursor-pointer"
              >
                ← Back to all posts
              </button>

              <div className="p-4 rounded-2xl bg-[#081914] border border-emerald-500/25 space-y-2">
                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-sky-500/15 border border-sky-400/30 text-sky-200 text-[10px] font-bold">
                    <Tag className="w-2.5 h-2.5" /> {derivedTag}
                  </span>
                  <span className="text-[11px] text-emerald-300/60">
                    Posted by {authorName} {timeStr ? `· ${timeStr}` : ""}
                  </span>
                </div>
                <h3 className="text-base font-extrabold text-white">
                  {derivedTitle}
                </h3>
                <p className="text-xs text-emerald-50/90 whitespace-pre-wrap leading-relaxed">
                  {derivedBody}
                </p>
              </div>

              <div className="space-y-2">
                <div className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-300/75">
                  Thread Replies ({replies.length})
                </div>
                {loadingReplies ? (
                  <div className="text-xs text-emerald-300/60">
                    Loading replies...
                  </div>
                ) : replies.length === 0 ? (
                  <div className="p-3 rounded-xl bg-[#081914] border border-emerald-500/15 text-xs text-emerald-300/60">
                    No replies yet — start the conversation below!
                  </div>
                ) : (
                  replies.map((r) => {
                    const rAuthor =
                      r?.user?.displayName ||
                      r?.user?.name ||
                      r?.user?.id ||
                      "Member";
                    const rTime = r?.created_at
                      ? new Date(r.created_at).toLocaleTimeString([], {
                          hour: "2-digit",
                          minute: "2-digit",
                        })
                      : "";
                    return (
                      <div
                        key={r.id}
                        className="p-3 rounded-xl bg-[#081914] border border-emerald-500/15 space-y-1"
                      >
                        <div className="text-[11px] font-extrabold text-emerald-300">
                          {rAuthor}{" "}
                          {rTime && (
                            <span className="font-normal text-emerald-300/50">
                              · {rTime}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-emerald-50 whitespace-pre-wrap">
                          {r.text}
                        </p>
                      </div>
                    );
                  })
                )}
              </div>

              <form onSubmit={handleAddReply} className="flex items-center gap-2">
                <input
                  type="text"
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  placeholder="Reply to this thread..."
                  className="flex-1 px-3.5 py-2 rounded-xl bg-[#0d261e] border border-emerald-500/25 text-xs text-white focus:outline-none focus:border-sky-400"
                />
                <button
                  type="submit"
                  disabled={sendingReply || !replyText.trim()}
                  className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-45 text-white text-xs font-extrabold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{sendingReply ? "Sending..." : "Reply"}</span>
                </button>
              </form>
            </div>
          );
        })()
      ) : loadingPosts ? (
        <div className="p-6 text-center text-xs text-emerald-300/65">
          Loading forum posts...
        </div>
      ) : filteredPosts.length === 0 ? (
        <div className="p-8 rounded-2xl bg-[#081914] border border-emerald-500/15 text-center text-xs text-emerald-300/65">
          No forum posts yet. Click <strong>New Post</strong> above to start the
          first thread!
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {filteredPosts.map((p) => {
            const { derivedTitle, derivedBody, derivedTag, authorName, timeStr } =
              parsePostFields(p);
            const count = Number(p?.reply_count || 0);
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => openPostThread(p)}
                className="w-full text-left p-4 rounded-2xl bg-[#081914] hover:bg-[#0d261e] border border-emerald-500/20 hover:border-sky-400/40 transition flex flex-col justify-between gap-3 cursor-pointer"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="px-2 py-0.5 rounded-full bg-sky-500/15 text-sky-300 text-[10px] font-bold">
                      {derivedTag}
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-[#061410] border border-emerald-500/20 text-[10px] font-extrabold text-emerald-300">
                      {count} {count === 1 ? "reply" : "replies"}
                    </span>
                  </div>
                  <div className="text-sm font-extrabold text-white line-clamp-1">
                    {derivedTitle}
                  </div>
                  <p className="text-xs text-emerald-200/70 line-clamp-2">
                    {derivedBody}
                  </p>
                </div>
                <div className="text-[10px] text-emerald-300/50 pt-1 border-t border-emerald-500/10">
                  by {authorName} {timeStr ? `· ${timeStr}` : ""}
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
