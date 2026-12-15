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
} from "lucide-react";
import { ServerObject } from "../types/DiscordContext";

interface ForumPost {
  id: string;
  title: string;
  body: string;
  tag: string;
  authorId: string;
  authorName: string;
  createdAt: string;
  replies: Array<{
    id: string;
    authorId: string;
    authorName: string;
    text: string;
    createdAt: string;
  }>;
}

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
  const currentUserName = String(
    client?.user?.displayName || client?.user?.name || currentUserId || "Member"
  );

  const channelId = String(channel?.id || "");
  const channelKind = String(channel?.data?.channelKind || "text");
  const storageKey = `leafsty_forum_posts_${channelId}`;

  const [posts, setPosts] = useState<ForumPost[]>([]);
  const [selectedPostId, setSelectedPostId] = useState<string | null>(null);
  const [showNewPost, setShowNewPost] = useState(false);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [tag, setTag] = useState(FORUM_TAGS[0]);
  const [replyText, setReplyText] = useState("");

  useEffect(() => {
    if (!channelId) return;
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey) || "[]");
      if (Array.isArray(saved)) setPosts(saved);
    } catch {
      setPosts([]);
    }
    setSelectedPostId(null);
    setShowNewPost(false);
  }, [channelId, storageKey]);

  const savePosts = (next: ForumPost[]) => {
    setPosts(next);
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
    } catch {}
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
                Read the guidelines below and confirm to unlock full server perks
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
  const activePost = posts.find((p) => p.id === selectedPostId) || null;

  const handleCreatePost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !body.trim()) return;
    const newPost: ForumPost = {
      id: `post-${Date.now().toString(36)}`,
      title: title.trim(),
      body: body.trim(),
      tag,
      authorId: currentUserId,
      authorName: currentUserName,
      createdAt: new Date().toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      }),
      replies: [],
    };
    savePosts([newPost, ...posts]);
    await channel
      ?.sendMessage?.({
        text: `💬 **[Forum Post · ${tag}] ${newPost.title}**\n${newPost.body}`,
      })
      .catch(() => {});
    setTitle("");
    setBody("");
    setShowNewPost(false);
  };

  const handleAddReply = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePost || !replyText.trim()) return;
    const next = posts.map((p) =>
      p.id === activePost.id
        ? {
            ...p,
            replies: [
              ...p.replies,
              {
                id: `rep-${Date.now().toString(36)}`,
                authorId: currentUserId,
                authorName: currentUserName,
                text: replyText.trim(),
                createdAt: new Date().toLocaleTimeString([], {
                  hour: "2-digit",
                  minute: "2-digit",
                }),
              },
            ],
          }
        : p
    );
    savePosts(next);
    setReplyText("");
  };

  return (
    <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 p-4 rounded-2xl bg-[#081914] border border-sky-400/25">
        <div className="flex items-center gap-2.5">
          <MessageSquareText className="w-5 h-5 text-sky-400" />
          <div>
            <div className="text-sm font-extrabold text-white">
              #{channel?.data?.name || "forum"} — Forum Board
            </div>
            <div className="text-[11px] text-emerald-300/70">
              Start a topic thread or jump into an existing discussion
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            setSelectedPostId(null);
            setShowNewPost((v) => !v);
          }}
          className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>{showNewPost ? "Close Form" : "New Post"}</span>
        </button>
      </div>

      {showNewPost && (
        <form
          onSubmit={handleCreatePost}
          className="p-4 rounded-2xl bg-[#081914] border border-emerald-500/30 space-y-3"
        >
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
            className="w-full px-3.5 py-2 rounded-xl bg-[#0d261e] border border-emerald-500/25 text-xs text-white focus:outline-none"
          />

          <textarea
            rows={3}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Write your topic details..."
            className="w-full p-3 rounded-xl bg-[#0d261e] border border-emerald-500/25 text-xs text-white focus:outline-none"
          />

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={!title.trim() || !body.trim()}
              className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-45 text-white text-xs font-extrabold cursor-pointer"
            >
              Publish Forum Post
            </button>
          </div>
        </form>
      )}

      {activePost ? (
        <div className="space-y-4">
          <button
            type="button"
            onClick={() => setSelectedPostId(null)}
            className="text-xs font-bold text-emerald-300 hover:underline cursor-pointer"
          >
            ← Back to all posts
          </button>

          <div className="p-4 rounded-2xl bg-[#081914] border border-emerald-500/25 space-y-2">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-sky-500/15 border border-sky-400/30 text-sky-200 text-[10px] font-bold">
                <Tag className="w-2.5 h-2.5" /> {activePost.tag}
              </span>
              <span className="text-[11px] text-emerald-300/60">
                Posted by {activePost.authorName} · {activePost.createdAt}
              </span>
            </div>
            <h3 className="text-base font-extrabold text-white">
              {activePost.title}
            </h3>
            <p className="text-xs text-emerald-50/90 whitespace-pre-wrap leading-relaxed">
              {activePost.body}
            </p>
          </div>

          <div className="space-y-2">
            <div className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-300/75">
              Replies ({activePost.replies.length})
            </div>
            {activePost.replies.map((r) => (
              <div
                key={r.id}
                className="p-3 rounded-xl bg-[#081914] border border-emerald-500/15 space-y-1"
              >
                <div className="text-[11px] font-extrabold text-emerald-300">
                  {r.authorName}{" "}
                  <span className="font-normal text-emerald-300/50">
                    · {r.createdAt}
                  </span>
                </div>
                <p className="text-xs text-emerald-50 whitespace-pre-wrap">
                  {r.text}
                </p>
              </div>
            ))}
          </div>

          <form onSubmit={handleAddReply} className="flex items-center gap-2">
            <input
              type="text"
              value={replyText}
              onChange={(e) => setReplyText(e.target.value)}
              placeholder="Write a reply..."
              className="flex-1 px-3.5 py-2 rounded-xl bg-[#0d261e] border border-emerald-500/25 text-xs text-white focus:outline-none"
            />
            <button
              type="submit"
              disabled={!replyText.trim()}
              className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-45 text-white text-xs font-extrabold inline-flex items-center gap-1 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Reply</span>
            </button>
          </form>
        </div>
      ) : posts.length === 0 ? (
        <div className="p-8 rounded-2xl bg-[#081914] border border-emerald-500/15 text-center text-xs text-emerald-300/65">
          No forum posts yet. Click <strong>New Post</strong> above to start the
          first thread!
        </div>
      ) : (
        <div className="space-y-2.5">
          {posts.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setSelectedPostId(p.id)}
              className="w-full text-left p-4 rounded-2xl bg-[#081914] hover:bg-[#0d261e] border border-emerald-500/20 transition flex items-start justify-between gap-3 cursor-pointer"
            >
              <div className="min-w-0 space-y-1">
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded-full bg-sky-500/15 text-sky-300 text-[10px] font-bold">
                    {p.tag}
                  </span>
                  <span className="text-xs font-extrabold text-white truncate">
                    {p.title}
                  </span>
                </div>
                <p className="text-[11px] text-emerald-200/70 line-clamp-1">
                  {p.body}
                </p>
                <div className="text-[10px] text-emerald-300/50">
                  by {p.authorName} · {p.createdAt}
                </div>
              </div>
              <span className="px-2.5 py-1 rounded-full bg-[#061410] border border-emerald-500/20 text-[10px] font-extrabold text-emerald-300 shrink-0">
                {p.replies.length}{" "}
                {p.replies.length === 1 ? "reply" : "replies"}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}