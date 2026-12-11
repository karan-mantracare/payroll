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

    const postRes = await rawClient.execute({
      sql: `SELECT poll_json AS pollJson FROM feed_posts WHERE id = ? AND organization_id = ? LIMIT 1`,
      args: [postId, orgId],
    });
    if (postRes.rows.length === 0 || !postRes.rows[0].pollJson) {
      return NextResponse.json({ error: "Poll not found" }, { status: 404 });
    }

    const parsed = JSON.parse(String(postRes.rows[0].pollJson));
    const allowMultiple = Boolean(parsed.allowMultiple);
    const validOptionIds = new Set(
      (parsed.options || []).map((o: any) => String(o.id))
    );

    const body = await req.json();
    const optionId = String(body.optionId || "").trim();
    if (!validOptionIds.has(optionId)) {
      return NextResponse.json({ error: "Invalid poll option" }, { status: 400 });
    }

    const userId = session.userId || session.employeeId || "";
    const userName = session.name || session.email || "Employee";

    const existing = await rawClient.execute({
      sql: `SELECT id FROM feed_poll_votes WHERE post_id = ? AND user_id = ? AND option_id = ? LIMIT 1`,
      args: [postId, userId, optionId],
    });

    if (existing.rows.length > 0) {
      await rawClient.execute({
        sql: `DELETE FROM feed_poll_votes WHERE id = ?`,
        args: [String(existing.rows[0].id)],
      });
      return NextResponse.json({ success: true, toggled: "removed" });
    }

    if (!allowMultiple) {
      await rawClient.execute({
        sql: `DELETE FROM feed_poll_votes WHERE post_id = ? AND user_id = ?`,
        args: [postId, userId],
      });
    }

    await rawClient.execute({
      sql: `INSERT INTO feed_poll_votes (id, post_id, option_id, user_id, user_name, created_at)
            VALUES (?, ?, ?, ?, ?, ?)`,
      args: [`vote_${randomUUID()}`, postId, optionId, userId, userName, Date.now()],
    });

    return NextResponse.json({ success: true, toggled: "added" });
  } catch (err: any) {
    console.error("[Feed Vote POST] Error:", err);
    return NextResponse.json({ error: "Failed to record vote" }, { status: 500 });
  }
}
