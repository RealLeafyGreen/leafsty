"use client";

import React, { Dispatch, SetStateAction } from "react";
import { Ban, Flag, Trash2 } from "lucide-react";

interface MessageOptionsProps {
  displayOptions: boolean;
  setDisplayOptions: Dispatch<SetStateAction<boolean>>;
  handleOpenThread: (event: React.MouseEvent) => void;
  setShowReactions: Dispatch<SetStateAction<boolean>>;
  targetUser?: { id: string; name?: string };
  currentUserId?: string;
  isOwnMessage?: boolean;
  isAdmin?: boolean;
  isBlocked?: boolean;
  onBlockUser?: (user: { id: string; name?: string }) => void;
  onReportUser?: (user: { id: string; name?: string }) => void;
  onDeleteMessage?: () => void;
  onDeleteUser?: (user: { id: string; name?: string }) => void;
}

export default function MessageOptions({
  displayOptions,
  setDisplayOptions,
  handleOpenThread,
  setShowReactions,
  targetUser,
  currentUserId,
  isOwnMessage = false,
  isAdmin = false,
  isBlocked = false,
  onBlockUser,
  onReportUser,
  onDeleteMessage,
  onDeleteUser,
}: MessageOptionsProps) {
  if (!displayOptions) return null;

  const isOtherUser =
    Boolean(targetUser?.id) &&
    targetUser?.id !== currentUserId &&
    !isOwnMessage;

  return (
    <div
      onMouseEnter={() => setDisplayOptions(true)}
      onMouseLeave={() => setDisplayOptions(false)}
      className="absolute right-4 -top-4 flex items-center bg-[#061410] border border-emerald-500/30 rounded-xl shadow-lg overflow-hidden z-20"
    >
      <button
        type="button"
        onClick={() => setShowReactions((prev) => !prev)}
        title="Add Reaction"
        className="p-1.5 text-emerald-200/80 hover:bg-emerald-500/20 hover:text-white transition cursor-pointer"
      >
        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14.828 14.828a4 4 0 01-5.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
      </button>

      <button
        type="button"
        onClick={handleOpenThread}
        title="Reply"
        className="p-1.5 text-emerald-200/80 hover:bg-emerald-500/20 hover:text-white transition cursor-pointer"
      >
        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h10a8 8 0 018 8v2M3 10l6 6m-6-6l6-6" />
        </svg>
      </button>

      {isOtherUser && targetUser && (
        <>
          <button
            type="button"
            onClick={() => onBlockUser?.(targetUser)}
            title={isBlocked ? `Unblock ${targetUser.name || targetUser.id}` : `Block ${targetUser.name || targetUser.id}`}
            className={`p-1.5 transition cursor-pointer ${
              isBlocked
                ? "text-amber-300 bg-amber-500/15 hover:bg-amber-500/25"
                : "text-emerald-200/80 hover:bg-amber-500/20 hover:text-amber-300"
            }`}
          >
            <Ban className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => onReportUser?.(targetUser)}
            title={`Report ${targetUser.name || targetUser.id}`}
            className="p-1.5 text-emerald-200/80 hover:bg-orange-500/20 hover:text-orange-300 transition cursor-pointer"
          >
            <Flag className="w-4 h-4" />
          </button>
        </>
      )}

      {(isOwnMessage || isAdmin) && onDeleteMessage && (
        <button
          type="button"
          onClick={onDeleteMessage}
          title="Delete Message"
          className="p-1.5 text-emerald-200/80 hover:bg-red-500/20 hover:text-red-300 transition cursor-pointer"
        >
          <Trash2 className="w-4 h-4" />
        </button>
      )}

      {isOtherUser && isAdmin && targetUser && onDeleteUser && (
        <button
          type="button"
          onClick={() => onDeleteUser(targetUser)}
          title={`Admin: Delete User ${targetUser.name || targetUser.id}`}
          className="px-2 py-1.5 text-[10px] font-extrabold text-red-300 bg-red-500/15 hover:bg-red-500/30 transition cursor-pointer"
        >
          Del User
        </button>
      )}
    </div>
  );
}
