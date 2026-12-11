import { NextResponse } from "next/server";
import { getSessionContext } from "@/lib/auth/session";
import { rawClient } from "@/lib/db/client";

function parseMonthDay(dob: string): { month: number; day: number } | null {
  const s = String(dob || "").trim();
  if (!s) return null;

  // YYYY-MM-DD or YYYY/MM/DD
  const isoMatch = s.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (isoMatch) {
    const month = Number(isoMatch[2]);
    const day = Number(isoMatch[3]);
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      return { month, day };
    }
  }

  // DD-MM-YYYY or DD/MM/YYYY
  const dmyMatch = s.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
  if (dmyMatch) {
    const day = Number(dmyMatch[1]);
    const month = Number(dmyMatch[2]);
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      return { month, day };
    }
  }

  const parsed = new Date(s);
  if (!Number.isNaN(parsed.getTime())) {
    return { month: parsed.getMonth() + 1, day: parsed.getDate() };
  }

  return null;
}

export async function GET() {
  try {
    const session = await getSessionContext();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const orgId = session.organizationId || "org_default";

    const res = await rawClient.execute({
      sql: `SELECT e.id, e.employee_code AS employeeCode, e.job_title AS jobTitle,
                   e.date_of_birth AS dateOfBirth, u.name AS name,
                   d.name AS departmentName
            FROM employees e
            JOIN users u ON e.user_id = u.id
            LEFT JOIN departments d ON e.department_id = d.id
            WHERE e.organization_id = ?
              AND e.status != 'TERMINATED'
              AND e.date_of_birth IS NOT NULL
              AND TRIM(e.date_of_birth) != ''`,
      args: [orgId],
    });

    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const currentYear = todayStart.getFullYear();

    const today: any[] = [];
    const upcoming: any[] = [];

    for (const row of res.rows as any[]) {
      const md = parseMonthDay(String(row.dateOfBirth || ""));
      if (!md) continue;

      let nextBday = new Date(currentYear, md.month - 1, md.day);
      if (nextBday.getTime() < todayStart.getTime()) {
        nextBday = new Date(currentYear + 1, md.month - 1, md.day);
      }

      const daysUntil = Math.round(
        (nextBday.getTime() - todayStart.getTime()) / (1000 * 60 * 60 * 24)
      );

      const displayDate = nextBday.toLocaleDateString(undefined, {
        day: "numeric",
        month: "short",
      });

      const entry = {
        id: String(row.id),
        employeeCode: String(row.employeeCode || ""),
        name: String(row.name || "Employee"),
        jobTitle: String(row.jobTitle || ""),
        departmentName: String(row.departmentName || ""),
        dateOfBirth: String(row.dateOfBirth || ""),
        daysUntil,
        displayDate,
      };

      if (daysUntil === 0) {
        today.push(entry);
      } else if (daysUntil > 0 && daysUntil <= 30) {
        upcoming.push(entry);
      }
    }

    today.sort((a, b) => a.name.localeCompare(b.name));
    upcoming.sort((a, b) =>
      a.daysUntil !== b.daysUntil
        ? a.daysUntil - b.daysUntil
        : a.name.localeCompare(b.name)
    );

    return NextResponse.json({ today, upcoming });
  } catch (err: any) {
    console.error("[Celebrations GET] Error:", err);
    return NextResponse.json({ error: "Failed to load celebrations" }, { status: 500 });
  }
}
