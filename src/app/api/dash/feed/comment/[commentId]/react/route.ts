import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { getSessionContext } from "@/lib/auth/session";
import { rawClient } from "@/lib/db/client";
import { ensureFeedTables, resolveFeedOrgId } from "@/lib/feed/service";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ commentId: string }> }
) {
  try {
    const session = await getSessionContext();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    await ensureFeedTables();
    const { commentId } = await context.params;
    const orgId = resolveFeedOrgId(session);

    const commentCheck = await rawClient.execute({
      sql: `SELECT c.id
            FROM feed_comments c
            JOIN feed_posts p ON c.post_id = p.id
            WHERE c.id = ? AND p.organization_id = ?
            LIMIT 1`,
      args: [commentId, orgId],
    });

    if (commentCheck.rows.length === 0) {
      return NextResponse.json({ error: "Comment not found" }, { status: 404 });
    }

    const body = await req.json();
    const emoji = String(body.emoji || "").trim();
    if (!emoji || emoji.length > 16) {
      return NextResponse.json({ error: "Invalid reaction emoji" }, { status: 400 });
    }

    const userId = session.userId || session.employeeId || "";
    const userName = session.name || session.email || "Employee";

    const existing = await rawClient.execute({
      sql: `SELECT id FROM feed_comment_reactions WHERE comment_id = ? AND user_id = ? AND emoji = ? LIMIT 1`,
      args: [commentId, userId, emoji],
    });

    if (existing.rows.length > 0) {
      await rawClient.execute({
        sql: `DELETE FROM feed_comment_reactions WHERE id = ?`,
        args: [String(existing.rows[0].id)],
      });
      return NextResponse.json({ success: true, toggled: "removed" });
    }

    await rawClient.execute({
      sql: `INSERT INTO feed_comment_reactions (id, comment_id, user_id, user_name, emoji, created_at)
            VALUES (?, ?, ?, ?, ?, ?)`,
      args: [`crxn_${randomUUID()}`, commentId, userId, userName, emoji, Date.now()],
    });

    return NextResponse.json({ success: true, toggled: "added" });
  } catch (err: any) {
    console.error("[Feed Comment React POST] Error:", err);
    return NextResponse.json({ error: "Failed to toggle comment reaction" }, { status: 500 });
  }
}
