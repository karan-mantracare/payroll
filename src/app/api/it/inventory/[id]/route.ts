import { NextRequest, NextResponse } from "next/server";
import { getSessionContext } from "@/lib/auth/session";
import { rawClient } from "@/lib/db/client";
import {
  AssetTagItem,
  ensureItTables,
  formatItDateTime,
  generateNextAssetTag,
  hasUniqueDeviceTag,
  recordItAssetLog,
  resolveItOrgId,
} from "@/lib/it/service";
import { randomUUID } from "node:crypto";

export async function GET(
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
    const { searchParams } = new URL(req.url);
    const orgId = resolveItOrgId(session, searchParams.get("organizationId"));

    const assetRes = await rawClient.execute({
      sql: `SELECT
              id, organization_id AS organizationId, asset_type AS assetType,
              asset_tag AS assetTag, model_no AS modelNo, brand, purchased_on AS purchasedOn,
              vendor, status, assigned_employee_id AS assignedEmployeeId,
              assigned_employee_name AS assignedEmployeeName, assigned_at AS assignedAt,
              notes, created_by AS createdBy, created_at AS createdAt,
              updated_at AS updatedAt, deleted_by AS deletedBy, deleted_at AS deletedAt
            FROM it_assets WHERE id = ? AND organization_id = ? LIMIT 1`,
      args: [id, orgId],
    });

    if (assetRes.rows.length === 0) {
      return NextResponse.json({ error: "Asset not found" }, { status: 404 });
    }

    const logsRes = await rawClient.execute({
      sql: `SELECT id, asset_id AS assetId, asset_type AS assetType, asset_tag AS assetTag,
                   model_no AS modelNo, action, employee_id AS employeeId, employee_name AS employeeName,
                   performed_by AS performedBy, details, created_at AS createdAt
            FROM it_asset_logs
            WHERE asset_id = ? AND organization_id = ?
            ORDER BY created_at ASC`,
      args: [id, orgId],
    });

    return NextResponse.json({
      asset: assetRes.rows[0],
      logs: logsRes.rows,
    });
  } catch (err: any) {
    console.error("[IT Asset Unit GET] Error:", err);
    return NextResponse.json({ error: "Failed to load asset history" }, { status: 500 });
  }
}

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
    const actor = session.name || session.email || "Admin";
    const now = Date.now();

    const existingRes = await rawClient.execute({
      sql: `SELECT * FROM it_assets WHERE id = ? AND organization_id = ? LIMIT 1`,
      args: [id, orgId],
    });
    if (existingRes.rows.length === 0) {
      return NextResponse.json({ error: "Asset not found" }, { status: 404 });
    }
    const existing = existingRes.rows[0];
    const newStatus = String(body.status || existing.status).toUpperCase();

    const rawTags: AssetTagItem[] = Array.isArray(body.tags)
      ? body.tags
          .map((t: any) => ({
            type: ["MODEL_NO", "SERIAL_NO", "IMEI_NO", "OTHERS"].includes(String(t?.type))
              ? (String(t.type) as AssetTagItem["type"])
              : "MODEL_NO",
            customLabel: t?.customLabel ? String(t.customLabel).trim() : undefined,
            value: String(t?.value || "").trim(),
          }))
          .filter((t: AssetTagItem) => t.value.length > 0)
      : [];

    const newModelNo =
      rawTags.find((t) => t.type === "MODEL_NO")?.value ||
      rawTags[0]?.value ||
      (body.modelNo !== undefined ? String(body.modelNo).trim() : String(existing.model_no));
    const newTagsJson =
      rawTags.length > 0 ? JSON.stringify(rawTags) : String(existing.tags_json || "[]");
    const newBrand = body.brand !== undefined ? String(body.brand).trim() : String(existing.brand);
    const newPurchasedOn =
      body.purchasedOn !== undefined ? String(body.purchasedOn).trim() : String(existing.purchased_on);
    const newVendor = body.vendor !== undefined ? String(body.vendor).trim() : String(existing.vendor);

    const parsedTags: AssetTagItem[] = rawTags.length > 0
      ? rawTags
      : (() => {
          try {
            return JSON.parse(String(existing.tags_json || "[]"));
          } catch {
            return [];
          }
        })();

    if (
      body.targetQuantity !== undefined &&
      body.targetQuantity !== null &&
      hasUniqueDeviceTag(parsedTags) &&
      Number(body.targetQuantity) > 1
    ) {
      return NextResponse.json(
        { error: "Quantity cannot be more than 1 when a Serial No or IMEI No tag is present." },
        { status: 400 }
      );
    }

    if (!["FREE", "DAMAGED", "ASSIGNED"].includes(newStatus)) {
      return NextResponse.json({ error: "Invalid status" }, { status: 400 });
    }
    if (!newModelNo || !newBrand || !newPurchasedOn || !newVendor) {
      return NextResponse.json(
        { error: "Tags / Model No, Brand, Purchased On, and Vendor are required." },
        { status: 400 }
      );
    }

    await rawClient.execute({
      sql: `UPDATE it_assets
            SET model_no = ?,
                tags_json = ?,
                brand = ?,
                purchased_on = ?,
                vendor = ?,
                updated_at = ?
            WHERE organization_id = ?
              AND LOWER(asset_type) = LOWER(?)
              AND LOWER(model_no) = LOWER(?)
              AND LOWER(brand) = LOWER(?)
              AND purchased_on = ?
              AND LOWER(vendor) = LOWER(?)
              AND status != 'DELETED'`,
      args: [
        newModelNo,
        newTagsJson,
        newBrand,
        newPurchasedOn,
        newVendor,
        now,
        orgId,
        String(existing.asset_type),
        String(existing.model_no),
        String(existing.brand),
        String(existing.purchased_on),
        String(existing.vendor),
      ],
    });

    if (body.status && newStatus !== String(existing.status).toUpperCase()) {
      await rawClient.execute({
        sql: `UPDATE it_assets
              SET status = ?,
                  assigned_employee_id = CASE WHEN ? != 'ASSIGNED' THEN NULL ELSE assigned_employee_id END,
                  assigned_employee_name = CASE WHEN ? != 'ASSIGNED' THEN NULL ELSE assigned_employee_name END,
                  assigned_at = CASE WHEN ? != 'ASSIGNED' THEN NULL ELSE assigned_at END,
                  updated_at = ?
              WHERE id = ? AND organization_id = ?`,
        args: [newStatus, newStatus, newStatus, newStatus, now, id, orgId],
      });
    }

    const isDetailsEdit =
      newModelNo !== String(existing.model_no) ||
      newBrand !== String(existing.brand) ||
      newPurchasedOn !== String(existing.purchased_on) ||
      newVendor !== String(existing.vendor);

    const action =
      newStatus === "DAMAGED" && existing.status !== "DAMAGED"
        ? "DAMAGED"
        : existing.status === "DAMAGED" && newStatus === "FREE"
          ? "REPAIRED"
          : existing.status !== newStatus
            ? "RETURNED"
            : "RESTOCKED";

    await recordItAssetLog({
      organizationId: orgId,
      assetId: id,
      assetType: String(existing.asset_type),
      assetTag: String(existing.asset_tag),
      modelNo: newModelNo,
      action,
      employeeId: existing.assigned_employee_id ? String(existing.assigned_employee_id) : null,
      employeeName: existing.assigned_employee_name ? String(existing.assigned_employee_name) : null,
      performedBy: actor,
      details: body.reason
        ? String(body.reason)
        : isDetailsEdit
          ? `Updated unit details (${newBrand} ${newModelNo}, Vendor: ${newVendor}, Purchased: ${newPurchasedOn}) by ${actor}`
          : `Status updated from ${existing.status} to ${newStatus} by ${actor}`,
      createdAt: now,
    });

    // Optional quantity adjustment for this model (Total = Assigned + Free + Damaged)
    if (body.targetQuantity !== undefined && body.targetQuantity !== null) {
      const targetQty = Math.max(0, parseInt(String(body.targetQuantity), 10) || 0);
      const groupRes = await rawClient.execute({
        sql: `SELECT id, asset_tag, status FROM it_assets
              WHERE organization_id = ? AND LOWER(asset_type) = LOWER(?) AND LOWER(model_no) = LOWER(?) AND status != 'DELETED'
              ORDER BY CASE WHEN status = 'FREE' THEN 0 WHEN status = 'DAMAGED' THEN 1 ELSE 2 END, created_at DESC`,
        args: [orgId, String(existing.asset_type), newModelNo],
      });
      const activeRows = groupRes.rows;
      const assignedCount = activeRows.filter((r) => String(r.status) === "ASSIGNED").length;

      if (targetQty < assignedCount) {
        return NextResponse.json(
          { error: `Cannot reduce total quantity below assigned units (${assignedCount}).` },
          { status: 400 }
        );
      }

      const diff = targetQty - activeRows.length;
      if (diff > 0) {
        for (let i = 0; i < diff; i++) {
          const newId = `ast_${randomUUID()}`;
          const newTag = await generateNextAssetTag(orgId, String(existing.asset_type));
          await rawClient.execute({
            sql: `INSERT INTO it_assets (
              id, organization_id, asset_category, asset_type, asset_tag, model_no, tags_json, brand,
              purchased_on, vendor, status, created_by, created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'FREE', ?, ?, ?)`,
            args: [
              newId,
              orgId,
              String(existing.asset_category || "HARDWARE"),
              String(existing.asset_type),
              newTag,
              newModelNo,
              newTagsJson,
              newBrand,
              newPurchasedOn,
              newVendor,
              actor,
              now + i + 1,
              now + i + 1,
            ],
          });
          await recordItAssetLog({
            organizationId: orgId,
            assetId: newId,
            assetType: String(existing.asset_type),
            assetTag: newTag,
            modelNo: newModelNo,
            action: "RESTOCKED",
            performedBy: actor,
            details: `Quantity increased via Edit — restocked ${newBrand} ${newModelNo} (${newTag}) by ${actor}`,
            createdAt: now + i + 1,
          });
        }
      } else if (diff < 0) {
        const toRemove = activeRows.filter((r) => String(r.status) !== "ASSIGNED").slice(0, Math.abs(diff));
        for (const r of toRemove) {
          await rawClient.execute({
            sql: `UPDATE it_assets SET status = 'DELETED', deleted_by = ?, deleted_at = ?, updated_at = ? WHERE id = ?`,
            args: [actor, now, now, String(r.id)],
          });
          await recordItAssetLog({
            organizationId: orgId,
            assetId: String(r.id),
            assetType: String(existing.asset_type),
            assetTag: String(r.asset_tag),
            modelNo: newModelNo,
            action: "DELETED",
            performedBy: actor,
            details: `Quantity reduced via Edit — deleted by ${actor} on ${formatItDateTime(now)}`,
            createdAt: now,
          });
        }
      }
    }

    return NextResponse.json({ success: true });
  } catch (err: any) {
    console.error("[IT Asset Unit PATCH] Error:", err);
    return NextResponse.json({ error: "Failed to update asset" }, { status: 500 });
  }
}

export async function DELETE(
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
    const { searchParams } = new URL(req.url);
    const orgId = resolveItOrgId(session, searchParams.get("organizationId"));
    const actor = session.name || session.email || "Admin";
    const now = Date.now();

    const existingRes = await rawClient.execute({
      sql: `SELECT * FROM it_assets WHERE id = ? AND organization_id = ? AND status != 'DELETED' LIMIT 1`,
      args: [id, orgId],
    });
    if (existingRes.rows.length === 0) {
      return NextResponse.json({ error: "Asset not found" }, { status: 404 });
    }
    const existing = existingRes.rows[0];

    await rawClient.execute({
      sql: `UPDATE it_assets
            SET status = 'DELETED',
                assigned_employee_id = NULL,
                assigned_employee_name = NULL,
                assigned_at = NULL,
                deleted_by = ?,
                deleted_at = ?,
                updated_at = ?
            WHERE id = ? AND organization_id = ?`,
      args: [actor, now, now, id, orgId],
    });

    await recordItAssetLog({
      organizationId: orgId,
      assetId: id,
      assetType: String(existing.asset_type),
      assetTag: String(existing.asset_tag),
      modelNo: String(existing.model_no),
      action: "DELETED",
      employeeId: existing.assigned_employee_id ? String(existing.assigned_employee_id) : null,
      employeeName: existing.assigned_employee_name ? String(existing.assigned_employee_name) : null,
      performedBy: actor,
      details: `Removed from stock — deleted by ${actor} on ${formatItDateTime(now)}`,
      createdAt: now,
    });

    return NextResponse.json({ success: true });
  } catch (err: any) {
    console.error("[IT Asset Unit DELETE] Error:", err);
    return NextResponse.json({ error: "Failed to remove asset from stock" }, { status: 500 });
  }
}
