import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { asc, sql } from "drizzle-orm";
import { getSessionContext } from "@/lib/auth/session";
import { db } from "@/lib/db/client";
import { departments, employees, locations, organizations } from "@/lib/db/schema";

export async function GET() {
  try {
    const session = await getSessionContext();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const [orgs, empCounts, deptCounts, locCounts] = await Promise.all([
      db.select().from(organizations).orderBy(asc(organizations.createdAt)),
      db
        .select({
          organizationId: employees.organizationId,
          count: sql<number>`count(*)`,
        })
        .from(employees)
        .groupBy(employees.organizationId),
      db
        .select({
          organizationId: departments.organizationId,
          count: sql<number>`count(*)`,
        })
        .from(departments)
        .groupBy(departments.organizationId),
      db
        .select({
          organizationId: locations.organizationId,
          count: sql<number>`count(*)`,
        })
        .from(locations)
        .groupBy(locations.organizationId),
    ]);

    const empMap = new Map(empCounts.map((r) => [r.organizationId, Number(r.count)]));
    const deptMap = new Map(deptCounts.map((r) => [r.organizationId, Number(r.count)]));
    const locMap = new Map(locCounts.map((r) => [r.organizationId, Number(r.count)]));

    const enrichedOrgs = orgs.map((org) => ({
      ...org,
      userCount: empMap.get(org.id) ?? 0,
      departmentCount: deptMap.get(org.id) ?? 0,
      locationCount: locMap.get(org.id) ?? 0,
    }));

    return NextResponse.json({
      organizations: enrichedOrgs,
      counts: {
        departments: Array.from(deptMap.values()).reduce((a, b) => a + b, 0),
        locations: Array.from(locMap.values()).reduce((a, b) => a + b, 0),
      },
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: "Failed to load organizations", details: err.message },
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

    if (
      !session.isSuperAdmin &&
      !session.roles.includes("ADMIN") &&
      !session.roles.includes("HR_MANAGER")
    ) {
      return NextResponse.json(
        { error: "Forbidden: Admin privileges required" },
        { status: 403 }
      );
    }

    const body = await req.json();
    const name = typeof body?.name === "string" ? body.name.trim() : "";
    if (name.length < 2) {
      return NextResponse.json(
        { error: "Company name must be at least 2 characters." },
        { status: 400 }
      );
    }

    const rawSlug =
      typeof body?.slug === "string" && body.slug.trim()
        ? body.slug.trim()
        : name;
    const slug = `${rawSlug
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")}-${randomUUID().slice(0, 4)}`;

    const newOrg = {
      id: `org_${randomUUID().slice(0, 8)}`,
      name,
      slug,
      createdAt: Date.now(),
    };

    await db.insert(organizations).values(newOrg);

    return NextResponse.json(
      {
        organization: {
          ...newOrg,
          userCount: 0,
          departmentCount: 0,
          locationCount: 0,
        },
      },
      { status: 201 }
    );
  } catch (err: any) {
    return NextResponse.json(
      { error: "Failed to create company", details: err.message },
      { status: 500 }
    );
  }
}
