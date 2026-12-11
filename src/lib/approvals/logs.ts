import { rawClient } from "@/lib/db/client";
import { randomUUID } from "node:crypto";

let logsTableReady = false;

export async function ensureApprovalLogsTable() {
  if (logsTableReady) return;
  await rawClient.execute(`
    CREATE TABLE IF NOT EXISTS approval_logs (
      id TEXT PRIMARY KEY,
      entity_type TEXT NOT NULL,
      entity_id TEXT NOT NULL,
      action TEXT NOT NULL,
      performed_by TEXT NOT NULL,
      details TEXT NOT NULL,
      created_at INTEGER NOT NULL
    );
  `);
  await rawClient.execute(
    `CREATE INDEX IF NOT EXISTS idx_approval_logs_entity ON approval_logs(entity_type, entity_id, created_at);`
  );
  logsTableReady = true;
}

export async function recordApprovalLog(params: {
  entityType: "EXPENSE" | "PROFILE_CHANGE" | "REQUEST";
  entityId: string;
  action: "SUBMITTED" | "APPROVED" | "REJECTED" | "PAID" | "RECORDED" | "FULFILLED" | "RECEIVED" | "COMMENT";
  performedBy: string;
  details: string;
  createdAt?: number;
}) {
  await ensureApprovalLogsTable();
  const id = `alog_${randomUUID()}`;
  const createdAt = params.createdAt ?? Date.now();
  await rawClient.execute({
    sql: `INSERT INTO approval_logs (id, entity_type, entity_id, action, performed_by, details, created_at)
          VALUES (?, ?, ?, ?, ?, ?, ?)`,
    args: [
      id,
      params.entityType,
      params.entityId,
      params.action,
      params.performedBy,
      params.details,
      createdAt,
    ],
  });
  return {
    id,
    entityType: params.entityType,
    entityId: params.entityId,
    action: params.action,
    performedBy: params.performedBy,
    details: params.details,
    createdAt,
  };
}
