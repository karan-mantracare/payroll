import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { getSessionContext } from "@/lib/auth/session";
import { rawClient } from "@/lib/db/client";
import { ensureFeedTables, resolveFeedOrgId } from "@/lib/feed/service";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSessionContext();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    await ensureFeedTables();
    const { id: postId } = await context.params;
    const orgId = resolveFeedOrgId(session);

    const postCheck = await rawClient.execute({
      sql: `SELECT id FROM feed_posts WHERE id = ? AND organization_id = ? LIMIT 1`,
      args: [postId, orgId],
    });
    if (postCheck.rows.length === 0) {
      return NextResponse.json({ error: "Post not found" }, { status: 404 });
    }

    const body = await req.json();
    const content = String(body.content || "").trim();
    const parentCommentId = body.parentCommentId ? String(body.parentCommentId) : null;
    const replyToName = body.replyToName ? String(body.replyToName) : null;
    if (!content) {
      return NextResponse.json({ error: "Comment cannot be empty" }, { status: 400 });
    }
    if (content.length > 1000) {
      return NextResponse.json({ error: "Comment is too long (max 1000 characters)" }, { status: 400 });
    }

    const commentId = `cmt_${randomUUID()}`;
    const now = Date.now();

    await rawClient.execute({
      sql: `INSERT INTO feed_comments (id, post_id, parent_comment_id, reply_to_name, author_id, author_name, content, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      args: [
        commentId,
        postId,
        parentCommentId,
        replyToName,
        session.userId || session.employeeId || "",
        session.name || session.email || "Employee",
        content,
        now,
      ],
    });

    return NextResponse.json({ success: true, id: commentId });
  } catch (err: any) {
    console.error("[Feed Comment POST] Error:", err);
    return NextResponse.json({ error: "Failed to add comment" }, { status: 500 });
  }
}
