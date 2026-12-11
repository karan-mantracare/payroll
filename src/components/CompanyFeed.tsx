"use client";

import React, { useState, useEffect, useCallback, useRef } from "react";
import {
  Smile,
  SmilePlus,
  Send,
  MessageSquare,
  Trash2,
  Loader2,
  Sparkles,
  RefreshCw,
  Bold,
  Italic,
  Underline,
  Strikethrough,
  Code,
  List,
  ListOrdered,
  Plus,
  BarChart3,
  X,
  Check,
  Reply,
  AtSign,
} from "lucide-react";

const EMOJI_CATEGORIES: Array<{
  title: string;
  items: Array<{ emoji: string; keywords: string }>;
}> = [
  {
    title: "Frequently used",
    items: [
      { emoji: "😊", keywords: "smile happy" },
      { emoji: "🎉", keywords: "party celebrate congrats" },
      { emoji: "👏", keywords: "clap applause bravo" },
      { emoji: "❤️", keywords: "heart love" },
      { emoji: "🔥", keywords: "fire lit hot" },
      { emoji: "👍", keywords: "thumbs up ok good" },
      { emoji: "🙌", keywords: "hands high five celebrate" },
      { emoji: "🚀", keywords: "rocket launch ship" },
    ],
  },
  {
    title: "Smileys & people",
    items: [
      { emoji: "😀", keywords: "grin happy" },
      { emoji: "😃", keywords: "smile joy" },
      { emoji: "😄", keywords: "laugh happy" },
      { emoji: "😁", keywords: "beam grin" },
      { emoji: "😅", keywords: "sweat laugh relief" },
      { emoji: "😂", keywords: "laugh cry funny" },
      { emoji: "🤣", keywords: "rofl funny" },
      { emoji: "😉", keywords: "wink" },
      { emoji: "🥰", keywords: "love hearts" },
      { emoji: "😍", keywords: "heart eyes love" },
      { emoji: "🤩", keywords: "star struck wow" },
      { emoji: "😎", keywords: "cool sunglasses" },
      { emoji: "🥳", keywords: "party birthday" },
      { emoji: "🤔", keywords: "think hmm" },
      { emoji: "😮", keywords: "wow surprised" },
      { emoji: "🙏", keywords: "thanks please pray" },
    ],
  },
  {
    title: "Gestures & work",
    items: [
      { emoji: "🤝", keywords: "handshake deal agree" },
      { emoji: "👌", keywords: "ok perfect" },
      { emoji: "✌️", keywords: "peace victory" },
      { emoji: "💪", keywords: "strong muscle power" },
      { emoji: "💡", keywords: "idea light bulb" },
      { emoji: "🎯", keywords: "target goal bullseye" },
      { emoji: "🏆", keywords: "trophy win award" },
      { emoji: "💯", keywords: "100 percent perfect" },
      { emoji: "✅", keywords: "check done yes" },
      { emoji: "☕", keywords: "coffee tea break" },
      { emoji: "✨", keywords: "sparkles magic" },
      { emoji: "🌟", keywords: "star shine" },
      { emoji: "👀", keywords: "eyes look" },
      { emoji: "🫶", keywords: "heart hands love" },
      { emoji: "💐", keywords: "flowers congrats" },
      { emoji: "🎂", keywords: "cake birthday" },
    ],
  },
];

const COMPOSER_SMILIES = [
  "😊", "🎉", "👏", "❤️", "🔥", "👍", "🙌", "💡",
  "🚀", "😂", "🤝", "✨", "☕", "🎯", "💪", "🥰",
  "😎", "🥳", "🌟", "🙏",
];

const WORK_STICKERS: Array<{
  id: string;
  emoji: string;
  label: string;
  style: string;
}> = [
  { id: "good_to_go", emoji: "👍", label: "Good to go", style: "from-blue-500 to-indigo-600 text-white" },
  { id: "approved", emoji: "✅", label: "Approved", style: "from-emerald-500 to-teal-600 text-white" },
  { id: "dream_team", emoji: "🚀", label: "Dream Team", style: "from-violet-500 to-fuchsia-600 text-white" },
  { id: "coffee_break", emoji: "☕", label: "Brew Break", style: "from-amber-500 to-orange-600 text-white" },
  { id: "on_fire", emoji: "🔥", label: "On Fire!", style: "from-rose-500 to-orange-500 text-white" },
  { id: "congrats", emoji: "🎉", label: "Congrats!", style: "from-sky-500 to-blue-600 text-white" },
  { id: "thank_you", emoji: "🙏", label: "Thank You", style: "from-indigo-500 to-purple-600 text-white" },
  { id: "great_job", emoji: "🏆", label: "Great Job", style: "from-amber-400 to-yellow-600 text-slate-900" },
];

const REACTION_EMOJIS = ["👍", "❤️", "🎉", "😂", "👏", "🔥", "🚀", "💡"];

const EXTRA_REACTION_EMOJIS = [
  "👍", "❤️", "🎉", "😂", "👏", "🔥", "🚀", "💡",
  "😊", "🙌", "🤝", "✨", "🎯", "💪", "🥰", "😎",
  "🥳", "🌟", "🙏", "💯", "✅", "👀", "🤔", "😮",
  "😢", "☕", "🏆", "💐", "🫶", "👌",
];

interface FeedComment {
  id: string;
  postId: string;
  parentCommentId?: string | null;
  replyToName?: string | null;
  authorId: string;
  authorName: string;
  content: string;
  createdAt: number;
  reactions?: FeedReaction[];
}

interface FeedMember {
  id: string;
  name: string;
  employeeCode: string;
  jobTitle: string;
}

interface FeedReaction {
  emoji: string;
  count: number;
  reactedByMe: boolean;
  users: string[];
}

interface FeedPollOption {
  id: string;
  label: string;
  votes: number;
  votedByMe: boolean;
}

interface FeedPoll {
  question: string;
  allowMultiple: boolean;
  options: FeedPollOption[];
  totalVotes: number;
  totalVoters: number;
}

interface FeedPost {
  id: string;
  organizationId: string;
  authorId: string;
  authorName: string;
  authorRole: string;
  content: string;
  createdAt: number;
  poll?: FeedPoll | null;
  comments: FeedComment[];
  reactions: FeedReaction[];
}

interface CompanyFeedProps {
  currentUserId?: string;
  currentUserName?: string;
  isAdmin?: boolean;
}

function getInitials(name: string): string {
  const parts = String(name || "E").trim().split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return parts[0].slice(0, 2).toUpperCase();
}

function formatTimeAgo(ts: number): string {
  const diffSec = Math.floor((Date.now() - ts) / 1000);
  if (diffSec < 60) return "Just now";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 7) return `${diffDay}d ago`;
  return new Date(ts).toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function renderInlineFormatting(text: string, keyPrefix: string): React.ReactNode[] {
  const tokens = text.split(
    /(\[sticker:[a-z0-9_]+\]|\*\*[^*]+\*\*|__[^_]+__|~~[^~]+~~|\*[^*]+\*|`[^`]+`|@[A-Za-z][A-Za-z0-9]*(?:\s+[A-Za-z][A-Za-z0-9]*)?)/g
  );
  return tokens.map((part, idx) => {
    if (part.startsWith("[sticker:") && part.endsWith("]")) {
      const stickerId = part.slice(9, -1);
      const sticker = WORK_STICKERS.find((s) => s.id === stickerId);
      if (sticker) {
        return (
          <span
            key={`${keyPrefix}-st-${idx}`}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-2xl bg-gradient-to-r ${sticker.style} text-xs font-bold shadow-sm my-0.5`}
          >
            <span className="text-base leading-none">{sticker.emoji}</span>
            <span>{sticker.label}</span>
          </span>
        );
      }
    }
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return (
        <strong key={`${keyPrefix}-b-${idx}`} className="font-bold">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith("__") && part.endsWith("__") && part.length > 4) {
      return (
        <u key={`${keyPrefix}-u-${idx}`} className="underline underline-offset-2">
          {part.slice(2, -2)}
        </u>
      );
    }
    if (part.startsWith("~~") && part.endsWith("~~") && part.length > 4) {
      return (
        <s key={`${keyPrefix}-s-${idx}`} className="line-through text-slate-400">
          {part.slice(2, -2)}
        </s>
      );
    }
    if (part.startsWith("*") && part.endsWith("*") && part.length > 2) {
      return (
        <em key={`${keyPrefix}-i-${idx}`} className="italic">
          {part.slice(1, -1)}
        </em>
      );
    }
    if (part.startsWith("`") && part.endsWith("`") && part.length > 2) {
      return (
        <code
          key={`${keyPrefix}-c-${idx}`}
          className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[#293381] dark:text-[#36B4FF] font-mono text-[11px]"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    if (part.startsWith("@") && part.length > 1) {
      return (
        <span
          key={`${keyPrefix}-m-${idx}`}
          className="font-semibold text-[#293381] dark:text-[#36B4FF] bg-[#36B4FF]/10 px-1 rounded"
        >
          {part}
        </span>
      );
    }
    return <React.Fragment key={`${keyPrefix}-t-${idx}`}>{part}</React.Fragment>;
  });
}

function detectMentionQuery(text: string, cursorPos: number): { start: number; query: string } | null {
  const before = text.slice(0, cursorPos);
  const match = before.match(/(?:^|\s)@([A-Za-z0-9_ ]{0,25})$/);
  if (!match) return null;
  const start = before.lastIndexOf("@");
  return { start, query: match[1] };
}

function renderFormattedContent(content: string): React.ReactNode {
  const lines = content.split("\n");
  const blocks: React.ReactNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    // Bullet list (- item or • item)
    if (/^\s*[-•]\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*[-•]\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*[-•]\s+/, ""));
        i++;
      }
      blocks.push(
        <ul key={`ul-${i}`} className="list-disc pl-5 space-y-0.5 my-1">
          {items.map((item, idx) => (
            <li key={`uli-${idx}`}>{renderInlineFormatting(item, `ul-${i}-${idx}`)}</li>
          ))}
        </ul>
      );
      continue;
    }

    // Numbered list (1. item)
    if (/^\s*\d+\.\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*\d+\.\s+/, ""));
        i++;
      }
      blocks.push(
        <ol key={`ol-${i}`} className="list-decimal pl-5 space-y-0.5 my-1">
          {items.map((item, idx) => (
            <li key={`oli-${idx}`}>{renderInlineFormatting(item, `ol-${i}-${idx}`)}</li>
          ))}
        </ol>
      );
      continue;
    }

    blocks.push(
      <p key={`p-${i}`} className={line === "" ? "h-2" : undefined}>
        {renderInlineFormatting(line, `p-${i}`)}
      </p>
    );
    i++;
  }

  return <div className="space-y-0.5">{blocks}</div>;
}

export function CompanyFeed({
  currentUserId,
  currentUserName,
  isAdmin = false,
}: CompanyFeedProps) {
  const [posts, setPosts] = useState<FeedPost[]>([]);
  const [members, setMembers] = useState<FeedMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [newPost, setNewPost] = useState("");
  const [posting, setPosting] = useState(false);
  const [showPostSmilies, setShowPostSmilies] = useState(false);
  const [smileyTab, setSmileyTab] = useState<"emoji" | "stickers">("emoji");
  const [emojiSearch, setEmojiSearch] = useState("");
  const [composerHeight, setComposerHeight] = useState(38);

  const [openReactionPickerFor, setOpenReactionPickerFor] = useState<string | null>(null);
  const [expandedReactionPickerFor, setExpandedReactionPickerFor] = useState<string | null>(null);
  const [openCommentReactionPickerFor, setOpenCommentReactionPickerFor] = useState<string | null>(null);
  const [expandedCommentReactionPickerFor, setExpandedCommentReactionPickerFor] = useState<string | null>(null);
  const [replyingTo, setReplyingTo] = useState<{
    postId: string;
    commentId: string;
    authorName: string;
    snippet: string;
  } | null>(null);
  const [postMention, setPostMention] = useState<{ start: number; query: string } | null>(null);
  const [commentMention, setCommentMention] = useState<{
    postId: string;
    start: number;
    query: string;
  } | null>(null);
  const [openCommentsFor, setOpenCommentsFor] = useState<Record<string, boolean>>({});
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});
  const [commentSubmitting, setCommentSubmitting] = useState<Record<string, boolean>>({});
  const [openCommentSmiliesFor, setOpenCommentSmiliesFor] = useState<string | null>(null);
  const [deletingPostId, setDeletingPostId] = useState<string | null>(null);

  // Poll modal state
  const [showPollModal, setShowPollModal] = useState(false);
  const [pollQuestion, setPollQuestion] = useState("");
  const [pollOptions, setPollOptions] = useState<string[]>(["", ""]);
  const [pollAllowMultiple, setPollAllowMultiple] = useState(false);
  const [pollSubmitting, setPollSubmitting] = useState(false);
  const [votingOptionKey, setVotingOptionKey] = useState<string | null>(null);

  const containerRef = useRef<HTMLDivElement>(null);
  const postTextareaRef = useRef<HTMLTextAreaElement>(null);
  const feedListRef = useRef<HTMLDivElement>(null);
  const commentInputRefs = useRef<Record<string, HTMLInputElement | null>>({});

  const applyWrapFormat = (wrapper: string, placeholder: string) => {
    const el = postTextareaRef.current;
    if (!el) return;
    const start = el.selectionStart ?? newPost.length;
    const end = el.selectionEnd ?? newPost.length;
    const selected = newPost.slice(start, end);
    const wLen = wrapper.length;

    // If already wrapped, unwrap
    if (
      start >= wLen &&
      newPost.slice(start - wLen, start) === wrapper &&
      newPost.slice(end, end + wLen) === wrapper
    ) {
      const updated =
        newPost.slice(0, start - wLen) + selected + newPost.slice(end + wLen);
      setNewPost(updated);
      requestAnimationFrame(() => {
        el.focus();
        el.setSelectionRange(start - wLen, end - wLen);
      });
      return;
    }

    const inner = selected || placeholder;
    const updated =
      newPost.slice(0, start) + wrapper + inner + wrapper + newPost.slice(end);
    setNewPost(updated);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start + wLen, start + wLen + inner.length);
    });
  };

  const applyListFormat = (ordered: boolean) => {
    const el = postTextareaRef.current;
    if (!el) return;
    const start = el.selectionStart ?? newPost.length;
    const end = el.selectionEnd ?? newPost.length;

    const lineStart = newPost.lastIndexOf("\n", start - 1) + 1;
    const nextNewline = newPost.indexOf("\n", end);
    const lineEnd = nextNewline === -1 ? newPost.length : nextNewline;

    const block = newPost.slice(lineStart, lineEnd);
    const lines = block.split("\n");
    const formattedLines = lines.map((line, idx) => {
      const stripped = line.replace(/^\s*(?:[-•]|\d+\.)\s+/, "");
      return ordered ? `${idx + 1}. ${stripped}` : `- ${stripped}`;
    });

    const replacement = formattedLines.join("\n");
    const updated =
      newPost.slice(0, lineStart) + replacement + newPost.slice(lineEnd);
    setNewPost(updated);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(lineStart, lineStart + replacement.length);
    });
  };

  const handlePostKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey) {
      const key = e.key.toLowerCase();
      if (key === "b") {
        e.preventDefault();
        applyWrapFormat("**", "bold text");
      } else if (key === "i") {
        e.preventDefault();
        applyWrapFormat("*", "italic text");
      } else if (key === "u") {
        e.preventDefault();
        applyWrapFormat("__", "underlined text");
      } else if (e.key === "Enter") {
        e.preventDefault();
        if (newPost.trim() && !posting) {
          e.currentTarget.form?.requestSubmit();
        }
      }
    }
  };

  const fetchFeed = useCallback(async () => {
    try {
      const res = await fetch("/payroll/api/dash/feed", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setPosts(data.posts || []);
        if (Array.isArray(data.members)) {
          setMembers(data.members);
        }
      }
    } catch {
      // ignore transient errors
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchFeed();
  }, [fetchFeed]);

  useEffect(() => {
    if (feedListRef.current) {
      feedListRef.current.scrollTop = feedListRef.current.scrollHeight;
    }
  }, [posts.length]);

  // Close emoji popovers on Escape or outside click
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setShowPostSmilies(false);
        setOpenReactionPickerFor(null);
        setExpandedReactionPickerFor(null);
        setOpenCommentSmiliesFor(null);
        setOpenCommentReactionPickerFor(null);
        setExpandedCommentReactionPickerFor(null);
        setPostMention(null);
        setCommentMention(null);
        setShowPollModal(false);
      }
    };
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target || !target.closest("[data-feed-popover]")) {
        setShowPostSmilies(false);
        setOpenReactionPickerFor(null);
        setExpandedReactionPickerFor(null);
        setOpenCommentSmiliesFor(null);
        setOpenCommentReactionPickerFor(null);
        setExpandedCommentReactionPickerFor(null);
        setPostMention(null);
        setCommentMention(null);
      }
    };
    document.addEventListener("keydown", handleKey);
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("keydown", handleKey);
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  const handleCreatePost = async (e: React.FormEvent) => {
    e.preventDefault();
    const content = newPost.trim();
    if (!content || posting) return;

    setPosting(true);
    try {
      const res = await fetch("/payroll/api/dash/feed", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content }),
      });
      if (res.ok) {
        setNewPost("");
        setShowPostSmilies(false);
        await fetchFeed();
      }
    } finally {
      setPosting(false);
    }
  };

  const handleToggleReaction = async (postId: string, emoji: string) => {
    setOpenReactionPickerFor(null);
    setExpandedReactionPickerFor(null);
    try {
      const res = await fetch(`/payroll/api/dash/feed/${postId}/react`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ emoji }),
      });
      if (res.ok) {
        await fetchFeed();
      }
    } catch {
      // ignore
    }
  };

  const handleToggleCommentReaction = async (commentId: string, emoji: string) => {
    setOpenCommentReactionPickerFor(null);
    setExpandedCommentReactionPickerFor(null);
    try {
      const res = await fetch(`/payroll/api/dash/feed/comment/${commentId}/react`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ emoji }),
      });
      if (res.ok) {
        await fetchFeed();
      }
    } catch {
      // ignore
    }
  };

  const handleAddComment = async (postId: string, e: React.FormEvent) => {
    e.preventDefault();
    const content = (commentDrafts[postId] || "").trim();
    if (!content || commentSubmitting[postId]) return;

    setCommentSubmitting((prev) => ({ ...prev, [postId]: true }));
    const activeReply = replyingTo?.postId === postId ? replyingTo : null;
    try {
      const res = await fetch(`/payroll/api/dash/feed/${postId}/comment`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          content,
          parentCommentId: activeReply?.commentId || null,
          replyToName: activeReply?.authorName || null,
        }),
      });
      if (res.ok) {
        setCommentDrafts((prev) => ({ ...prev, [postId]: "" }));
        setOpenCommentSmiliesFor(null);
        setCommentMention(null);
        if (activeReply) setReplyingTo(null);
        setOpenCommentsFor((prev) => ({ ...prev, [postId]: true }));
        await fetchFeed();
      }
    } finally {
      setCommentSubmitting((prev) => ({ ...prev, [postId]: false }));
    }
  };

  const insertPostMention = (memberName: string) => {
    const el = postTextareaRef.current;
    const cursor = el?.selectionStart ?? newPost.length;
    const start = postMention ? postMention.start : cursor;
    const before = newPost.slice(0, start);
    const after = newPost.slice(cursor);
    const inserted = `@${memberName} `;
    const updated = before + inserted + after;
    setNewPost(updated);
    setPostMention(null);
    requestAnimationFrame(() => {
      if (el) {
        el.focus();
        const pos = before.length + inserted.length;
        el.setSelectionRange(pos, pos);
      }
    });
  };

  const insertCommentMention = (postId: string, memberName: string) => {
    const el = commentInputRefs.current[postId];
    const current = commentDrafts[postId] || "";
    const cursor = el?.selectionStart ?? current.length;
    const start = commentMention?.postId === postId ? commentMention.start : cursor;
    const before = current.slice(0, start);
    const after = current.slice(cursor);
    const inserted = `@${memberName} `;
    const updated = before + inserted + after;
    setCommentDrafts((prev) => ({ ...prev, [postId]: updated }));
    setCommentMention(null);
    requestAnimationFrame(() => {
      if (el) {
        el.focus();
        const pos = before.length + inserted.length;
        el.setSelectionRange(pos, pos);
      }
    });
  };

  const handleDeletePost = async (postId: string) => {
    if (deletingPostId) return;
    setDeletingPostId(postId);
    try {
      const res = await fetch(`/payroll/api/dash/feed/${postId}`, { method: "DELETE" });
      if (res.ok) {
        setPosts((prev) => prev.filter((p) => p.id !== postId));
      }
    } finally {
      setDeletingPostId(null);
    }
  };

  const handleCreatePoll = async (e: React.FormEvent) => {
    e.preventDefault();
    const question = pollQuestion.trim();
    const validOptions = pollOptions.map((o) => o.trim()).filter(Boolean);
    if (!question || validOptions.length < 2 || pollSubmitting) return;

    setPollSubmitting(true);
    try {
      const res = await fetch("/payroll/api/dash/feed", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          content: question,
          poll: {
            question,
            options: validOptions,
            allowMultiple: pollAllowMultiple,
          },
        }),
      });
      if (res.ok) {
        setPollQuestion("");
        setPollOptions(["", ""]);
        setPollAllowMultiple(false);
        setShowPollModal(false);
        await fetchFeed();
      }
    } finally {
      setPollSubmitting(false);
    }
  };

  const handleVotePoll = async (postId: string, optionId: string) => {
    const key = `${postId}:${optionId}`;
    if (votingOptionKey) return;
    setVotingOptionKey(key);
    try {
      const res = await fetch(`/payroll/api/dash/feed/${postId}/vote`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ optionId }),
      });
      if (res.ok) {
        await fetchFeed();
      }
    } finally {
      setVotingOptionKey(null);
    }
  };

  return (
    <div ref={containerRef} className="h-full flex flex-col gap-3">
      {/* Header */}
      <div className="flex items-center justify-between flex-shrink-0">
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-[#36B4FF]" />
          <h2 className="text-sm font-bold uppercase tracking-wider text-[#293381] dark:text-slate-200">
            Team Feed
          </h2>
        </div>
        <button
          type="button"
          onClick={fetchFeed}
          title="Refresh feed"
          className="p-1.5 rounded-lg text-slate-400 hover:text-[#293381] dark:hover:text-[#36B4FF] hover:bg-slate-100 dark:hover:bg-slate-800 transition"
        >
          <RefreshCw className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Unified Chat Window Container */}
      <div className="flex-1 min-h-0 flex flex-col bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-2xl shadow-card overflow-hidden">
        {/* Posts List (Scrollable, newest at bottom) */}
        <div
          ref={feedListRef}
          className="flex-1 min-h-0 max-h-[460px] lg:max-h-none overflow-y-auto bg-slate-50/60 dark:bg-slate-950/30 p-3 space-y-2.5"
        >
          {loading ? (
            <div className="h-full min-h-[240px] p-8 flex items-center justify-center text-slate-400 text-xs gap-2">
              <Loader2 className="w-4 h-4 animate-spin text-[#36B4FF]" />
              <span>Loading team feed...</span>
            </div>
          ) : posts.length === 0 ? (
            <div className="h-full min-h-[240px] p-8 flex flex-col items-center justify-center text-center space-y-1.5">
              <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                No posts yet
              </p>
              <p className="text-xs text-slate-400">
                Be the first to share an update or say hello to your team! 👋
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {[...posts].reverse().map((post) => {
              const isOwnPost = Boolean(currentUserId && post.authorId === currentUserId);
              const canDelete = isAdmin || isOwnPost;
              const commentsExpanded = openCommentsFor[post.id] ?? post.comments.length > 0;

              return (
                <div
                  key={post.id}
                  className={`flex ${isOwnPost ? "justify-end" : "justify-start"}`}
                >
                  <article
                    className={`w-full sm:w-auto sm:min-w-[72%] max-w-[92%] rounded-2xl px-3.5 py-2.5 shadow-sm border space-y-2 ${
                      isOwnPost
                        ? "bg-[#293381]/[0.05] dark:bg-[#36B4FF]/10 border-[#293381]/25 dark:border-[#36B4FF]/30 rounded-tr-sm"
                        : "bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700 rounded-tl-sm"
                    }`}
                  >
                    {/* Post Content + Delete */}
                    <div className="flex items-start justify-between gap-2">
                      <div className="text-xs sm:text-sm text-slate-700 dark:text-slate-200 leading-relaxed break-words flex-1 min-w-0">
                        {post.poll ? (
                          <div className="space-y-2">
                            <div className="flex items-center gap-1.5 font-semibold text-[#293381] dark:text-white">
                              <BarChart3 className="w-4 h-4 text-[#36B4FF] flex-shrink-0" />
                              <span>{post.poll.question}</span>
                            </div>
                            <div className="space-y-1.5">
                              {post.poll.options.map((opt) => {
                                const total = post.poll!.totalVotes || 0;
                                const pct = total > 0 ? Math.round((opt.votes / total) * 100) : 0;
                                const isVoting = votingOptionKey === `${post.id}:${opt.id}`;

                                return (
                                  <button
                                    key={opt.id}
                                    type="button"
                                    onClick={() => handleVotePoll(post.id, opt.id)}
                                    disabled={Boolean(votingOptionKey)}
                                    className={`w-full relative overflow-hidden rounded-xl border px-3 py-2 text-left text-xs transition ${
                                      opt.votedByMe
                                        ? "border-[#36B4FF] bg-[#36B4FF]/10 dark:bg-[#36B4FF]/15"
                                        : "border-slate-300 dark:border-slate-700 bg-white/80 dark:bg-slate-800/60 hover:border-[#36B4FF]/70"
                                    }`}
                                  >
                                    <div
                                      className={`absolute inset-y-0 left-0 transition-all duration-300 ${
                                        opt.votedByMe
                                          ? "bg-[#36B4FF]/20 dark:bg-[#36B4FF]/25"
                                          : "bg-slate-200/60 dark:bg-slate-700/40"
                                      }`}
                                      style={{ width: `${pct}%` }}
                                    />
                                    <div className="relative flex items-center justify-between gap-2">
                                      <span className="flex items-center gap-1.5 font-medium text-slate-800 dark:text-slate-100">
                                        {opt.votedByMe && (
                                          <Check className="w-3.5 h-3.5 text-[#293381] dark:text-[#36B4FF] flex-shrink-0" />
                                        )}
                                        <span>{opt.label}</span>
                                      </span>
                                      <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 flex-shrink-0">
                                        {isVoting ? "..." : `${pct}% (${opt.votes})`}
                                      </span>
                                    </div>
                                  </button>
                                );
                              })}
                            </div>
                            <p className="text-[11px] text-slate-400">
                              {post.poll.totalVoters}{" "}
                              {post.poll.totalVoters === 1 ? "vote" : "votes"}
                              {post.poll.allowMultiple ? " • Multiple choices allowed" : ""}
                            </p>
                          </div>
                        ) : (
                          renderFormattedContent(post.content)
                        )}
                      </div>
                      {canDelete && (
                        <button
                          type="button"
                          onClick={() => handleDeletePost(post.id)}
                          disabled={deletingPostId === post.id}
                          title="Delete post"
                          className="p-1 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition disabled:opacity-50 flex-shrink-0"
                        >
                          {deletingPostId === post.id ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Trash2 className="w-3.5 h-3.5" />
                          )}
                        </button>
                      )}
                    </div>

                    {/* Reactions | Author & Time | Comments */}
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-slate-300/80 dark:border-slate-700">
                      <div className="flex flex-wrap items-center gap-1.5 relative">
                    {post.reactions.map((rx) => (
                      <button
                        key={rx.emoji}
                        type="button"
                        onClick={() => handleToggleReaction(post.id, rx.emoji)}
                        title={rx.users.join(", ")}
                        className={`inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium border transition ${
                          rx.reactedByMe
                            ? "bg-[#36B4FF]/15 border-[#36B4FF] text-[#293381] dark:text-[#36B4FF]"
                            : "bg-slate-50 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-slate-300"
                        }`}
                      >
                        <span>{rx.emoji}</span>
                        <span className="text-[11px] font-semibold">{rx.count}</span>
                      </button>
                    ))}

                    <div className="relative" data-feed-popover>
                      <button
                        type="button"
                        onClick={() => {
                          setExpandedReactionPickerFor(null);
                          setOpenReactionPickerFor((prev) =>
                            prev === post.id ? null : post.id
                          );
                        }}
                        title="React to post"
                        className="inline-flex items-center justify-center w-7 h-7 rounded-full text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-800/70 border border-slate-300 dark:border-slate-700 hover:border-[#36B4FF] hover:text-[#293381] dark:hover:text-[#36B4FF] transition"
                      >
                        <SmilePlus className="w-3.5 h-3.5" />
                      </button>

                      {openReactionPickerFor === post.id && (
                        <div className="absolute left-0 bottom-9 z-30 flex flex-col gap-1.5">
                          {expandedReactionPickerFor === post.id ? (
                            <div className="w-64 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-2xl shadow-xl p-2 grid grid-cols-6 gap-1">
                              {EXTRA_REACTION_EMOJIS.map((emoji) => (
                                <button
                                  key={emoji}
                                  type="button"
                                  onClick={() => handleToggleReaction(post.id, emoji)}
                                  className="h-8 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-base flex items-center justify-center transition hover:scale-110"
                                >
                                  {emoji}
                                </button>
                              ))}
                            </div>
                          ) : (
                            <div className="flex items-center gap-1 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-full shadow-xl px-2 py-1.5">
                              {REACTION_EMOJIS.map((emoji) => (
                                <button
                                  key={emoji}
                                  type="button"
                                  onClick={() => handleToggleReaction(post.id, emoji)}
                                  className="w-7 h-7 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-base flex items-center justify-center transition hover:scale-110"
                                >
                                  {emoji}
                                </button>
                              ))}
                              <button
                                type="button"
                                onClick={() => setExpandedReactionPickerFor(post.id)}
                                title="More smilies"
                                className="w-7 h-7 rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-[#36B4FF]/20 text-slate-600 dark:text-slate-300 hover:text-[#293381] dark:hover:text-[#36B4FF] flex items-center justify-center transition"
                              >
                                <Plus className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                    </div>

                    {/* Author, Role & Time between React and Comments */}
                    <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                      <span className="font-semibold text-[#293381] dark:text-white">
                        {post.authorName}
                      </span>
                      <span className="text-[9px] font-medium px-1.5 py-0.5 rounded-full bg-slate-200/70 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                        {post.authorRole}
                      </span>
                      <span className="text-slate-400">
                        {formatTimeAgo(post.createdAt)}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        setOpenCommentsFor((prev) => ({
                          ...prev,
                          [post.id]: !commentsExpanded,
                        }))
                      }
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-[#293381] dark:hover:text-[#36B4FF] transition"
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                      <span>
                        {post.comments.length}{" "}
                        {post.comments.length === 1 ? "Comment" : "Comments"}
                      </span>
                    </button>
                  </div>

                {/* Comments Thread + Input */}
                {commentsExpanded && (
                  <div className="pt-2 space-y-2 border-t border-slate-300/80 dark:border-slate-700">
                    {post.comments.map((cmt) => (
                      <div
                        key={cmt.id}
                        className="flex items-start gap-2 bg-slate-50 dark:bg-slate-800/50 rounded-xl px-3 py-2"
                      >
                        <div className="w-6 h-6 rounded-full bg-[#293381]/10 dark:bg-[#36B4FF]/20 text-[#293381] dark:text-[#36B4FF] flex items-center justify-center text-[10px] font-bold flex-shrink-0 mt-0.5">
                          {getInitials(cmt.authorName)}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0 flex-1">
                              {cmt.replyToName && (
                                <div className="inline-flex items-center gap-1 text-[10px] text-slate-500 dark:text-slate-400 bg-slate-200/70 dark:bg-slate-700/60 px-1.5 py-0.5 rounded mb-0.5">
                                  <Reply className="w-2.5 h-2.5" />
                                  <span>Replying to {cmt.replyToName}</span>
                                </div>
                              )}
                              <span className="text-[11px] font-bold text-[#293381] dark:text-white truncate block">
                                {cmt.authorName}
                              </span>
                              <div className="text-xs text-slate-700 dark:text-slate-200 whitespace-pre-wrap mt-0.5">
                                {renderInlineFormatting(cmt.content, `cmt-${cmt.id}`)}
                              </div>
                              {cmt.reactions && cmt.reactions.length > 0 && (
                                <div className="flex flex-wrap items-center gap-1 mt-1.5">
                                  {cmt.reactions.map((rx) => (
                                    <button
                                      key={rx.emoji}
                                      type="button"
                                      onClick={() => handleToggleCommentReaction(cmt.id, rx.emoji)}
                                      title={rx.users.join(", ")}
                                      className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[11px] font-medium border transition ${
                                        rx.reactedByMe
                                          ? "bg-[#36B4FF]/15 border-[#36B4FF] text-[#293381] dark:text-[#36B4FF]"
                                          : "bg-white dark:bg-slate-800 border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300"
                                      }`}
                                    >
                                      <span>{rx.emoji}</span>
                                      <span className="text-[10px] font-semibold">{rx.count}</span>
                                    </button>
                                  ))}
                                </div>
                              )}
                            </div>

                            <div className="flex flex-col items-end gap-1 flex-shrink-0 relative" data-feed-popover>
                              <span className="text-[10px] text-slate-400">
                                {formatTimeAgo(cmt.createdAt)}
                              </span>
                              <div className="flex items-center gap-0.5">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setReplyingTo({
                                      postId: post.id,
                                      commentId: cmt.id,
                                      authorName: cmt.authorName,
                                      snippet: cmt.content.slice(0, 50),
                                    });
                                    setOpenCommentsFor((prev) => ({ ...prev, [post.id]: true }));
                                    requestAnimationFrame(() => {
                                      commentInputRefs.current[post.id]?.focus();
                                    });
                                  }}
                                  title="Reply to comment"
                                  className="inline-flex items-center justify-center w-6 h-6 rounded-full text-slate-400 hover:text-[#293381] dark:hover:text-[#36B4FF] hover:bg-white dark:hover:bg-slate-700 transition"
                                >
                                  <Reply className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setExpandedCommentReactionPickerFor(null);
                                    setOpenCommentReactionPickerFor((prev) =>
                                      prev === cmt.id ? null : cmt.id
                                    );
                                  }}
                                  title="React to comment"
                                  className="inline-flex items-center justify-center w-6 h-6 rounded-full text-slate-400 hover:text-[#293381] dark:hover:text-[#36B4FF] hover:bg-white dark:hover:bg-slate-700 transition"
                                >
                                  <SmilePlus className="w-3.5 h-3.5" />
                                </button>
                              </div>

                              {openCommentReactionPickerFor === cmt.id && (
                                <div className="absolute right-0 bottom-7 z-30">
                                  {expandedCommentReactionPickerFor === cmt.id ? (
                                    <div className="w-60 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-2xl shadow-xl p-2 grid grid-cols-6 gap-1">
                                      {EXTRA_REACTION_EMOJIS.map((emoji) => (
                                        <button
                                          key={emoji}
                                          type="button"
                                          onClick={() => handleToggleCommentReaction(cmt.id, emoji)}
                                          className="h-8 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-base flex items-center justify-center transition hover:scale-110"
                                        >
                                          {emoji}
                                        </button>
                                      ))}
                                    </div>
                                  ) : (
                                    <div className="flex items-center gap-1 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-full shadow-xl px-2 py-1">
                                      {REACTION_EMOJIS.map((emoji) => (
                                        <button
                                          key={emoji}
                                          type="button"
                                          onClick={() => handleToggleCommentReaction(cmt.id, emoji)}
                                          className="w-6 h-6 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-sm flex items-center justify-center transition hover:scale-110"
                                        >
                                          {emoji}
                                        </button>
                                      ))}
                                      <button
                                        type="button"
                                        onClick={() => setExpandedCommentReactionPickerFor(cmt.id)}
                                        title="More smilies"
                                        className="w-6 h-6 rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-[#36B4FF]/20 text-slate-600 dark:text-slate-300 flex items-center justify-center transition"
                                      >
                                        <Plus className="w-3 h-3" />
                                      </button>
                                    </div>
                                  )}
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}

                    {replyingTo?.postId === post.id && (
                      <div className="flex items-center justify-between gap-2 px-2.5 py-1 rounded-lg bg-[#36B4FF]/10 border border-[#36B4FF]/30 text-[11px] text-[#293381] dark:text-[#36B4FF]">
                        <span className="truncate">
                          Replying to <strong>{replyingTo.authorName}</strong>: &ldquo;{replyingTo.snippet}&rdquo;
                        </span>
                        <button
                          type="button"
                          onClick={() => setReplyingTo(null)}
                          className="p-0.5 rounded hover:bg-white/60 dark:hover:bg-slate-800 flex-shrink-0"
                          title="Cancel reply"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    )}

                    <form
                      onSubmit={(e) => handleAddComment(post.id, e)}
                      className="flex items-center gap-2 relative"
                    >
                      <div className="relative flex-1 flex items-center" data-feed-popover>
                        <input
                          ref={(el) => {
                            commentInputRefs.current[post.id] = el;
                          }}
                          type="text"
                          value={commentDrafts[post.id] || ""}
                          onChange={(e) => {
                            const val = e.target.value;
                            const cursor = e.target.selectionStart ?? val.length;
                            setCommentDrafts((prev) => ({
                              ...prev,
                              [post.id]: val,
                            }));
                            const m = detectMentionQuery(val, cursor);
                            setCommentMention(m ? { postId: post.id, ...m } : null);
                          }}
                          placeholder="Write a comment... (type @ to tag)"
                          className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 pl-3 pr-9 py-1.5 text-xs text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#36B4FF]/50 focus:border-[#36B4FF]"
                        />

                        {commentMention?.postId === post.id && members.length > 0 && (
                          <div className="absolute left-0 bottom-9 z-30 w-64 max-h-44 overflow-y-auto bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl shadow-xl py-1">
                            {members
                              .filter((m) =>
                                m.name.toLowerCase().includes(commentMention.query.toLowerCase()) ||
                                m.employeeCode.toLowerCase().includes(commentMention.query.toLowerCase())
                              )
                              .slice(0, 6)
                              .map((m) => (
                                <button
                                  key={m.id}
                                  type="button"
                                  onClick={() => insertCommentMention(post.id, m.name)}
                                  className="w-full text-left px-3 py-1.5 text-xs hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-between gap-2"
                                >
                                  <span className="font-semibold text-[#293381] dark:text-white truncate">
                                    {m.name}
                                  </span>
                                  <span className="text-[10px] text-slate-400 flex-shrink-0">
                                    {m.employeeCode}
                                  </span>
                                </button>
                              ))}
                          </div>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            setOpenCommentSmiliesFor((prev) =>
                              prev === post.id ? null : post.id
                            )
                          }
                          title="Add smiley to comment"
                          className="absolute right-2 text-slate-400 hover:text-amber-500 transition"
                        >
                          <Smile className="w-4 h-4" />
                        </button>

                        {openCommentSmiliesFor === post.id && (
                          <div className="absolute right-0 bottom-9 z-30 w-56 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-xl p-2 grid grid-cols-5 gap-1">
                            {COMPOSER_SMILIES.slice(0, 15).map((emoji) => (
                              <button
                                key={emoji}
                                type="button"
                                onClick={() =>
                                  setCommentDrafts((prev) => ({
                                    ...prev,
                                    [post.id]: (prev[post.id] || "") + emoji,
                                  }))
                                }
                                className="h-8 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-base flex items-center justify-center transition"
                              >
                                {emoji}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>

                      <button
                        type="submit"
                        disabled={
                          !(commentDrafts[post.id] || "").trim() ||
                          !!commentSubmitting[post.id]
                        }
                        className="p-2 rounded-xl bg-[#293381] hover:bg-[#1F2664] text-white transition disabled:opacity-50"
                        title="Send comment"
                      >
                        {commentSubmitting[post.id] ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Send className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </form>
                  </div>
                )}
              </article>
              </div>
              );
              })}
            </div>
          )}
        </div>

        {/* Write Post Composer (Docked at bottom of chat window) */}
        <form
          onSubmit={handleCreatePost}
          className="mt-auto flex-shrink-0 border-t border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 pt-0 pb-2 space-y-1.5 relative"
        >
        {/* Drag-to-resize handle on top border */}
        <div
          onMouseDown={(e) => {
            e.preventDefault();
            const startY = e.clientY;
            const startHeight = composerHeight;
            const onMove = (moveEvent: MouseEvent) => {
              const delta = startY - moveEvent.clientY;
              setComposerHeight(Math.max(38, Math.min(260, startHeight + delta)));
            };
            const onUp = () => {
              window.removeEventListener("mousemove", onMove);
              window.removeEventListener("mouseup", onUp);
            };
            window.addEventListener("mousemove", onMove);
            window.addEventListener("mouseup", onUp);
          }}
          title="Drag to resize message box"
          className="h-2 -mx-3 cursor-ns-resize group flex items-center justify-center select-none"
        >
          <span className="w-10 h-1 rounded-full bg-slate-300/60 dark:bg-slate-700/80 opacity-0 group-hover:opacity-100 group-hover:bg-[#36B4FF] transition-all" />
        </div>
        <div className="flex items-start gap-2.5 relative" data-feed-popover>
          <div className="w-8 h-8 rounded-full bg-[#293381] text-white flex items-center justify-center text-[11px] font-bold flex-shrink-0">
            {getInitials(currentUserName || "You")}
          </div>
          <textarea
            ref={postTextareaRef}
            value={newPost}
            onChange={(e) => {
              const val = e.target.value;
              const cursor = e.target.selectionStart ?? val.length;
              setNewPost(val);
              setPostMention(detectMentionQuery(val, cursor));
            }}
            onKeyDown={handlePostKeyDown}
            style={{ height: `${composerHeight}px` }}
            placeholder="Share an update, appreciation, or thought... (type @ to tag)"
            className="w-full resize-none rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 px-3 py-1.5 text-xs sm:text-sm text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#36B4FF]/50 focus:border-[#36B4FF]"
          />

          {postMention && members.length > 0 && (
            <div className="absolute left-10 bottom-11 z-30 w-64 max-h-48 overflow-y-auto bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl shadow-xl py-1">
              {members
                .filter(
                  (m) =>
                    m.name.toLowerCase().includes(postMention.query.toLowerCase()) ||
                    m.employeeCode.toLowerCase().includes(postMention.query.toLowerCase())
                )
                .slice(0, 6)
                .map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => insertPostMention(m.name)}
                    className="w-full text-left px-3 py-1.5 text-xs hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-between gap-2"
                  >
                    <span className="font-semibold text-[#293381] dark:text-white truncate">
                      {m.name}
                    </span>
                    <span className="text-[10px] text-slate-400 flex-shrink-0">
                      {m.employeeCode}
                    </span>
                  </button>
                ))}
            </div>
          )}
        </div>

        <div className="flex items-center justify-between relative">
          <div className="flex items-center gap-1 relative" data-feed-popover>
            <button
              type="button"
              onClick={() => setShowPostSmilies((v) => !v)}
              className="p-1.5 rounded-lg text-amber-500 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
              title="Add smiley"
            >
              <Smile className="w-4 h-4" />
            </button>

            <span className="h-4 w-px bg-slate-200 dark:bg-slate-700 mx-0.5" />

            <button
              type="button"
              onClick={() => applyWrapFormat("**", "bold text")}
              className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:text-[#293381] dark:hover:text-[#36B4FF] hover:bg-slate-100 dark:hover:bg-slate-800 transition"
              title="Bold (Ctrl+B)"
            >
              <Bold className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => applyWrapFormat("*", "italic text")}
              className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:text-[#293381] dark:hover:text-[#36B4FF] hover:bg-slate-100 dark:hover:bg-slate-800 transition"
              title="Italic (Ctrl+I)"
            >
              <Italic className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => applyWrapFormat("__", "underlined text")}
              className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:text-[#293381] dark:hover:text-[#36B4FF] hover:bg-slate-100 dark:hover:bg-slate-800 transition"
              title="Underline (Ctrl+U)"
            >
              <Underline className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => applyWrapFormat("~~", "strikethrough")}
              className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:text-[#293381] dark:hover:text-[#36B4FF] hover:bg-slate-100 dark:hover:bg-slate-800 transition"
              title="Strikethrough"
            >
              <Strikethrough className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => applyWrapFormat("`", "code")}
              className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:text-[#293381] dark:hover:text-[#36B4FF] hover:bg-slate-100 dark:hover:bg-slate-800 transition"
              title="Inline Code"
            >
              <Code className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => applyListFormat(false)}
              className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:text-[#293381] dark:hover:text-[#36B4FF] hover:bg-slate-100 dark:hover:bg-slate-800 transition"
              title="Bullet list"
            >
              <List className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => applyListFormat(true)}
              className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:text-[#293381] dark:hover:text-[#36B4FF] hover:bg-slate-100 dark:hover:bg-slate-800 transition"
              title="Numbered list"
            >
              <ListOrdered className="w-4 h-4" />
            </button>

            <span className="h-4 w-px bg-slate-200 dark:bg-slate-700 mx-0.5" />

            <button
              type="button"
              onClick={() => setShowPollModal(true)}
              className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:text-[#293381] dark:hover:text-[#36B4FF] hover:bg-slate-100 dark:hover:bg-slate-800 transition"
              title="Start a Poll"
            >
              <BarChart3 className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => {
                const el = postTextareaRef.current;
                const pos = el?.selectionStart ?? newPost.length;
                const updated = newPost.slice(0, pos) + "@" + newPost.slice(pos);
                setNewPost(updated);
                setPostMention({ start: pos, query: "" });
                requestAnimationFrame(() => {
                  if (el) {
                    el.focus();
                    el.setSelectionRange(pos + 1, pos + 1);
                  }
                });
              }}
              className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:text-[#293381] dark:hover:text-[#36B4FF] hover:bg-slate-100 dark:hover:bg-slate-800 transition"
              title="Tag someone (@)"
            >
              <AtSign className="w-4 h-4" />
            </button>

            {showPostSmilies && (
              <div className="absolute left-0 bottom-10 z-30 w-72 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-2xl shadow-xl overflow-hidden flex flex-col">
                {smileyTab === "emoji" ? (
                  <>
                    <div className="p-2 border-b border-slate-100 dark:border-slate-800">
                      <input
                        type="text"
                        value={emojiSearch}
                        onChange={(e) => setEmojiSearch(e.target.value)}
                        placeholder="Search emoji..."
                        className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 px-2.5 py-1 text-xs text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-[#36B4FF]"
                      />
                    </div>
                    <div className="max-h-56 overflow-y-auto p-2 space-y-2.5">
                      {EMOJI_CATEGORIES.map((cat) => {
                        const q = emojiSearch.trim().toLowerCase();
                        const filtered = cat.items.filter(
                          (item) =>
                            !q ||
                            item.keywords.includes(q) ||
                            item.emoji.includes(q)
                        );
                        if (filtered.length === 0) return null;
                        return (
                          <div key={cat.title}>
                            <p className="text-[10px] font-semibold text-slate-400 px-1 mb-1">
                              {cat.title}
                            </p>
                            <div className="grid grid-cols-8 gap-0.5">
                              {filtered.map((item) => (
                                <button
                                  key={item.emoji}
                                  type="button"
                                  onClick={() => setNewPost((prev) => prev + item.emoji)}
                                  className="h-8 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-base flex items-center justify-center transition hover:scale-110"
                                >
                                  {item.emoji}
                                </button>
                              ))}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </>
                ) : (
                  <div className="max-h-64 overflow-y-auto p-2.5 grid grid-cols-2 gap-2">
                    {WORK_STICKERS.map((st) => (
                      <button
                        key={st.id}
                        type="button"
                        onClick={async () => {
                          setShowPostSmilies(false);
                          if (!newPost.trim() && !posting) {
                            setPosting(true);
                            try {
                              const res = await fetch("/payroll/api/dash/feed", {
                                method: "POST",
                                headers: { "Content-Type": "application/json" },
                                body: JSON.stringify({ content: `[sticker:${st.id}]` }),
                              });
                              if (res.ok) await fetchFeed();
                            } finally {
                              setPosting(false);
                            }
                          } else {
                            setNewPost((prev) => `${prev}${prev ? " " : ""}[sticker:${st.id}] `);
                          }
                        }}
                        className={`flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl bg-gradient-to-r ${st.style} text-xs font-bold shadow-sm hover:opacity-90 transition`}
                      >
                        <span className="text-base">{st.emoji}</span>
                        <span>{st.label}</span>
                      </button>
                    ))}
                  </div>
                )}

                <div className="flex items-center justify-center gap-2 p-2 border-t border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900">
                  <button
                    type="button"
                    onClick={() => setSmileyTab("emoji")}
                    className={`px-3 py-1 rounded-full text-xs font-semibold transition ${
                      smileyTab === "emoji"
                        ? "bg-[#293381] text-white"
                        : "text-slate-500 hover:bg-slate-200/70 dark:hover:bg-slate-800"
                    }`}
                  >
                    Emoji
                  </button>
                  <button
                    type="button"
                    onClick={() => setSmileyTab("stickers")}
                    className={`px-3 py-1 rounded-full text-xs font-semibold transition ${
                      smileyTab === "stickers"
                        ? "bg-[#293381] text-white"
                        : "text-slate-500 hover:bg-slate-200/70 dark:hover:bg-slate-800"
                    }`}
                  >
                    Stickers
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2.5">
            <span className="hidden sm:inline text-[11px] text-slate-400">
              Ctrl/Cmd + Enter to send
            </span>
            <button
              type="submit"
              disabled={!newPost.trim() || posting}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-[#293381] hover:bg-[#1F2664] text-white text-xs font-semibold shadow-sm transition disabled:opacity-50"
            >
              {posting ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Send className="w-3.5 h-3.5" />
              )}
              <span>{posting ? "Posting..." : "Post"}</span>
            </button>
          </div>
          </div>
        </form>
      </div>

      {/* Start a Poll Modal */}
      {showPollModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-sm p-4"
          onClick={() => setShowPollModal(false)}
        >
          <div
            className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-2xl shadow-2xl p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <BarChart3 className="w-5 h-5 text-[#36B4FF]" />
                <h3 className="text-base font-bold text-[#293381] dark:text-white">
                  Start a Poll
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowPollModal(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreatePoll} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Poll Question *
                </label>
                <input
                  type="text"
                  value={pollQuestion}
                  onChange={(e) => setPollQuestion(e.target.value)}
                  placeholder="Ask your team a question..."
                  required
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 px-3 py-2 text-sm text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#36B4FF]/50 focus:border-[#36B4FF]"
                />
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Options * (2–6)
                </label>
                {pollOptions.map((opt, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <input
                      type="text"
                      value={opt}
                      onChange={(e) => {
                        const next = [...pollOptions];
                        next[idx] = e.target.value;
                        setPollOptions(next);
                      }}
                      placeholder={`Option ${idx + 1}`}
                      required={idx < 2}
                      className="flex-1 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 px-3 py-1.5 text-sm text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#36B4FF]/50 focus:border-[#36B4FF]"
                    />
                    {pollOptions.length > 2 && (
                      <button
                        type="button"
                        onClick={() =>
                          setPollOptions((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition"
                        title="Remove option"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                ))}

                {pollOptions.length < 6 && (
                  <button
                    type="button"
                    onClick={() => setPollOptions((prev) => [...prev, ""])}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#293381] dark:text-[#36B4FF] hover:underline pt-0.5"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Option</span>
                  </button>
                )}
              </div>

              <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={pollAllowMultiple}
                  onChange={(e) => setPollAllowMultiple(e.target.checked)}
                  className="rounded border-slate-300 text-[#293381] focus:ring-[#36B4FF]"
                />
                <span>Allow multiple answers</span>
              </label>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowPollModal(false)}
                  className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={
                    !pollQuestion.trim() ||
                    pollOptions.filter((o) => o.trim()).length < 2 ||
                    pollSubmitting
                  }
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#293381] hover:bg-[#1F2664] text-white text-xs font-semibold shadow-sm transition disabled:opacity-50"
                >
                  {pollSubmitting ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <BarChart3 className="w-3.5 h-3.5" />
                  )}
                  <span>{pollSubmitting ? "Creating..." : "Create Poll"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
