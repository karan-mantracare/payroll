import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { getSessionContext } from "@/lib/auth/session";
import { rawClient } from "@/lib/db/client";
import { ensureFeedTables, resolveFeedOrgId } from "@/lib/feed/service";

export async function GET() {
  try {
    const session = await getSessionContext();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    await ensureFeedTables();
    const orgId = resolveFeedOrgId(session);
    const currentUserId = session.userId || session.employeeId;

    const [postsRes, membersRes] = await Promise.all([
      rawClient.execute({
        sql: `SELECT id, organization_id AS organizationId, author_id AS authorId,
                     author_name AS authorName, author_role AS authorRole,
                     content, poll_json AS pollJson, created_at AS createdAt
              FROM feed_posts
              WHERE organization_id = ?
              ORDER BY created_at DESC
              LIMIT 50`,
        args: [orgId],
      }),
      rawClient.execute({
        sql: `SELECT e.id, e.employee_code AS employeeCode, e.job_title AS jobTitle, u.name AS name
              FROM employees e
              JOIN users u ON e.user_id = u.id
              WHERE e.organization_id = ? AND e.status != 'TERMINATED'
              ORDER BY u.name ASC
              LIMIT 200`,
        args: [orgId],
      }),
    ]);

    const members = (membersRes.rows as any[]).map((m) => ({
      id: String(m.id),
      name: String(m.name || "Employee"),
      employeeCode: String(m.employeeCode || ""),
      jobTitle: String(m.jobTitle || ""),
    }));

    const posts = postsRes.rows as any[];
    if (posts.length === 0) {
      return NextResponse.json({ posts: [], members });
    }

    const postIds = posts.map((p) => p.id);
    const placeholders = postIds.map(() => "?").join(", ");

    const [commentsRes, reactionsRes, votesRes] = await Promise.all([
      rawClient.execute({
        sql: `SELECT id, post_id AS postId, parent_comment_id AS parentCommentId,
                     reply_to_name AS replyToName, author_id AS authorId,
                     author_name AS authorName, content, created_at AS createdAt
              FROM feed_comments
              WHERE post_id IN (${placeholders})
              ORDER BY created_at ASC`,
        args: postIds,
      }),
      rawClient.execute({
        sql: `SELECT id, post_id AS postId, user_id AS userId,
                     user_name AS userName, emoji, created_at AS createdAt
              FROM feed_reactions
              WHERE post_id IN (${placeholders})
              ORDER BY created_at ASC`,
        args: postIds,
      }),
      rawClient.execute({
        sql: `SELECT post_id AS postId, option_id AS optionId, user_id AS userId
              FROM feed_poll_votes
              WHERE post_id IN (${placeholders})`,
        args: postIds,
      }),
    ]);

    const commentIds = (commentsRes.rows as any[]).map((c) => c.id);
    const commentReactionsByComment = new Map<
      string,
      Map<string, { emoji: string; count: number; reactedByMe: boolean; users: string[] }>
    >();

    if (commentIds.length > 0) {
      const cPlaceholders = commentIds.map(() => "?").join(", ");
      const cRxnRes = await rawClient.execute({
        sql: `SELECT comment_id AS commentId, user_id AS userId, user_name AS userName, emoji
              FROM feed_comment_reactions
              WHERE comment_id IN (${cPlaceholders})
              ORDER BY created_at ASC`,
        args: commentIds,
      });

      for (const r of cRxnRes.rows as any[]) {
        let emojiMap = commentReactionsByComment.get(r.commentId);
        if (!emojiMap) {
          emojiMap = new Map();
          commentReactionsByComment.set(r.commentId, emojiMap);
        }
        const existing = emojiMap.get(r.emoji) || {
          emoji: r.emoji,
          count: 0,
          reactedByMe: false,
          users: [] as string[],
        };
        existing.count += 1;
        if (r.userId === currentUserId) {
          existing.reactedByMe = true;
        }
        if (r.userName) {
          existing.users.push(r.userName);
        }
        emojiMap.set(r.emoji, existing);
      }
    }

    const commentsByPost = new Map<string, any[]>();
    for (const c of commentsRes.rows as any[]) {
      const list = commentsByPost.get(c.postId) || [];
      list.push({
        ...c,
        reactions: Array.from(commentReactionsByComment.get(c.id)?.values() || []),
      });
      commentsByPost.set(c.postId, list);
    }

    const reactionsByPost = new Map<
      string,
      Map<string, { emoji: string; count: number; reactedByMe: boolean; users: string[] }>
    >();

    for (const r of reactionsRes.rows as any[]) {
      let emojiMap = reactionsByPost.get(r.postId);
      if (!emojiMap) {
        emojiMap = new Map();
        reactionsByPost.set(r.postId, emojiMap);
      }
      const existing = emojiMap.get(r.emoji) || {
        emoji: r.emoji,
        count: 0,
        reactedByMe: false,
        users: [] as string[],
      };
      existing.count += 1;
      if (r.userId === currentUserId) {
        existing.reactedByMe = true;
      }
      if (r.userName) {
        existing.users.push(r.userName);
      }
      emojiMap.set(r.emoji, existing);
    }

    const votesByPost = new Map<string, Array<{ optionId: string; userId: string }>>();
    for (const v of votesRes.rows as any[]) {
      const list = votesByPost.get(v.postId) || [];
      list.push({ optionId: String(v.optionId), userId: String(v.userId) });
      votesByPost.set(v.postId, list);
    }

    const enriched = posts.map((p) => {
      let poll: any = null;
      if (p.pollJson) {
        try {
          const parsed = JSON.parse(String(p.pollJson));
          const postVotes = votesByPost.get(p.id) || [];
          const uniqueVoters = new Set(postVotes.map((v) => v.userId));
          const options = (parsed.options || []).map((opt: any) => {
            const optVotes = postVotes.filter((v) => v.optionId === opt.id);
            return {
              id: String(opt.id),
              label: String(opt.label),
              votes: optVotes.length,
              votedByMe: optVotes.some((v) => v.userId === currentUserId),
            };
          });
          poll = {
            question: String(parsed.question || ""),
            allowMultiple: Boolean(parsed.allowMultiple),
            options,
            totalVotes: postVotes.length,
            totalVoters: uniqueVoters.size,
          };
        } catch {
          poll = null;
        }
      }

      return {
        id: p.id,
        organizationId: p.organizationId,
        authorId: p.authorId,
        authorName: p.authorName,
        authorRole: p.authorRole,
        content: p.content,
        createdAt: p.createdAt,
        poll,
        comments: commentsByPost.get(p.id) || [],
        reactions: Array.from(reactionsByPost.get(p.id)?.values() || []),
      };
    });

    return NextResponse.json({ posts: enriched, members });
  } catch (err: any) {
    console.error("[Feed GET] Error:", err);
    return NextResponse.json({ error: "Failed to load feed" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await getSessionContext();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    await ensureFeedTables();
    const body = await req.json();
    let content = String(body.content || "").trim();
    let pollJson: string | null = null;

    if (body.poll && typeof body.poll === "object") {
      const question = String(body.poll.question || "").trim();
      const rawOptions = Array.isArray(body.poll.options)
        ? body.poll.options.map((o: any) => String(o || "").trim()).filter(Boolean)
        : [];
      if (!question) {
        return NextResponse.json({ error: "Poll question is required" }, { status: 400 });
      }
      if (rawOptions.length < 2) {
        return NextResponse.json({ error: "At least 2 poll options are required" }, { status: 400 });
      }
      const uniqueOptions = rawOptions.slice(0, 6).map((label: string, idx: number) => ({
        id: `opt_${idx + 1}`,
        label,
      }));
      pollJson = JSON.stringify({
        question,
        allowMultiple: Boolean(body.poll.allowMultiple),
        options: uniqueOptions,
      });
      if (!content) {
        content = question;
      }
    }

    if (!content) {
      return NextResponse.json({ error: "Post content cannot be empty" }, { status: 400 });
    }
    if (content.length > 2000) {
      return NextResponse.json({ error: "Post is too long (max 2000 characters)" }, { status: 400 });
    }

    const orgId = resolveFeedOrgId(session);
    const id = `post_${randomUUID()}`;
    const now = Date.now();
    const primaryRole =
      session.roles && session.roles.length > 0
        ? session.roles[0].replace(/_/g, " ")
        : "Employee";

    await rawClient.execute({
      sql: `INSERT INTO feed_posts (
              id, organization_id, author_id, author_name, author_role, content, poll_json, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      args: [
        id,
        orgId,
        session.userId || session.employeeId || "",
        session.name || session.email || "Employee",
        primaryRole,
        content,
        pollJson,
        now,
      ],
    });

    return NextResponse.json({ success: true, id });
  } catch (err: any) {
    console.error("[Feed POST] Error:", err);
    return NextResponse.json({ error: "Failed to create post" }, { status: 500 });
  }
}
