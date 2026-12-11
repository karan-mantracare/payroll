import { NextRequest, NextResponse } from "next/server";
import { getSessionContext } from "@/lib/auth/session";
import { rawClient } from "@/lib/db/client";
import { ensureItTables, generateRequestCode, resolveItOrgId } from "@/lib/it/service";
import { recordApprovalLog } from "@/lib/approvals/logs";
import { randomUUID } from "node:crypto";

let empReqTableReady = false;

async function ensureEmployeeRequestsTable() {
  if (empReqTableReady) return;
  await rawClient.execute(`
    CREATE TABLE IF NOT EXISTS employee_requests (
      id TEXT PRIMARY KEY,
      request_code TEXT,
      organization_id TEXT NOT NULL,
      employee_id TEXT NOT NULL,
      employee_name TEXT NOT NULL,
      user_id TEXT NOT NULL,
      request_type TEXT NOT NULL,
      details_json TEXT NOT NULL DEFAULT '{}',
      summary TEXT NOT NULL,
      priority TEXT NOT NULL DEFAULT 'MEDIUM',
      status TEXT NOT NULL DEFAULT 'PENDING',
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );
  `);
  await rawClient.execute(
    `CREATE INDEX IF NOT EXISTS idx_emp_reqs_user ON employee_requests(user_id, created_at);`
  );
  try {
    await rawClient.execute(`ALTER TABLE employee_requests ADD COLUMN request_code TEXT;`);
  } catch {
    // Column already exists
  }
  empReqTableReady = true;
}

export async function GET(req: NextRequest) {
  try {
    const session = await getSessionContext();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    await ensureEmployeeRequestsTable();
    await ensureItTables();

    const { searchParams } = new URL(req.url);
    const orgId = resolveItOrgId(session, searchParams.get("organizationId"));

    const reqRes = await rawClient.execute({
      sql: `SELECT er.id,
                   COALESCE(
                     er.request_code,
                     (SELECT ir.request_code FROM it_asset_requests ir
                      WHERE er.request_type = 'Asset Request'
                        AND ir.employee_id = er.employee_id
                        AND (ir.created_at = er.created_at OR ir.reason = er.summary)
                      ORDER BY ir.updated_at DESC LIMIT 1),
                     UPPER(SUBSTR(er.id, 1, 10))
                   ) AS requestCode,
                   er.request_type AS requestType, er.details_json AS detailsJson,
                   er.summary, er.priority,
                   COALESCE(
                     (SELECT ir.status FROM it_asset_requests ir
                      WHERE er.request_type = 'Asset Request'
                        AND ir.employee_id = er.employee_id
                        AND (ir.created_at = er.created_at OR ir.reason = er.summary)
                      ORDER BY ir.updated_at DESC LIMIT 1),
                     er.status
                   ) AS status,
                   er.created_at AS createdAt
            FROM employee_requests er
            WHERE er.user_id = ?
            ORDER BY er.created_at DESC`,
      args: [session.userId],
    });

    // Also load available inventory asset types & departments/managers for dropdowns
    const assetTypesRes = await rawClient.execute({
      sql: `SELECT DISTINCT asset_type AS assetType
            FROM it_assets
            WHERE organization_id = ? AND status != 'DELETED'
            ORDER BY asset_type ASC`,
      args: [orgId],
    });

    const deptRes = await rawClient.execute({
      sql: `SELECT id, name FROM departments WHERE organization_id = ? ORDER BY name ASC`,
      args: [orgId],
    });

    const mgrRes = await rawClient.execute({
      sql: `SELECT e.id, u.name AS fullName, e.employee_code AS employeeCode
            FROM employees e
            INNER JOIN users u ON e.user_id = u.id
            WHERE e.organization_id = ? AND e.user_id != ?
            ORDER BY u.name ASC`,
      args: [orgId, session.userId],
    });

    const empId = session.employeeId || session.userId;
    const empName = session.name || "";
    const myAssetsRes = await rawClient.execute({
      sql: `SELECT id, asset_type AS assetType, asset_tag AS assetTag, model_no AS modelNo, brand
            FROM it_assets
            WHERE status = 'ASSIGNED'
              AND (assigned_employee_id = ? OR (? != '' AND assigned_employee_name = ?))
            ORDER BY asset_type ASC`,
      args: [empId, empName, empName],
    });

    return NextResponse.json({
      requests: reqRes.rows,
      assetTypes: assetTypesRes.rows,
      departments: deptRes.rows,
      managers: mgrRes.rows,
      myAssets: myAssetsRes.rows,
    });
  } catch (err: any) {
    console.error("[Employee Requests GET] Error:", err);
    return NextResponse.json({ error: "Failed to load requests" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await getSessionContext();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    await ensureEmployeeRequestsTable();

    const body = await req.json();
    const orgId = resolveItOrgId(session, body.organizationId);
    const requestType = String(body.requestType || "").trim();
    const summary = String(body.summary || "").trim();
    const priority = ["LOW", "MEDIUM", "HIGH", "URGENT"].includes(
      String(body.priority || "").toUpperCase()
    )
      ? String(body.priority).toUpperCase()
      : "MEDIUM";
    const details = body.details && typeof body.details === "object" ? body.details : {};

    if (!requestType || !summary) {
      return NextResponse.json(
        { error: "Request Type and details are required." },
        { status: 400 }
      );
    }

    const id = `ereq_${randomUUID()}`;
    const requestCode = generateRequestCode();
    const now = Date.now();
    const empId = session.employeeId || session.userId;
    const empName = session.name || session.email || "Employee";

    await rawClient.execute({
      sql: `INSERT INTO employee_requests (
        id, request_code, organization_id, employee_id, employee_name, user_id,
        request_type, details_json, summary, priority, status, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'PENDING', ?, ?)`,
      args: [
        id,
        requestCode,
        orgId,
        empId,
        empName,
        session.userId,
        requestType,
        JSON.stringify(details),
        summary,
        priority,
        now,
        now,
      ],
    });

    // If it's an Asset Request, also forward to IT Asset Requests with the SAME requestCode
    if (requestType === "Asset Request") {
      await ensureItTables();
      const itReqId = `req_${randomUUID()}`;
      const subType = ["NEW_ASSET", "CHANGE_ASSET", "COLLECTION"].includes(
        String(details.assetRequestSubType || "")
      )
        ? String(details.assetRequestSubType)
        : "NEW_ASSET";

      await rawClient.execute({
        sql: `INSERT INTO it_asset_requests (
          id, request_code, organization_id, request_type, asset_type, employee_id, employee_name,
          current_asset_id, current_asset_label, reason, priority, status, requested_by, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'PENDING', ?, ?, ?)`,
        args: [
          itReqId,
          requestCode,
          orgId,
          subType,
          String(details.assetType || "General Asset"),
          empId,
          empName,
          details.currentAssetId ? String(details.currentAssetId) : null,
          details.currentAssetLabel ? String(details.currentAssetLabel) : null,
          summary,
          priority,
          empName,
          now,
          now,
        ],
      });
    }

    await recordApprovalLog({
      entityType: "REQUEST",
      entityId: requestCode,
      action: "SUBMITTED",
      performedBy: empName,
      details: `${requestType} submitted: ${summary}`,
      createdAt: now,
    });

    return NextResponse.json({ success: true, id, requestCode });
  } catch (err: any) {
    console.error("[Employee Requests POST] Error:", err);
    return NextResponse.json({ error: "Failed to submit request" }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const session = await getSessionContext();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    await ensureEmployeeRequestsTable();
    await ensureItTables();

    const body = await req.json();
    const id = String(body.id || "").trim();
    const requestCode = String(body.requestCode || "").trim();
    const action = String(body.action || "").toUpperCase();

    if (!id || action !== "MARK_RECEIVED") {
      return NextResponse.json({ error: "Valid request ID and MARK_RECEIVED action are required." }, { status: 400 });
    }

    const now = Date.now();
    const actor = session.name || session.email || "Employee";

    await rawClient.execute({
      sql: `UPDATE employee_requests SET status = 'RECEIVED', updated_at = ? WHERE id = ? AND user_id = ?`,
      args: [now, id, session.userId],
    });

    if (requestCode) {
      await rawClient.execute({
        sql: `UPDATE it_asset_requests SET status = 'RECEIVED', updated_at = ? WHERE request_code = ?`,
        args: [now, requestCode],
      });
    }

    await recordApprovalLog({
      entityType: "REQUEST",
      entityId: requestCode || id,
      action: "RECEIVED",
      performedBy: actor,
      details: `Marked as received by ${actor}`,
      createdAt: now,
    });

    return NextResponse.json({ success: true });
  } catch (err: any) {
    console.error("[Employee Requests PATCH] Error:", err);
    return NextResponse.json({ error: "Failed to mark request as received" }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const session = await getSessionContext();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    await ensureEmployeeRequestsTable();
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");
    if (!id) {
      return NextResponse.json({ error: "Request ID is required" }, { status: 400 });
    }

    await rawClient.execute({
      sql: `DELETE FROM employee_requests WHERE id = ? AND user_id = ? AND status = 'PENDING'`,
      args: [id, session.userId],
    });

    return NextResponse.json({ success: true });
  } catch (err: any) {
    console.error("[Employee Requests DELETE] Error:", err);
    return NextResponse.json({ error: "Failed to cancel request" }, { status: 500 });
  }
}
