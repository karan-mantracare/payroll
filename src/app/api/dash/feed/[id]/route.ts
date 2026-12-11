import { NextRequest, NextResponse } from "next/server";
import { getSessionContext } from "@/lib/auth/session";
import { rawClient } from "@/lib/db/client";
import { ensureFeedTables, resolveFeedOrgId } from "@/lib/feed/service";

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSessionContext();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    await ensureFeedTables();
    const { id } = await context.params;
    const orgId = resolveFeedOrgId(session);
    const currentUserId = session.userId || session.employeeId;

    const existing = await rawClient.execute({
      sql: `SELECT author_id AS authorId FROM feed_posts WHERE id = ? AND organization_id = ? LIMIT 1`,
      args: [id, orgId],
    });

    if (existing.rows.length === 0) {
      return NextResponse.json({ error: "Post not found" }, { status: 404 });
    }

    const authorId = String(existing.rows[0].authorId);
    const isAdmin =
      session.isSuperAdmin ||
      session.roles.includes("ADMIN") ||
      session.roles.includes("SUPER_ADMIN") ||
      session.roles.includes("HR_MANAGER");

    if (authorId !== currentUserId && !isAdmin) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    await rawClient.execute({
      sql: `DELETE FROM feed_comment_reactions WHERE comment_id IN (SELECT id FROM feed_comments WHERE post_id = ?)`,
      args: [id],
    });
    await rawClient.execute({ sql: `DELETE FROM feed_comments WHERE post_id = ?`, args: [id] });
    await rawClient.execute({ sql: `DELETE FROM feed_reactions WHERE post_id = ?`, args: [id] });
    await rawClient.execute({ sql: `DELETE FROM feed_poll_votes WHERE post_id = ?`, args: [id] });
    await rawClient.execute({ sql: `DELETE FROM feed_posts WHERE id = ?`, args: [id] });

    return NextResponse.json({ success: true });
  } catch (err: any) {
    console.error("[Feed DELETE] Error:", err);
    return NextResponse.json({ error: "Failed to delete post" }, { status: 500 });
  }
}
