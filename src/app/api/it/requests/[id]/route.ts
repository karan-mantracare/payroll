import { NextRequest, NextResponse } from "next/server";
import { getSessionContext } from "@/lib/auth/session";
import { rawClient } from "@/lib/db/client";
import { ensureItTables, formatItDateTime, recordItAssetLog, resolveItOrgId } from "@/lib/it/service";
import { recordApprovalLog } from "@/lib/approvals/logs";

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSessionContext();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    await ensureItTables();
    const { id } = await params;
    const body = await req.json();
    const orgId = resolveItOrgId(session, body.organizationId);
    const nextStatus = String(body.status || "").toUpperCase();
    const actor = session.name || session.email || "Admin";
    const now = Date.now();

    if (!["APPROVED", "FULFILLED", "REJECTED"].includes(nextStatus)) {
      return NextResponse.json({ error: "Invalid request status" }, { status: 400 });
    }

    const reqRes = await rawClient.execute({
      sql: `SELECT * FROM it_asset_requests WHERE id = ? AND organization_id = ? LIMIT 1`,
      args: [id, orgId],
    });
    if (reqRes.rows.length === 0) {
      return NextResponse.json({ error: "Request not found" }, { status: 404 });
    }
    const existing = reqRes.rows[0];

    // If fulfilling and an assignAssetId is supplied, assign that asset to the employee
    if (nextStatus === "FULFILLED" && body.assignAssetId) {
      const freeRes = await rawClient.execute({
        sql: `SELECT * FROM it_assets WHERE id = ? AND organization_id = ? AND status = 'FREE' LIMIT 1`,
        args: [body.assignAssetId, orgId],
      });
      if (freeRes.rows.length === 0) {
        return NextResponse.json(
          { error: "Selected asset is no longer Free in inventory. Stock cannot go negative." },
          { status: 400 }
        );
      }
      {
        const freeAsset = freeRes.rows[0];
        await rawClient.execute({
          sql: `UPDATE it_assets
                SET status = 'ASSIGNED', assigned_employee_id = ?, assigned_employee_name = ?, assigned_at = ?, updated_at = ?
                WHERE id = ? AND organization_id = ?`,
          args: [
            existing.employee_id,
            existing.employee_name,
            now,
            now,
            body.assignAssetId,
            orgId,
          ],
        });
        await recordItAssetLog({
          organizationId: orgId,
          assetId: String(freeAsset.id),
          assetType: String(freeAsset.asset_type),
          assetTag: String(freeAsset.asset_tag),
          modelNo: String(freeAsset.model_no),
          action: "ASSIGNED",
          employeeId: String(existing.employee_id),
          employeeName: String(existing.employee_name),
          performedBy: actor,
          details: `Fulfilled ${existing.request_type} request — assigned ${freeAsset.asset_tag} to ${existing.employee_name} on ${formatItDateTime(now)}`,
          createdAt: now,
        });
      }
    }

    // If fulfilling a COLLECTION or CHANGE_ASSET with current_asset_id, collect the old asset
    if (
      nextStatus === "FULFILLED" &&
      (existing.request_type === "COLLECTION" || existing.request_type === "CHANGE_ASSET") &&
      existing.current_asset_id
    ) {
      const oldRes = await rawClient.execute({
        sql: `SELECT * FROM it_assets WHERE id = ? AND organization_id = ? AND status = 'ASSIGNED' LIMIT 1`,
        args: [existing.current_asset_id, orgId],
      });
      if (oldRes.rows.length > 0) {
        const oldAsset = oldRes.rows[0];
        const returnStatus = body.returnCondition === "DAMAGED" ? "DAMAGED" : "FREE";
        await rawClient.execute({
          sql: `UPDATE it_assets
                SET status = ?, assigned_employee_id = NULL, assigned_employee_name = NULL, assigned_at = NULL, updated_at = ?
                WHERE id = ? AND organization_id = ?`,
          args: [returnStatus, now, oldAsset.id, orgId],
        });
        const damageClaimText =
          returnStatus === "DAMAGED" && body.damageClaim?.totalClaimAmount > 0
            ? ` — Damage Claim: ₹${Number(body.damageClaim.totalClaimAmount).toLocaleString("en-IN")} (${body.damageClaim.claimPercent}% of ₹${Number(body.damageClaim.productAmount).toLocaleString("en-IN")})`
            : "";

        await recordItAssetLog({
          organizationId: orgId,
          assetId: String(oldAsset.id),
          assetType: String(oldAsset.asset_type),
          assetTag: String(oldAsset.asset_tag),
          modelNo: String(oldAsset.model_no),
          action: returnStatus === "DAMAGED" ? "DAMAGED" : "RETURNED",
          employeeId: String(existing.employee_id),
          employeeName: String(existing.employee_name),
          performedBy: actor,
          details: `Collected ${oldAsset.asset_tag} from ${existing.employee_name} via ${existing.request_type} request (${returnStatus})${damageClaimText}`,
          createdAt: now,
        });
      }
    }

    await rawClient.execute({
      sql: `UPDATE it_asset_requests
            SET status = ?,
                resolved_by = ?,
                resolved_at = ?,
                resolution_notes = ?,
                updated_at = ?
            WHERE id = ? AND organization_id = ?`,
      args: [
        nextStatus,
        actor,
        now,
        body.resolutionNotes ? String(body.resolutionNotes) : null,
        now,
        id,
        orgId,
      ],
    });

    // Sync status back to employee_requests if this request originated from Employee Portal
    try {
      await rawClient.execute({
        sql: `UPDATE employee_requests
              SET status = ?, updated_at = ?
              WHERE (request_code IS NOT NULL AND request_code = ?)
                 OR (employee_id = ? AND request_type = 'Asset Request' AND (created_at = ? OR summary = ?))`,
        args: [
          nextStatus,
          now,
          existing.request_code || "__NONE__",
          existing.employee_id,
          existing.created_at,
          existing.reason,
        ],
      });
    } catch {
      // employee_requests table may not exist yet if no employee request was submitted
    }

    await recordApprovalLog({
      entityType: "REQUEST",
      entityId: String(existing.request_code || existing.id),
      action:
        nextStatus === "APPROVED"
          ? "APPROVED"
          : nextStatus === "FULFILLED"
          ? "FULFILLED"
          : "REJECTED",
      performedBy: actor,
      details: body.resolutionNotes
        ? `Request marked ${nextStatus} by ${actor} — ${String(body.resolutionNotes)}${
            body.returnCondition === "DAMAGED" && body.damageClaim?.totalClaimAmount > 0
              ? ` (Damage Claim: ₹${Number(body.damageClaim.totalClaimAmount).toLocaleString("en-IN")} — ${body.damageClaim.claimPercent}% of ₹${Number(body.damageClaim.productAmount).toLocaleString("en-IN")})`
              : ""
          }`
        : `Request marked ${nextStatus} by ${actor}${
            body.returnCondition === "DAMAGED" && body.damageClaim?.totalClaimAmount > 0
              ? ` (Damage Claim: ₹${Number(body.damageClaim.totalClaimAmount).toLocaleString("en-IN")} — ${body.damageClaim.claimPercent}% of ₹${Number(body.damageClaim.productAmount).toLocaleString("en-IN")})`
              : ""
          }`,
      createdAt: now,
    });

    return NextResponse.json({ success: true });
  } catch (err: any) {
    console.error("[IT Request PATCH] Error:", err);
    return NextResponse.json({ error: "Failed to update IT request" }, { status: 500 });
  }
}
