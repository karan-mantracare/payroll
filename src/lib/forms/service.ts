import { randomUUID } from "node:crypto";
import { rawClient } from "@/lib/db/client";
import {
  getInvalidEmailLabels,
  getInvalidNumberRangeLabels,
  getMissingRequiredLabels,
  type VisibilityLogic,
} from "@/lib/forms/logic";

export type QuestionType =
  | "SINGLE_CHOICE"
  | "MULTIPLE_CHOICE"
  | "TEXT"
  | "EMAIL"
  | "NUMBER"
  | "DATE"
  | "HEADING"
  | "TEXT_BLOCK"
  | "BREAK"
  | "PAGE_BREAK";

export interface FormOption {
  id: string;
  label: string;
  score: number;
}

export interface FormQuestion {
  id: string;
  sortOrder?: number;
  text: string;
  type: QuestionType;
  required?: boolean;
  dropdown?: boolean;
  visibility?: VisibilityLogic;
  repeatByQuestionId?: string;
  minValue?: number;
  maxValue?: number;
  colSpan?: "auto" | "full";
  options: FormOption[];
}

export interface OrgFormRecord {
  id: string;
  organizationId: string;
  title: string;
  category: string;
  description: string;
  scoringEnabled: boolean;
  passingScore: number | null;
  layoutColumns: 1 | 2 | 3;
  pageLayouts: Record<number, 1 | 2 | 3>;
  requireAuth: boolean;
  questions: FormQuestion[];
  connectedOrgIds: string[];
  status: "ACTIVE" | "INACTIVE";
  createdAt: number;
  updatedAt: number;
  entryCount?: number;
}

export interface OrgFormEntry {
  id: string;
  formId: string;
  organizationId: string;
  respondentName: string;
  respondentEmail: string;
  answers: Record<string, string | string[]>;
  totalScore: number;
  maxScore: number;
  result: "PASS" | "FAIL" | "SUBMITTED";
  submittedAt: number;
}

let initialized = false;

export async function ensureFormsTables(): Promise<void> {
  if (initialized) return;

  await rawClient.execute(`
    CREATE TABLE IF NOT EXISTS org_forms (
      id TEXT PRIMARY KEY,
      organization_id TEXT NOT NULL,
      title TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'CORPORATE',
      description TEXT DEFAULT '',
      scoring_enabled INTEGER NOT NULL DEFAULT 0,
      passing_score REAL,
      layout_columns INTEGER NOT NULL DEFAULT 1,
      page_layouts_json TEXT NOT NULL DEFAULT '{}',
      require_auth INTEGER NOT NULL DEFAULT 0,
      questions_json TEXT NOT NULL DEFAULT '[]',
      connected_orgs_json TEXT NOT NULL DEFAULT '[]',
      status TEXT NOT NULL DEFAULT 'ACTIVE',
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );
  `);

  const tableInfo = await rawClient.execute(`PRAGMA table_info(org_forms);`);
  const hasLayoutCol = tableInfo.rows.some((r: any) => String(r.name) === "layout_columns");
  if (!hasLayoutCol) {
    await rawClient.execute(
      `ALTER TABLE org_forms ADD COLUMN layout_columns INTEGER NOT NULL DEFAULT 1;`
    );
  }
  const hasRequireAuthCol = tableInfo.rows.some((r: any) => String(r.name) === "require_auth");
  if (!hasRequireAuthCol) {
    await rawClient.execute(
      `ALTER TABLE org_forms ADD COLUMN require_auth INTEGER NOT NULL DEFAULT 0;`
    );
  }
  const hasPageLayoutsCol = tableInfo.rows.some((r: any) => String(r.name) === "page_layouts_json");
  if (!hasPageLayoutsCol) {
    await rawClient.execute(
      `ALTER TABLE org_forms ADD COLUMN page_layouts_json TEXT NOT NULL DEFAULT '{}';`
    );
  }

  await rawClient.execute(`
    CREATE TABLE IF NOT EXISTS org_form_entries (
      id TEXT PRIMARY KEY,
      form_id TEXT NOT NULL,
      organization_id TEXT NOT NULL,
      respondent_name TEXT NOT NULL,
      respondent_email TEXT NOT NULL,
      answers_json TEXT NOT NULL DEFAULT '{}',
      total_score REAL NOT NULL DEFAULT 0,
      max_score REAL NOT NULL DEFAULT 0,
      result TEXT NOT NULL DEFAULT 'SUBMITTED',
      submitted_at INTEGER NOT NULL
    );
  `);

  const countRes = await rawClient.execute(`SELECT COUNT(*) as cnt FROM org_forms;`);
  const count = Number(countRes.rows[0]?.cnt ?? 0);

  if (count === 0) {
    const now = Date.now();
    const sampleQuestions: FormQuestion[] = [
      {
        id: "q_1",
        text: "What is the standard grace period window for morning shifts?",
        type: "SINGLE_CHOICE",
        options: [
          { id: "o_1", label: "15 minutes", score: 0 },
          { id: "o_2", label: "30 minutes", score: 5 },
          { id: "o_3", label: "60 minutes", score: 0 },
        ],
      },
      {
        id: "q_2",
        text: "How many Short Leaves are allowed per month before 1-hour pay deduction applies?",
        type: "SINGLE_CHOICE",
        options: [
          { id: "o_4", label: "3 Short Leaves", score: 5 },
          { id: "o_5", label: "5 Short Leaves", score: 0 },
          { id: "o_6", label: "Unlimited", score: 0 },
        ],
      },
      {
        id: "q_3",
        text: "Which portal section lets you view daily attendance pay impact?",
        type: "SINGLE_CHOICE",
        options: [
          { id: "o_7", label: "Attendance Management -> Monthly Pay Impact", score: 5 },
          { id: "o_8", label: "Org Settings", score: 0 },
        ],
      },
    ];

    await rawClient.execute({
      sql: `INSERT INTO org_forms (id, organization_id, title, category, description, scoring_enabled, passing_score, questions_json, connected_orgs_json, status, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
      args: [
        "form_payroll_compliance",
        "org_mc_global",
        "Payroll & Attendance Policy Assessment",
        "CORPORATE",
        "Mandatory policy assessment covering grace period, short leaves, and payroll deductions.",
        1,
        10,
        JSON.stringify(sampleQuestions),
        JSON.stringify(["org_mc_global"]),
        "ACTIVE",
        now,
        now,
      ],
    });

    await rawClient.execute({
      sql: `INSERT INTO org_form_entries (id, form_id, organization_id, respondent_name, respondent_email, answers_json, total_score, max_score, result, submitted_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
      args: [
        "entry_sample_1",
        "form_payroll_compliance",
        "org_mc_global",
        "Rohan Employee",
        "employee@mantracare.com",
        JSON.stringify({ q_1: "o_2", q_2: "o_4", q_3: "o_7" }),
        15,
        15,
        "PASS",
        now - 3600_000,
      ],
    });

    await rawClient.execute({
      sql: `INSERT INTO org_form_entries (id, form_id, organization_id, respondent_name, respondent_email, answers_json, total_score, max_score, result, submitted_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
      args: [
        "entry_sample_2",
        "form_payroll_compliance",
        "org_mc_global",
        "Vikram Team-Lead",
        "teammanager@mantracare.com",
        JSON.stringify({ q_1: "o_1", q_2: "o_4", q_3: "o_8" }),
        5,
        15,
        "FAIL",
        now - 1800_000,
      ],
    });
  }

  initialized = true;
}

function normalizeLayoutColumns(val: unknown): 1 | 2 | 3 {
  const n = Number(val);
  if (n === 2) return 2;
  if (n === 3) return 3;
  return 1;
}

function normalizePageLayouts(val: unknown): Record<number, 1 | 2 | 3> {
  if (!val || typeof val !== "object") return {};
  const result: Record<number, 1 | 2 | 3> = {};
  for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
    const idx = Number(k);
    if (Number.isInteger(idx) && idx >= 0) {
      result[idx] = normalizeLayoutColumns(v);
    }
  }
  return result;
}

function mapFormRow(row: any, entryCount = 0): OrgFormRecord {
  return {
    id: String(row.id),
    organizationId: String(row.organization_id),
    title: String(row.title),
    category: String(row.category || "CORPORATE"),
    description: String(row.description || ""),
    scoringEnabled: Boolean(Number(row.scoring_enabled)),
    passingScore: row.passing_score !== null && row.passing_score !== undefined ? Number(row.passing_score) : null,
    layoutColumns: normalizeLayoutColumns(row.layout_columns),
    pageLayouts: normalizePageLayouts(safeParseJson(String(row.page_layouts_json || "{}"), {})),
    requireAuth: Boolean(Number(row.require_auth ?? 0)),
    questions: safeParseJson(String(row.questions_json || "[]"), []),
    connectedOrgIds: safeParseJson(String(row.connected_orgs_json || "[]"), []),
    status: String(row.status || "ACTIVE") === "INACTIVE" ? "INACTIVE" : "ACTIVE",
    createdAt: Number(row.created_at),
    updatedAt: Number(row.updated_at),
    entryCount,
  };
}

function mapEntryRow(row: any): OrgFormEntry {
  return {
    id: String(row.id),
    formId: String(row.form_id),
    organizationId: String(row.organization_id),
    respondentName: String(row.respondent_name),
    respondentEmail: String(row.respondent_email),
    answers: safeParseJson(String(row.answers_json || "{}"), {}),
    totalScore: Number(row.total_score ?? 0),
    maxScore: Number(row.max_score ?? 0),
    result: (String(row.result || "SUBMITTED") as "PASS" | "FAIL" | "SUBMITTED"),
    submittedAt: Number(row.submitted_at),
  };
}

function safeParseJson<T>(str: string, fallback: T): T {
  try {
    return JSON.parse(str) as T;
  } catch {
    return fallback;
  }
}

export async function listForms(organizationId?: string): Promise<OrgFormRecord[]> {
  await ensureFormsTables();

  const [formsRes, countsRes] = await Promise.all([
    rawClient.execute(`SELECT * FROM org_forms ORDER BY created_at DESC;`),
    rawClient.execute(`SELECT form_id, COUNT(*) as cnt FROM org_form_entries GROUP BY form_id;`),
  ]);

  const countMap = new Map<string, number>(
    countsRes.rows.map((r: any) => [String(r.form_id), Number(r.cnt ?? 0)])
  );

  const all = formsRes.rows.map((r: any) => mapFormRow(r, countMap.get(String(r.id)) ?? 0));

  if (!organizationId) return all;

  return all.filter(
    (f) => f.organizationId === organizationId || f.connectedOrgIds.includes(organizationId)
  );
}

export async function getFormById(formId: string): Promise<OrgFormRecord | null> {
  await ensureFormsTables();

  const res = await rawClient.execute({
    sql: `SELECT * FROM org_forms WHERE id = ? LIMIT 1;`,
    args: [formId],
  });
  if (res.rows.length === 0) return null;

  const cntRes = await rawClient.execute({
    sql: `SELECT COUNT(*) as cnt FROM org_form_entries WHERE form_id = ?;`,
    args: [formId],
  });
  const count = Number(cntRes.rows[0]?.cnt ?? 0);
  return mapFormRow(res.rows[0], count);
}

export async function createForm(input: {
  organizationId: string;
  title: string;
  category?: string;
  description?: string;
  scoringEnabled?: boolean;
  passingScore?: number | null;
  layoutColumns?: 1 | 2 | 3;
  pageLayouts?: Record<number, 1 | 2 | 3>;
  requireAuth?: boolean;
  questions?: FormQuestion[];
  connectedOrgIds?: string[];
}): Promise<OrgFormRecord> {
  await ensureFormsTables();
  const now = Date.now();
  const id = `form_${randomUUID().slice(0, 8)}`;
  const connected = Array.from(
    new Set([...(input.connectedOrgIds || []), input.organizationId])
  );
  const layoutColumns = normalizeLayoutColumns(input.layoutColumns);
  const pageLayouts = normalizePageLayouts(input.pageLayouts);

  await rawClient.execute({
    sql: `INSERT INTO org_forms (id, organization_id, title, category, description, scoring_enabled, passing_score, layout_columns, page_layouts_json, require_auth, questions_json, connected_orgs_json, status, created_at, updated_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
    args: [
      id,
      input.organizationId,
      input.title.trim(),
      (input.category || "CORPORATE").trim().toUpperCase(),
      (input.description || "").trim(),
      input.scoringEnabled ? 1 : 0,
      input.scoringEnabled ? (input.passingScore ?? 0) : null,
      layoutColumns,
      JSON.stringify(pageLayouts),
      input.requireAuth ? 1 : 0,
      JSON.stringify(input.questions || []),
      JSON.stringify(connected),
      "ACTIVE",
      now,
      now,
    ],
  });

  return (await getFormById(id))!;
}

export async function updateForm(
  formId: string,
  updates: Partial<{
    title: string;
    category: string;
    description: string;
    scoringEnabled: boolean;
    passingScore: number | null;
    layoutColumns: 1 | 2 | 3;
    pageLayouts: Record<number, 1 | 2 | 3>;
    requireAuth: boolean;
    questions: FormQuestion[];
    connectedOrgIds: string[];
    status: "ACTIVE" | "INACTIVE";
  }>
): Promise<OrgFormRecord | null> {
  const existing = await getFormById(formId);
  if (!existing) return null;

  const title = updates.title !== undefined ? updates.title.trim() : existing.title;
  const category =
    updates.category !== undefined ? updates.category.trim().toUpperCase() : existing.category;
  const description =
    updates.description !== undefined ? updates.description.trim() : existing.description;
  const scoringEnabled =
    updates.scoringEnabled !== undefined ? updates.scoringEnabled : existing.scoringEnabled;
  const passingScore = scoringEnabled
    ? updates.passingScore !== undefined
      ? updates.passingScore
      : existing.passingScore ?? 0
    : null;
  const layoutColumns =
    updates.layoutColumns !== undefined
      ? normalizeLayoutColumns(updates.layoutColumns)
      : existing.layoutColumns;
  const pageLayouts =
    updates.pageLayouts !== undefined
      ? normalizePageLayouts(updates.pageLayouts)
      : existing.pageLayouts;
  const requireAuth =
    updates.requireAuth !== undefined ? Boolean(updates.requireAuth) : existing.requireAuth;
  const questions = updates.questions !== undefined ? updates.questions : existing.questions;
  const connectedOrgIds =
    updates.connectedOrgIds !== undefined ? updates.connectedOrgIds : existing.connectedOrgIds;
  const status = updates.status !== undefined ? updates.status : existing.status;

  await rawClient.execute({
    sql: `UPDATE org_forms
          SET title = ?, category = ?, description = ?, scoring_enabled = ?, passing_score = ?, layout_columns = ?, page_layouts_json = ?, require_auth = ?, questions_json = ?, connected_orgs_json = ?, status = ?, updated_at = ?
          WHERE id = ?;`,
    args: [
      title,
      category,
      description,
      scoringEnabled ? 1 : 0,
      passingScore,
      layoutColumns,
      JSON.stringify(pageLayouts),
      requireAuth ? 1 : 0,
      JSON.stringify(questions),
      JSON.stringify(connectedOrgIds),
      status,
      Date.now(),
      formId,
    ],
  });

  return getFormById(formId);
}

export async function copyFormToOrg(
  formId: string,
  targetOrganizationId: string
): Promise<OrgFormRecord | null> {
  const source = await getFormById(formId);
  if (!source) return null;

  return createForm({
    organizationId: targetOrganizationId,
    title: `${source.title} (Copy)`,
    category: source.category,
    description: source.description,
    scoringEnabled: source.scoringEnabled,
    passingScore: source.passingScore,
    layoutColumns: source.layoutColumns,
    pageLayouts: source.pageLayouts,
    requireAuth: source.requireAuth,
    questions: source.questions,
    connectedOrgIds: [targetOrganizationId],
  });
}

export async function listFormEntries(formId: string): Promise<OrgFormEntry[]> {
  await ensureFormsTables();
  const res = await rawClient.execute({
    sql: `SELECT * FROM org_form_entries WHERE form_id = ? ORDER BY submitted_at DESC;`,
    args: [formId],
  });
  return res.rows.map(mapEntryRow);
}

export async function getFormEntryById(
  formId: string,
  entryId: string
): Promise<OrgFormEntry | null> {
  await ensureFormsTables();
  const res = await rawClient.execute({
    sql: `SELECT * FROM org_form_entries WHERE id = ? AND form_id = ? LIMIT 1;`,
    args: [entryId, formId],
  });
  if (res.rows.length === 0) return null;
  return mapEntryRow(res.rows[0]);
}

export function evaluateFormSubmission(
  form: OrgFormRecord,
  answers: Record<string, string | string[]>
): { totalScore: number; maxScore: number; result: "PASS" | "FAIL" | "SUBMITTED" } {
  if (!form.scoringEnabled) {
    return { totalScore: 0, maxScore: 0, result: "SUBMITTED" };
  }

  let totalScore = 0;
  let maxScore = 0;

  for (const q of form.questions) {
    if (
      q.type === "TEXT" ||
      q.type === "EMAIL" ||
      q.type === "NUMBER" ||
      q.type === "DATE" ||
      q.type === "HEADING" ||
      q.type === "TEXT_BLOCK" ||
      q.type === "BREAK" ||
      q.type === "PAGE_BREAK"
    ) {
      continue;
    }

    const validOptions = (q.options || []).filter((o) => o.label.trim().length > 0);

    if (q.type === "SINGLE_CHOICE") {
      const maxOpt = validOptions.reduce((m, o) => Math.max(m, Number(o.score || 0)), 0);
      maxScore += maxOpt;

      const selectedId = answers[q.id];
      const opt = validOptions.find((o) => o.id === selectedId);
      if (opt) {
        totalScore += Number(opt.score || 0);
      }
    } else if (q.type === "MULTIPLE_CHOICE") {
      const positiveSum = validOptions
        .filter((o) => Number(o.score || 0) > 0)
        .reduce((sum, o) => sum + Number(o.score || 0), 0);
      maxScore += positiveSum;

      const selectedIds = Array.isArray(answers[q.id]) ? (answers[q.id] as string[]) : [];
      for (const sid of selectedIds) {
        const opt = validOptions.find((o) => o.id === sid);
        if (opt) {
          totalScore += Number(opt.score || 0);
        }
      }
    }
  }

  const passingThreshold = form.passingScore;
  const result =
    passingThreshold === null || passingThreshold === undefined
      ? "SUBMITTED"
      : totalScore >= passingThreshold
      ? "PASS"
      : "FAIL";
  return { totalScore, maxScore, result };
}

export async function submitFormEntry(
  formId: string,
  input: {
    organizationId?: string;
    respondentName: string;
    respondentEmail: string;
    answers: Record<string, string | string[]>;
  }
): Promise<OrgFormEntry | null> {
  const form = await getFormById(formId);
  if (!form) return null;

  const missingRequired = getMissingRequiredLabels(
    form.questions,
    form.questions,
    input.answers || {}
  );
  if (missingRequired.length > 0) {
    throw new Error(
      `Please answer all required questions (${missingRequired.join(", ")})`
    );
  }

  const invalidEmails = getInvalidEmailLabels(
    form.questions,
    form.questions,
    input.answers || {}
  );
  if (invalidEmails.length > 0) {
    throw new Error(
      `Please enter a valid email address (must contain "@" and ".") for: ${invalidEmails.join(", ")}`
    );
  }

  const invalidNumbers = getInvalidNumberRangeLabels(
    form.questions,
    form.questions,
    input.answers || {}
  );
  if (invalidNumbers.length > 0) {
    throw new Error(
      `Please enter a number within the allowed range for: ${invalidNumbers.join(", ")}`
    );
  }

  const { totalScore, maxScore, result } = evaluateFormSubmission(form, input.answers);
  const id = `entry_${randomUUID().slice(0, 8)}`;
  const now = Date.now();

  await rawClient.execute({
    sql: `INSERT INTO org_form_entries (id, form_id, organization_id, respondent_name, respondent_email, answers_json, total_score, max_score, result, submitted_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
    args: [
      id,
      formId,
      input.organizationId || form.organizationId,
      input.respondentName.trim(),
      input.respondentEmail.trim(),
      JSON.stringify(input.answers || {}),
      totalScore,
      maxScore,
      result,
      now,
    ],
  });

  return getFormEntryById(formId, id);
}
