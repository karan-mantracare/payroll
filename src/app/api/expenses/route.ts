import { NextRequest, NextResponse } from "next/server";
import { getSessionContext } from "@/lib/auth/session";
import { rawClient } from "@/lib/db/client";
import { resolveItOrgId } from "@/lib/it/service";
import { recordApprovalLog } from "@/lib/approvals/logs";
import { randomUUID } from "node:crypto";

let expenseTableReady = false;

async function ensureExpensesTable() {
  if (expenseTableReady) return;
  await rawClient.execute(`
    CREATE TABLE IF NOT EXISTS employee_expenses (
      id TEXT PRIMARY KEY,
      organization_id TEXT NOT NULL,
      employee_id TEXT NOT NULL,
      employee_name TEXT NOT NULL,
      user_id TEXT NOT NULL,
      expense_kind TEXT NOT NULL,
      title TEXT NOT NULL,
      category TEXT NOT NULL,
      amount REAL NOT NULL,
      currency TEXT NOT NULL DEFAULT 'INR',
      expense_date TEXT NOT NULL,
      vendor TEXT,
      description TEXT NOT NULL,
      attachment_name TEXT,
      attachment_data TEXT,
      status TEXT NOT NULL DEFAULT 'PENDING',
      reviewed_by TEXT,
      reviewed_at INTEGER,
      review_notes TEXT,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );
  `);
  await rawClient.execute(
    `CREATE INDEX IF NOT EXISTS idx_emp_expenses_user ON employee_expenses(user_id, created_at);`
  );
  await rawClient.execute(
    `CREATE INDEX IF NOT EXISTS idx_emp_expenses_org ON employee_expenses(organization_id, status);`
  );
  expenseTableReady = true;
}

export async function GET(req: NextRequest) {
  try {
    const session = await getSessionContext();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    await ensureExpensesTable();

    const { searchParams } = new URL(req.url);
    const scope = searchParams.get("scope");
    const countOnly = searchParams.get("countOnly") === "1";
    const orgId = resolveItOrgId(session, searchParams.get("organizationId"));

    if (countOnly) {
      const cntRes = await rawClient.execute({
        sql: `SELECT COUNT(*) AS cnt FROM employee_expenses WHERE organization_id = ? AND status = 'PENDING'`,
        args: [orgId],
      });
      return NextResponse.json({ pendingCount: Number(cntRes.rows[0]?.cnt ?? 0) });
    }

    if (scope === "all") {
      const res = await rawClient.execute({
        sql: `SELECT id, organization_id AS organizationId, employee_id AS employeeId,
                     employee_name AS employeeName, user_id AS userId,
                     expense_kind AS expenseKind, title, category, amount, currency,
                     expense_date AS expenseDate, vendor, description,
                     attachment_name AS attachmentName, attachment_data AS attachmentData,
                     status, reviewed_by AS reviewedBy, reviewed_at AS reviewedAt,
                     review_notes AS reviewNotes, created_at AS createdAt
              FROM employee_expenses
              WHERE organization_id = ?
              ORDER BY created_at DESC`,
        args: [orgId],
      });

      const empRes = await rawClient.execute({
        sql: `SELECT e.id, e.user_id AS userId, e.employee_code AS employeeCode, u.name AS fullName
              FROM employees e
              INNER JOIN users u ON e.user_id = u.id
              WHERE e.organization_id = ?
              ORDER BY u.name ASC`,
        args: [orgId],
      });

      return NextResponse.json({
        expenses: res.rows,
        employees: empRes.rows,
      });
    }

    const res = await rawClient.execute({
      sql: `SELECT id, organization_id AS organizationId, employee_id AS employeeId,
                   employee_name AS employeeName, user_id AS userId,
                   expense_kind AS expenseKind, title, category, amount, currency,
                   expense_date AS expenseDate, vendor, description,
                   attachment_name AS attachmentName, attachment_data AS attachmentData,
                   status, reviewed_by AS reviewedBy, reviewed_at AS reviewedAt,
                   review_notes AS reviewNotes, created_at AS createdAt
            FROM employee_expenses
            WHERE (user_id = ? OR employee_id = ?)
            ORDER BY created_at DESC`,
      args: [session.userId, session.employeeId || session.userId],
    });

    return NextResponse.json({ expenses: res.rows });
  } catch (err: any) {
    console.error("[Expenses GET] Error:", err);
    return NextResponse.json({ error: "Failed to load expenses" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await getSessionContext();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    await ensureExpensesTable();

    const body = await req.json();
    const orgId = resolveItOrgId(session, body.organizationId);
    const expenseKind = String(body.expenseKind || "REIMBURSEMENT").toUpperCase();
    const title = String(body.title || "").trim();
    const category = String(body.category || "Other").trim();
    const amount = Number(body.amount);
    const expenseDate = String(body.expenseDate || new Date().toISOString().slice(0, 10)).trim();
    const vendor = body.vendor ? String(body.vendor).trim() : null;
    const description = String(body.description || "").trim();
    const attachmentName = body.attachmentName ? String(body.attachmentName).trim() : null;
    const attachmentData = body.attachmentData ? String(body.attachmentData) : null;

    if (!["COMPANY_EXPENSE", "ADVANCE_REQUEST", "REIMBURSEMENT"].includes(expenseKind)) {
      return NextResponse.json({ error: "Invalid expense type" }, { status: 400 });
    }
    if (!title || !description || Number.isNaN(amount) || amount <= 0) {
      return NextResponse.json(
        { error: "Title, valid Amount (> 0), and Description are required." },
        { status: 400 }
      );
    }

    if (attachmentData && attachmentData.length > 4_500_000) {
      return NextResponse.json(
        { error: "Attachment is too large. Please upload a file under 3 MB." },
        { status: 400 }
      );
    }

    const now = Date.now();
    const id = `exp_${randomUUID()}`;
    const targetEmpId =
      expenseKind === "COMPANY_EXPENSE" && body.employeeId
        ? String(body.employeeId)
        : session.employeeId || session.userId;
    const targetEmpName =
      expenseKind === "COMPANY_EXPENSE" && body.employeeName
        ? String(body.employeeName)
        : session.name || session.email || "Employee";
    const targetUserId =
      expenseKind === "COMPANY_EXPENSE" && body.userId
        ? String(body.userId)
        : session.userId;

    const isAdminRecord = Boolean(body.isAdminRecord);
    const initialStatus =
      expenseKind === "COMPANY_EXPENSE" && isAdminRecord ? "RECORDED" : "PENDING";

    await rawClient.execute({
      sql: `INSERT INTO employee_expenses (
        id, organization_id, employee_id, employee_name, user_id,
        expense_kind, title, category, amount, currency, expense_date, vendor,
        description, attachment_name, attachment_data, status, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'INR', ?, ?, ?, ?, ?, ?, ?, ?)`,
      args: [
        id,
        orgId,
        targetEmpId,
        targetEmpName,
        targetUserId,
        expenseKind,
        title,
        category,
        amount,
        expenseDate,
        vendor,
        description,
        attachmentName,
        attachmentData,
        initialStatus,
        now,
        now,
      ],
    });

    await recordApprovalLog({
      entityType: "EXPENSE",
      entityId: id,
      action: "SUBMITTED",
      performedBy: session.name || session.email || "Employee",
      details: `${expenseKind === "REIMBURSEMENT" ? "Reimbursement" : expenseKind === "COMPANY_EXPENSE" ? "Company Paid Expense" : "Expense Approval"} submitted: ${title} (₹${amount}) — ${description}`,
      createdAt: now,
    });

    return NextResponse.json({ success: true, id });
  } catch (err: any) {
    console.error("[Expenses POST] Error:", err);
    return NextResponse.json({ error: "Failed to save expense" }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const session = await getSessionContext();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    await ensureExpensesTable();

    const body = await req.json();
    const id = String(body.id || "").trim();
    const action = String(body.action || "").toUpperCase(); // APPROVE | REJECT | MARK_PAID | RECORD
    const reviewNotes = body.reviewNotes ? String(body.reviewNotes).trim() : null;

    if (!id || !["APPROVE", "REJECT", "MARK_PAID", "RECORD"].includes(action)) {
      return NextResponse.json({ error: "Valid expense ID and action are required." }, { status: 400 });
    }

    const nextStatus =
      action === "APPROVE"
        ? "APPROVED"
        : action === "MARK_PAID"
        ? "PAID"
        : action === "RECORD"
        ? "RECORDED"
        : "REJECTED";
    const actor = session.name || session.email || "Admin";
    const now = Date.now();

    await rawClient.execute({
      sql: `UPDATE employee_expenses
            SET status = ?, reviewed_by = ?, reviewed_at = ?, review_notes = ?, updated_at = ?
            WHERE id = ?`,
      args: [nextStatus, actor, now, reviewNotes, now, id],
    });

    await recordApprovalLog({
      entityType: "EXPENSE",
      entityId: id,
      action:
        nextStatus === "APPROVED"
          ? "APPROVED"
          : nextStatus === "PAID"
          ? "PAID"
          : nextStatus === "RECORDED"
          ? "RECORDED"
          : "REJECTED",
      performedBy: actor,
      details: reviewNotes
        ? `Marked ${nextStatus} by ${actor} — ${reviewNotes}`
        : `Expense marked ${nextStatus} by ${actor}`,
      createdAt: now,
    });

    return NextResponse.json({ success: true });
  } catch (err: any) {
    console.error("[Expenses PATCH] Error:", err);
    return NextResponse.json({ error: "Failed to update expense status" }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const session = await getSessionContext();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    await ensureExpensesTable();
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");
    const scope = searchParams.get("scope");
    if (!id) {
      return NextResponse.json({ error: "Expense ID is required" }, { status: 400 });
    }

    if (scope === "admin") {
      await rawClient.execute({
        sql: `DELETE FROM employee_expenses WHERE id = ?`,
        args: [id],
      });
    } else {
      await rawClient.execute({
        sql: `DELETE FROM employee_expenses WHERE id = ? AND user_id = ? AND status = 'PENDING'`,
        args: [id, session.userId],
      });
    }

    return NextResponse.json({ success: true });
  } catch (err: any) {
    console.error("[Expenses DELETE] Error:", err);
    return NextResponse.json({ error: "Failed to cancel expense request" }, { status: 500 });
  }
}
