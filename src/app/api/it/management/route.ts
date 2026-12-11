import { NextRequest, NextResponse } from "next/server";
import { getSessionContext } from "@/lib/auth/session";
import { rawClient } from "@/lib/db/client";
import {
  ensureItTables,
  formatItDateTime,
  recordItAssetLog,
  resolveItOrgId,
} from "@/lib/it/service";

export async function GET(req: NextRequest) {
  try {
    const session = await getSessionContext();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    await ensureItTables();

    const { searchParams } = new URL(req.url);
    const orgId = resolveItOrgId(session, searchParams.get("organizationId"));

    // 1. Only employees who have at least one FULFILLED asset request in this organization
    const empRes = await rawClient.execute({
      sql: `SELECT e.id, e.employee_code AS employeeCode, u.name AS fullName,
                   u.email AS email, e.job_title AS jobTitle, e.status
            FROM employees e
            INNER JOIN users u ON e.user_id = u.id
            WHERE e.organization_id = ?
              AND EXISTS (
                SELECT 1 FROM it_asset_requests r
                WHERE r.employee_id = e.id
                  AND r.organization_id = ?
                  AND r.status = 'FULFILLED'
              )
            ORDER BY u.name ASC`,
      args: [orgId, orgId],
    });

    // 2. All currently assigned assets
    const assignedRes = await rawClient.execute({
      sql: `SELECT id, asset_type AS assetType, asset_tag AS assetTag,
                   model_no AS modelNo, brand, purchased_on AS purchasedOn,
                   vendor, status, assigned_employee_id AS assignedEmployeeId,
                   assigned_employee_name AS assignedEmployeeName, assigned_at AS assignedAt
            FROM it_assets
            WHERE organization_id = ? AND status = 'ASSIGNED'
            ORDER BY assigned_at DESC`,
      args: [orgId],
    });

    // 3. Free assets available for assignment
    const freeRes = await rawClient.execute({
      sql: `SELECT id, asset_type AS assetType, asset_tag AS assetTag,
                   model_no AS modelNo, brand, vendor, purchased_on AS purchasedOn
            FROM it_assets
            WHERE organization_id = ? AND status = 'FREE'
            ORDER BY asset_type ASC, brand ASC`,
      args: [orgId],
    });

    // 4. Employee movement logs (chronological oldest -> newest)
    const logsRes = await rawClient.execute({
      sql: `SELECT id, asset_id AS assetId, asset_type AS assetType, asset_tag AS assetTag,
                   model_no AS modelNo, action, employee_id AS employeeId,
                   employee_name AS employeeName, performed_by AS performedBy,
                   details, created_at AS createdAt
            FROM it_asset_logs
            WHERE organization_id = ? AND employee_id IS NOT NULL
            ORDER BY created_at ASC LIMIT 300`,
      args: [orgId],
    });

    return NextResponse.json({
      employees: empRes.rows,
      assignedAssets: assignedRes.rows,
      freeAssets: freeRes.rows,
      movementLogs: logsRes.rows,
    });
  } catch (err: any) {
    console.error("[IT Management GET] Error:", err);
    return NextResponse.json({ error: "Failed to load IT asset management" }, { status: 500 });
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
    const operation = String(body.operation || "").toUpperCase(); // ASSIGN | COLLECT | CHANGE
    const actor = session.name || session.email || "Admin";
    const now = Date.now();

    if (operation === "ASSIGN") {
      const { assetId, employeeId, employeeName, notes } = body;
      if (!assetId || !employeeId || !employeeName) {
        return NextResponse.json(
          { error: "Asset, Employee ID, and Employee Name are required." },
          { status: 400 }
        );
      }

      const assetRes = await rawClient.execute({
        sql: `SELECT * FROM it_assets WHERE id = ? AND organization_id = ? AND status = 'FREE' LIMIT 1`,
        args: [assetId, orgId],
      });
      if (assetRes.rows.length === 0) {
        return NextResponse.json({ error: "Selected asset is not Free/available." }, { status: 400 });
      }
      const asset = assetRes.rows[0];

      await rawClient.execute({
        sql: `UPDATE it_assets
              SET status = 'ASSIGNED',
                  assigned_employee_id = ?,
                  assigned_employee_name = ?,
                  assigned_at = ?,
                  updated_at = ?
              WHERE id = ? AND organization_id = ?`,
        args: [employeeId, employeeName, now, now, assetId, orgId],
      });

      await recordItAssetLog({
        organizationId: orgId,
        assetId,
        assetType: String(asset.asset_type),
        assetTag: String(asset.asset_tag),
        modelNo: String(asset.model_no),
        action: "ASSIGNED",
        employeeId,
        employeeName,
        performedBy: actor,
        details: `Assigned ${asset.brand} ${asset.model_no} (${asset.asset_tag}) to ${employeeName} on ${formatItDateTime(now)}${notes ? ` — ${notes}` : ""}`,
        createdAt: now,
      });

      return NextResponse.json({ success: true });
    }

    if (operation === "COLLECT") {
      const { assetId, returnCondition, notes } = body; // returnCondition: FREE | DAMAGED
      const targetStatus = returnCondition === "DAMAGED" ? "DAMAGED" : "FREE";

      const assetRes = await rawClient.execute({
        sql: `SELECT * FROM it_assets WHERE id = ? AND organization_id = ? AND status = 'ASSIGNED' LIMIT 1`,
        args: [assetId, orgId],
      });
      if (assetRes.rows.length === 0) {
        return NextResponse.json({ error: "Assigned asset not found." }, { status: 404 });
      }
      const asset = assetRes.rows[0];

      await rawClient.execute({
        sql: `UPDATE it_assets
              SET status = ?,
                  assigned_employee_id = NULL,
                  assigned_employee_name = NULL,
                  assigned_at = NULL,
                  updated_at = ?
              WHERE id = ? AND organization_id = ?`,
        args: [targetStatus, now, assetId, orgId],
      });

      const damageClaimText =
        targetStatus === "DAMAGED" && body.damageClaim?.totalClaimAmount > 0
          ? ` — Damage Claim: ₹${Number(body.damageClaim.totalClaimAmount).toLocaleString("en-IN")} (${body.damageClaim.claimPercent}% of ₹${Number(body.damageClaim.productAmount).toLocaleString("en-IN")})`
          : "";

      await recordItAssetLog({
        organizationId: orgId,
        assetId,
        assetType: String(asset.asset_type),
        assetTag: String(asset.asset_tag),
        modelNo: String(asset.model_no),
        action: targetStatus === "DAMAGED" ? "DAMAGED" : "RETURNED",
        employeeId: asset.assigned_employee_id ? String(asset.assigned_employee_id) : null,
        employeeName: asset.assigned_employee_name ? String(asset.assigned_employee_name) : null,
        performedBy: actor,
        details: `Collected from ${asset.assigned_employee_name || "Employee"} (${targetStatus === "DAMAGED" ? "Marked Damaged" : "Returned to Free Stock"}) on ${formatItDateTime(now)}${damageClaimText}${notes ? ` — ${notes}` : ""}`,
        createdAt: now,
      });

      return NextResponse.json({ success: true });
    }

    if (operation === "CHANGE") {
      const { oldAssetId, newAssetId, oldCondition, notes } = body;
      const oldTargetStatus = oldCondition === "DAMAGED" ? "DAMAGED" : "FREE";

      const oldRes = await rawClient.execute({
        sql: `SELECT * FROM it_assets WHERE id = ? AND organization_id = ? AND status = 'ASSIGNED' LIMIT 1`,
        args: [oldAssetId, orgId],
      });
      const newRes = await rawClient.execute({
        sql: `SELECT * FROM it_assets WHERE id = ? AND organization_id = ? AND status = 'FREE' LIMIT 1`,
        args: [newAssetId, orgId],
      });

      if (oldRes.rows.length === 0 || newRes.rows.length === 0) {
        return NextResponse.json(
          { error: "Both the currently assigned asset and a Free replacement asset are required." },
          { status: 400 }
        );
      }

      const oldAsset = oldRes.rows[0];
      const newAsset = newRes.rows[0];
      const empId = String(oldAsset.assigned_employee_id);
      const empName = String(oldAsset.assigned_employee_name);

      await rawClient.execute({
        sql: `UPDATE it_assets
              SET status = ?, assigned_employee_id = NULL, assigned_employee_name = NULL, assigned_at = NULL, updated_at = ?
              WHERE id = ? AND organization_id = ?`,
        args: [oldTargetStatus, now, oldAssetId, orgId],
      });

      await rawClient.execute({
        sql: `UPDATE it_assets
              SET status = 'ASSIGNED', assigned_employee_id = ?, assigned_employee_name = ?, assigned_at = ?, updated_at = ?
              WHERE id = ? AND organization_id = ?`,
        args: [empId, empName, now + 1, now + 1, newAssetId, orgId],
      });

      const damageClaimText =
        oldTargetStatus === "DAMAGED" && body.damageClaim?.totalClaimAmount > 0
          ? ` — Damage Claim: ₹${Number(body.damageClaim.totalClaimAmount).toLocaleString("en-IN")} (${body.damageClaim.claimPercent}% of ₹${Number(body.damageClaim.productAmount).toLocaleString("en-IN")})`
          : "";

      await recordItAssetLog({
        organizationId: orgId,
        assetId: oldAssetId,
        assetType: String(oldAsset.asset_type),
        assetTag: String(oldAsset.asset_tag),
        modelNo: String(oldAsset.model_no),
        action: "CHANGED",
        employeeId: empId,
        employeeName: empName,
        performedBy: actor,
        details: `Replaced ${oldAsset.asset_tag} (${oldTargetStatus}) with ${newAsset.asset_tag} for ${empName}${damageClaimText}${notes ? ` — ${notes}` : ""}`,
        createdAt: now,
      });

      await recordItAssetLog({
        organizationId: orgId,
        assetId: newAssetId,
        assetType: String(newAsset.asset_type),
        assetTag: String(newAsset.asset_tag),
        modelNo: String(newAsset.model_no),
        action: "ASSIGNED",
        employeeId: empId,
        employeeName: empName,
        performedBy: actor,
        details: `Assigned ${newAsset.brand} ${newAsset.model_no} (${newAsset.asset_tag}) as replacement to ${empName}`,
        createdAt: now + 1,
      });

      return NextResponse.json({ success: true });
    }

    return NextResponse.json({ error: "Unsupported operation" }, { status: 400 });
  } catch (err: any) {
    console.error("[IT Management POST] Error:", err);
    return NextResponse.json({ error: "Failed to process asset movement" }, { status: 500 });
  }
}
