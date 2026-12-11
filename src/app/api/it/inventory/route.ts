import { NextRequest, NextResponse } from "next/server";
import { getSessionContext } from "@/lib/auth/session";
import { rawClient } from "@/lib/db/client";
import {
  AssetTagItem,
  ensureItTables,
  generateNextAssetTag,
  hasUniqueDeviceTag,
  recordItAssetLog,
  resolveItOrgId,
} from "@/lib/it/service";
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
    const assetType = searchParams.get("assetType");

    // 1. Summary grouped by assetType (excluding DELETED)
    const summaryRes = await rawClient.execute({
      sql: `
        SELECT
          asset_type AS assetType,
          MAX(asset_category) AS assetCategory,
          COUNT(*) AS totalStock,
          SUM(CASE WHEN status = 'ASSIGNED' THEN 1 ELSE 0 END) AS totalAssigned,
          SUM(CASE WHEN status = 'FREE' THEN 1 ELSE 0 END) AS totalFree,
          SUM(CASE WHEN status = 'DAMAGED' THEN 1 ELSE 0 END) AS totalDamaged
        FROM it_assets
        WHERE organization_id = ? AND status != 'DELETED'
        GROUP BY asset_type
        ORDER BY asset_type ASC
      `,
      args: [orgId],
    });

    const summary = summaryRes.rows.map((r) => ({
      assetType: String(r.assetType),
      assetCategory: String(r.assetCategory || "HARDWARE"),
      totalStock: Number(r.totalStock ?? 0),
      totalAssigned: Number(r.totalAssigned ?? 0),
      totalFree: Number(r.totalFree ?? 0),
      totalDamaged: Number(r.totalDamaged ?? 0),
    }));

    // 2. If assetType is specified, return its individual units and logs
    let units: any[] = [];
    if (assetType) {
      const unitsRes = await rawClient.execute({
        sql: `
          SELECT
            id, organization_id AS organizationId, asset_category AS assetCategory, asset_type AS assetType,
            asset_tag AS assetTag, model_no AS modelNo, tags_json AS tagsJson, brand, purchased_on AS purchasedOn,
            vendor, status, assigned_employee_id AS assignedEmployeeId,
            assigned_employee_name AS assignedEmployeeName, assigned_at AS assignedAt,
            notes, created_by AS createdBy, created_at AS createdAt, updated_at AS updatedAt
          FROM it_assets
          WHERE organization_id = ? AND LOWER(asset_type) = LOWER(?) AND status != 'DELETED'
          ORDER BY created_at DESC
        `,
        args: [orgId, assetType],
      });
      units = unitsRes.rows;
    }

    // 3. Logs (filtered by assetType if provided, chronological oldest -> newest)
    const logsSql = assetType
      ? `SELECT id, asset_id AS assetId, asset_type AS assetType, asset_tag AS assetTag, model_no AS modelNo,
                action, employee_id AS employeeId, employee_name AS employeeName,
                performed_by AS performedBy, details, created_at AS createdAt
         FROM it_asset_logs
         WHERE organization_id = ? AND LOWER(asset_type) = LOWER(?)
         ORDER BY created_at ASC LIMIT 200`
      : `SELECT id, asset_id AS assetId, asset_type AS assetType, asset_tag AS assetTag, model_no AS modelNo,
                action, employee_id AS employeeId, employee_name AS employeeName,
                performed_by AS performedBy, details, created_at AS createdAt
         FROM it_asset_logs
         WHERE organization_id = ?
         ORDER BY created_at ASC LIMIT 100`;

    const logsRes = await rawClient.execute({
      sql: logsSql,
      args: assetType ? [orgId, assetType] : [orgId],
    });

    return NextResponse.json({
      summary,
      units,
      logs: logsRes.rows,
    });
  } catch (err: any) {
    console.error("[IT Inventory GET] Error:", err);
    return NextResponse.json(
      { error: err?.message || "Failed to load IT inventory" },
      { status: 500 }
    );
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
    const assetCategory =
      String(body.assetCategory || "").toUpperCase() === "SOFTWARE" ? "SOFTWARE" : "HARDWARE";
    const assetType = String(body.assetType || "").trim();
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

    const fallbackModel = String(body.modelNo || "").trim();
    const tags: AssetTagItem[] =
      rawTags.length > 0
        ? rawTags
        : fallbackModel
        ? [{ type: "MODEL_NO", value: fallbackModel }]
        : [];

    const modelTag = tags.find((t) => t.type === "MODEL_NO");
    const modelNo = modelTag?.value || tags[0]?.value || fallbackModel;
    const brand = String(body.brand || "").trim();
    const purchasedOn = String(body.purchasedOn || "").trim();
    const vendor = String(body.vendor || "").trim();
    let quantity = Math.min(Math.max(parseInt(body.quantity || "1", 10) || 1, 1), 500);

    if (hasUniqueDeviceTag(tags) && quantity > 1) {
      return NextResponse.json(
        { error: "Quantity cannot be more than 1 when a Serial No or IMEI No tag is added." },
        { status: 400 }
      );
    }
    if (hasUniqueDeviceTag(tags)) {
      quantity = 1;
    }

    const initialStatus = ["FREE", "DAMAGED"].includes(String(body.status || "").toUpperCase())
      ? String(body.status).toUpperCase()
      : "FREE";
    const actionType = body.isRestock ? "RESTOCKED" : "PROCURED";

    if (!assetType || tags.length === 0 || !brand || !purchasedOn || !vendor) {
      return NextResponse.json(
        { error: "Asset Type, at least one Tag, Brand, Purchased On, and Vendor are required." },
        { status: 400 }
      );
    }

    const tagsJson = JSON.stringify(tags);
    const now = Date.now();
    const actor = session.name || session.email || "Admin";
    const createdIds: string[] = [];

    for (let i = 0; i < quantity; i++) {
      const id = `ast_${randomUUID()}`;
      const assetTag = await generateNextAssetTag(orgId, assetType);

      await rawClient.execute({
        sql: `INSERT INTO it_assets (
          id, organization_id, asset_category, asset_type, asset_tag, model_no, tags_json, brand,
          purchased_on, vendor, status, notes, created_by, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        args: [
          id,
          orgId,
          assetCategory,
          assetType,
          assetTag,
          modelNo,
          tagsJson,
          brand,
          purchasedOn,
          vendor,
          initialStatus,
          body.notes ? String(body.notes) : null,
          actor,
          now + i,
          now + i,
        ],
      });

      await recordItAssetLog({
        organizationId: orgId,
        assetId: id,
        assetType,
        assetTag,
        modelNo,
        action: actionType,
        performedBy: actor,
        details: `${actionType === "RESTOCKED" ? "Restocked" : "Procured"} ${brand} ${modelNo} (${assetTag}) from ${vendor} — Purchased on ${purchasedOn}`,
        createdAt: now + i,
      });

      createdIds.push(id);
    }

    return NextResponse.json({
      success: true,
      count: createdIds.length,
      ids: createdIds,
    });
  } catch (err: any) {
    console.error("[IT Inventory POST] Error:", err);
    return NextResponse.json(
      { error: err?.message || "Failed to add asset stock" },
      { status: 500 }
    );
  }
}
