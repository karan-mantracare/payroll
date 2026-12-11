import { NextRequest, NextResponse } from "next/server";
import { getSessionContext } from "@/lib/auth/session";
import { rawClient } from "@/lib/db/client";
import { ensureItTables, generateRequestCode, resolveItOrgId } from "@/lib/it/service";
import { randomUUID } from "node:crypto";

export async function GET(req: NextRequest) {
  try {
    const session = await getSessionContext();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    await ensureItTables();

    const { searchParams } = new URL(req.url);
    const orgId = resolveItOrgId(session, searchParams.get("organizationId"));
    const countOnly = searchParams.get("countOnly") === "1";

    if (countOnly) {
      const cntRes = await rawClient.execute({
        sql: `SELECT COUNT(*) AS cnt FROM it_asset_requests WHERE organization_id = ? AND status = 'PENDING'`,
        args: [orgId],
      });
      return NextResponse.json({ pendingCount: Number(cntRes.rows[0]?.cnt ?? 0) });
    }

    const requestType = searchParams.get("requestType");
    const status = searchParams.get("status");

    const conditions: string[] = ["organization_id = ?"];
    const args: any[] = [orgId];

    if (requestType && requestType !== "ALL") {
      conditions.push("request_type = ?");
      args.push(requestType);
    }
    if (status && status !== "ALL") {
      conditions.push("status = ?");
      args.push(status);
    }

    const reqRes = await rawClient.execute({
      sql: `SELECT
              id,
              COALESCE(request_code, UPPER(SUBSTR(id, 1, 10))) AS requestCode,
              organization_id AS organizationId, request_type AS requestType,
              asset_type AS assetType, model_no AS modelNo, employee_id AS employeeId, employee_name AS employeeName,
              current_asset_id AS currentAssetId, current_asset_label AS currentAssetLabel,
              reason, priority, status, requested_by AS requestedBy,
              resolved_by AS resolvedBy, resolved_at AS resolvedAt,
              resolution_notes AS resolutionNotes, created_at AS createdAt, updated_at AS updatedAt
            FROM it_asset_requests
            WHERE ${conditions.join(" AND ")}
            ORDER BY created_at DESC`,
      args,
    });

    const empRes = await rawClient.execute({
      sql: `SELECT e.id, e.employee_code AS employeeCode, u.name AS fullName, u.email AS email
            FROM employees e
            INNER JOIN users u ON e.user_id = u.id
            WHERE e.organization_id = ?
            ORDER BY u.name ASC`,
      args: [orgId],
    });

    const assetsRes = await rawClient.execute({
      sql: `SELECT id, asset_type AS assetType, asset_tag AS assetTag, model_no AS modelNo,
                   brand, status, assigned_employee_id AS assignedEmployeeId,
                   assigned_employee_name AS assignedEmployeeName
            FROM it_assets
            WHERE organization_id = ? AND status IN ('FREE', 'ASSIGNED')
            ORDER BY asset_type ASC`,
      args: [orgId],
    });

    return NextResponse.json({
      requests: reqRes.rows,
      employees: empRes.rows,
      assets: assetsRes.rows,
    });
  } catch (err: any) {
    console.error("[IT Requests GET] Error:", err);
    return NextResponse.json({ error: "Failed to load IT asset requests" }, { status: 500 });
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
    const requestType = String(body.requestType || "NEW_ASSET").toUpperCase();
    const assetType = String(body.assetType || "").trim();
    const modelNo = body.modelNo ? String(body.modelNo).trim() : null;
    const employeeId = String(body.employeeId || "").trim();
    const employeeName = String(body.employeeName || "").trim();
    const reason = String(body.reason || "").trim();
    const priority = ["LOW", "MEDIUM", "HIGH", "URGENT"].includes(String(body.priority || "").toUpperCase())
      ? String(body.priority).toUpperCase()
      : "MEDIUM";

    if (!["NEW_ASSET", "CHANGE_ASSET", "COLLECTION"].includes(requestType)) {
      return NextResponse.json({ error: "Invalid request type" }, { status: 400 });
    }
    if (!assetType || !employeeId || !employeeName || !reason) {
      return NextResponse.json(
        { error: "Request Type, Asset Type, Employee, and Reason are required." },
        { status: 400 }
      );
    }

    // Prevent negative stock for NEW_ASSET and CHANGE_ASSET requests
    if (requestType === "NEW_ASSET" || requestType === "CHANGE_ASSET") {
      const stockQuery = modelNo
        ? `SELECT COUNT(*) AS freeCount FROM it_assets WHERE organization_id = ? AND LOWER(asset_type) = LOWER(?) AND LOWER(model_no) = LOWER(?) AND status = 'FREE'`
        : `SELECT COUNT(*) AS freeCount FROM it_assets WHERE organization_id = ? AND LOWER(asset_type) = LOWER(?) AND status = 'FREE'`;
      const stockArgs = modelNo ? [orgId, assetType, modelNo] : [orgId, assetType];
      const stockRes = await rawClient.execute({ sql: stockQuery, args: stockArgs });
      const freeCount = Number(stockRes.rows[0]?.freeCount ?? 0);

      if (freeCount <= 0) {
        return NextResponse.json(
          { error: `No free stock available for ${assetType}${modelNo ? ` (${modelNo})` : ""}. Stock cannot go negative.` },
          { status: 400 }
        );
      }
    }

    const id = `req_${randomUUID()}`;
    const requestCode = generateRequestCode();
    const now = Date.now();
    const actor = session.name || session.email || "Admin";

    await rawClient.execute({
      sql: `INSERT INTO it_asset_requests (
        id, request_code, organization_id, request_type, asset_type, model_no, employee_id, employee_name,
        current_asset_id, current_asset_label, reason, priority, status,
        requested_by, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'PENDING', ?, ?, ?)`,
      args: [
        id,
        requestCode,
        orgId,
        requestType,
        assetType,
        modelNo,
        employeeId,
        employeeName,
        body.currentAssetId ? String(body.currentAssetId) : null,
        body.currentAssetLabel ? String(body.currentAssetLabel) : null,
        reason,
        priority,
        actor,
        now,
        now,
      ],
    });

    return NextResponse.json({ success: true, id, requestCode });
  } catch (err: any) {
    console.error("[IT Requests POST] Error:", err);
    return NextResponse.json({ error: "Failed to create IT asset request" }, { status: 500 });
  }
}
