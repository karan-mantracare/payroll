import { rawClient } from "@/lib/db/client";
import { SessionContext } from "@/lib/permissions/types";
import { randomUUID } from "node:crypto";

const IT_SCHEMA_VERSION = 4;

export interface AssetTagItem {
  type: "MODEL_NO" | "SERIAL_NO" | "IMEI_NO" | "OTHERS";
  customLabel?: string;
  value: string;
}

export function hasUniqueDeviceTag(tags: AssetTagItem[]): boolean {
  return tags.some((t) => t.type === "SERIAL_NO" || t.type === "IMEI_NO");
}

export async function ensureItTables(): Promise<void> {
  if ((globalThis as any).__itSchemaVersion === IT_SCHEMA_VERSION) return;

  await rawClient.execute(`
    CREATE TABLE IF NOT EXISTS it_assets (
      id TEXT PRIMARY KEY,
      organization_id TEXT NOT NULL,
      asset_category TEXT NOT NULL DEFAULT 'HARDWARE',
      asset_type TEXT NOT NULL,
      asset_tag TEXT NOT NULL,
      model_no TEXT NOT NULL,
      tags_json TEXT NOT NULL DEFAULT '[]',
      brand TEXT NOT NULL,
      purchased_on TEXT NOT NULL,
      vendor TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'FREE',
      assigned_employee_id TEXT,
      assigned_employee_name TEXT,
      assigned_at INTEGER,
      notes TEXT,
      created_by TEXT NOT NULL,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL,
      deleted_by TEXT,
      deleted_at INTEGER
    );
  `);

  await rawClient.execute(`
    CREATE TABLE IF NOT EXISTS it_asset_logs (
      id TEXT PRIMARY KEY,
      organization_id TEXT NOT NULL,
      asset_id TEXT,
      asset_type TEXT NOT NULL,
      asset_tag TEXT,
      model_no TEXT,
      action TEXT NOT NULL,
      employee_id TEXT,
      employee_name TEXT,
      performed_by TEXT NOT NULL,
      details TEXT NOT NULL,
      created_at INTEGER NOT NULL
    );
  `);

  await rawClient.execute(`
    CREATE TABLE IF NOT EXISTS it_asset_requests (
      id TEXT PRIMARY KEY,
      request_code TEXT,
      organization_id TEXT NOT NULL,
      request_type TEXT NOT NULL,
      asset_type TEXT NOT NULL,
      model_no TEXT,
      employee_id TEXT NOT NULL,
      employee_name TEXT NOT NULL,
      current_asset_id TEXT,
      current_asset_label TEXT,
      reason TEXT NOT NULL,
      priority TEXT NOT NULL DEFAULT 'MEDIUM',
      status TEXT NOT NULL DEFAULT 'PENDING',
      requested_by TEXT NOT NULL,
      resolved_by TEXT,
      resolved_at INTEGER,
      resolution_notes TEXT,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );
  `);

  await rawClient.execute(`CREATE INDEX IF NOT EXISTS idx_it_assets_org_type ON it_assets(organization_id, asset_type);`);
  await rawClient.execute(`CREATE INDEX IF NOT EXISTS idx_it_assets_emp ON it_assets(assigned_employee_id);`);
  await rawClient.execute(`CREATE INDEX IF NOT EXISTS idx_it_logs_org_type ON it_asset_logs(organization_id, asset_type);`);
  await rawClient.execute(`CREATE INDEX IF NOT EXISTS idx_it_logs_emp ON it_asset_logs(employee_id);`);
  await rawClient.execute(`CREATE INDEX IF NOT EXISTS idx_it_reqs_org ON it_asset_requests(organization_id, status);`);

  // Safe migration for existing tables created before asset_category / model_no were added
  try {
    await rawClient.execute(`ALTER TABLE it_assets ADD COLUMN asset_category TEXT NOT NULL DEFAULT 'HARDWARE';`);
  } catch {
    // Column already exists
  }
  try {
    await rawClient.execute(`ALTER TABLE it_asset_requests ADD COLUMN model_no TEXT;`);
  } catch {
    // Column already exists
  }
  try {
    await rawClient.execute(`ALTER TABLE it_assets ADD COLUMN tags_json TEXT NOT NULL DEFAULT '[]';`);
  } catch {
    // Column already exists
  }
  try {
    await rawClient.execute(`ALTER TABLE it_asset_requests ADD COLUMN request_code TEXT;`);
  } catch {
    // Column already exists
  }

  (globalThis as any).__itSchemaVersion = IT_SCHEMA_VERSION;
}

export function resolveItOrgId(session: SessionContext, explicitOrgId?: string | null): string {
  if (explicitOrgId && explicitOrgId.trim()) return explicitOrgId.trim();
  if (session.organizationId && session.organizationId !== "org_default") {
    return session.organizationId;
  }
  return "org_mc_global";
}

export function formatItDateTime(ts: number): string {
  return new Date(ts).toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function generateRequestCode(): string {
  const num = Math.floor(100000 + Math.random() * 900000);
  return `REQ-${num}`;
}

export async function generateNextAssetTag(orgId: string, assetType: string): Promise<string> {
  const prefix = assetType
    .replace(/[^a-zA-Z0-9]/g, "")
    .slice(0, 3)
    .toUpperCase()
    .padEnd(3, "X");

  const res = await rawClient.execute({
    sql: `SELECT COUNT(*) as cnt FROM it_assets WHERE organization_id = ? AND LOWER(asset_type) = LOWER(?)`,
    args: [orgId, assetType],
  });
  const count = Number(res.rows[0]?.cnt ?? 0) + 1;
  return `AST-${prefix}-${String(count).padStart(3, "0")}`;
}

export async function recordItAssetLog(params: {
  organizationId: string;
  assetId?: string | null;
  assetType: string;
  assetTag?: string | null;
  modelNo?: string | null;
  action: "PROCURED" | "RESTOCKED" | "ASSIGNED" | "RETURNED" | "CHANGED" | "DAMAGED" | "REPAIRED" | "DELETED" | "COMMENT";
  employeeId?: string | null;
  employeeName?: string | null;
  performedBy: string;
  details: string;
  createdAt?: number;
}): Promise<string> {
  const id = `log_${randomUUID()}`;
  const createdAt = params.createdAt ?? Date.now();
  await rawClient.execute({
    sql: `INSERT INTO it_asset_logs (
      id, organization_id, asset_id, asset_type, asset_tag, model_no, action,
      employee_id, employee_name, performed_by, details, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    args: [
      id,
      params.organizationId,
      params.assetId ?? null,
      params.assetType,
      params.assetTag ?? null,
      params.modelNo ?? null,
      params.action,
      params.employeeId ?? null,
      params.employeeName ?? null,
      params.performedBy,
      params.details,
      createdAt,
    ],
  });
  return id;
}
