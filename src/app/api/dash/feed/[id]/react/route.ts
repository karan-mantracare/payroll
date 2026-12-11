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
    const emoji = String(body.emoji || "").trim();
    if (!emoji || emoji.length > 16) {
      return NextResponse.json({ error: "Invalid reaction emoji" }, { status: 400 });
    }

    const userId = session.userId || session.employeeId || "";
    const userName = session.name || session.email || "Employee";

    const existing = await rawClient.execute({
      sql: `SELECT id FROM feed_reactions WHERE post_id = ? AND user_id = ? AND emoji = ? LIMIT 1`,
      args: [postId, userId, emoji],
    });

    if (existing.rows.length > 0) {
      await rawClient.execute({
        sql: `DELETE FROM feed_reactions WHERE id = ?`,
        args: [String(existing.rows[0].id)],
      });
      return NextResponse.json({ success: true, toggled: "removed" });
    }

    await rawClient.execute({
      sql: `INSERT INTO feed_reactions (id, post_id, user_id, user_name, emoji, created_at)
            VALUES (?, ?, ?, ?, ?, ?)`,
      args: [`rxn_${randomUUID()}`, postId, userId, userName, emoji, Date.now()],
    });

    return NextResponse.json({ success: true, toggled: "added" });
  } catch (err: any) {
    console.error("[Feed React POST] Error:", err);
    return NextResponse.json({ error: "Failed to toggle reaction" }, { status: 500 });
  }
}
