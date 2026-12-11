import { NextRequest, NextResponse } from "next/server";
import { getSessionContext } from "@/lib/auth/session";
import { rawClient } from "@/lib/db/client";
import { ensureApprovalLogsTable, recordApprovalLog } from "@/lib/approvals/logs";

export async function GET(req: NextRequest) {
  try {
    const session = await getSessionContext();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    await ensureApprovalLogsTable();
    const { searchParams } = new URL(req.url);
    const entityType = String(searchParams.get("entityType") || "EXPENSE");
    const entityId = String(searchParams.get("entityId") || "");

    if (!entityId) {
      return NextResponse.json({ error: "entityId is required" }, { status: 400 });
    }

    const res = await rawClient.execute({
      sql: `SELECT id, entity_type AS entityType, entity_id AS entityId, action,
                   performed_by AS performedBy, details, created_at AS createdAt
            FROM approval_logs
            WHERE entity_type = ? AND entity_id = ?
            ORDER BY created_at ASC`,
      args: [entityType, entityId],
    });

    return NextResponse.json({ logs: res.rows });
  } catch (err: any) {
    console.error("[Approval Logs GET] Error:", err);
    return NextResponse.json({ error: "Failed to load logs" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await getSessionContext();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const entityType =
      body.entityType === "PROFILE_CHANGE"
        ? "PROFILE_CHANGE"
        : body.entityType === "REQUEST"
        ? "REQUEST"
        : "EXPENSE";
    const entityId = String(body.entityId || "").trim();
    const comment = String(body.comment || "").trim();

    if (!entityId || !comment) {
      return NextResponse.json({ error: "entityId and comment are required" }, { status: 400 });
    }

    const log = await recordApprovalLog({
      entityType,
      entityId,
      action: "COMMENT",
      performedBy: session.name || session.email || "User",
      details: comment,
    });

    return NextResponse.json({ success: true, log });
  } catch (err: any) {
    console.error("[Approval Logs POST] Error:", err);
    return NextResponse.json({ error: "Failed to post comment" }, { status: 500 });
  }
}
