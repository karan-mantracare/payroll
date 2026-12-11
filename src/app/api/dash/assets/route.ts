import { NextRequest, NextResponse } from "next/server";
import { getSessionContext } from "@/lib/auth/session";
import { rawClient } from "@/lib/db/client";
import { ensureItTables, recordItAssetLog, resolveItOrgId } from "@/lib/it/service";

export async function GET() {
  try {
    const session = await getSessionContext();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    await ensureItTables();

    const empId = session.employeeId || session.userId;
    const empName = session.name || "";

    const [currentRes, logsRes, reqsRes] = await Promise.all([
      rawClient.execute({
        sql: `SELECT id, asset_type AS assetType, asset_tag AS assetTag,
                     model_no AS modelNo, tags_json AS tagsJson, brand,
                     assigned_at AS assignedAt
              FROM it_assets
              WHERE status = 'ASSIGNED'
                AND (assigned_employee_id = ? OR (? != '' AND assigned_employee_name = ?))
              ORDER BY assigned_at DESC`,
        args: [empId, empName, empName],
      }),
      rawClient.execute({
        sql: `SELECT id, asset_type AS assetType, asset_tag AS assetTag,
                     model_no AS modelNo, action, performed_by AS performedBy,
                     details, created_at AS createdAt
              FROM it_asset_logs
              WHERE employee_id = ? OR (? != '' AND employee_name = ?)
              ORDER BY created_at DESC`,
        args: [empId, empName, empName],
      }),
      rawClient.execute({
        sql: `SELECT id, COALESCE(request_code, UPPER(SUBSTR(id, 1, 10))) AS requestCode,
                     request_type AS requestType, asset_type AS assetType,
                     current_asset_label AS currentAssetLabel, reason, priority,
                     status, resolution_notes AS resolutionNotes, created_at AS createdAt
              FROM it_asset_requests
              WHERE employee_id = ? OR (? != '' AND employee_name = ?)
              ORDER BY created_at DESC`,
        args: [empId, empName, empName],
      }),
    ]);

    return NextResponse.json({
      currentAssets: currentRes.rows,
      historyLogs: logsRes.rows,
      assetRequests: reqsRes.rows,
    });
  } catch (err: any) {
    console.error("[Dash Assets GET] Error:", err);
    return NextResponse.json({ error: "Failed to load assets history" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await getSessionContext();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    await ensureItTables();

    const body = await req.json();
    const orgId = resolveItOrgId(session, body.organizationId);
    const assetType = String(body.assetType || "Asset").trim();
    const assetTag = body.assetTag ? String(body.assetTag) : null;
    const reason = String(body.reason || "").trim();

    if (!reason) {
      return NextResponse.json({ error: "Please provide a reason for reporting." }, { status: 400 });
    }

    const empId = session.employeeId || session.userId;
    const empName = session.name || session.email || "Employee";
    const now = Date.now();

    await recordItAssetLog({
      organizationId: orgId,
      assetType,
      assetTag,
      action: "COMMENT",
      employeeId: empId,
      employeeName: empName,
      performedBy: empName,
      details: `REPORTED / DISPUTED by ${empName}: ${reason}`,
      createdAt: now,
    });

    return NextResponse.json({ success: true });
  } catch (err: any) {
    console.error("[Dash Assets POST] Error:", err);
    return NextResponse.json({ error: "Failed to submit report" }, { status: 500 });
  }
}
