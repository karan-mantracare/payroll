import { NextRequest, NextResponse } from "next/server";
import { eq, sql } from "drizzle-orm";
import { getSessionContext } from "@/lib/auth/session";
import { db } from "@/lib/db/client";
import { listForms } from "@/lib/forms/service";
import {
  departments,
  employees,
  locations,
  organizations,
  roles,
  userRoles,
  users,
} from "@/lib/db/schema";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSessionContext();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await context.params;
    const orgRows = await db
      .select()
      .from(organizations)
      .where(eq(organizations.id, id))
      .limit(1);

    if (orgRows.length === 0) {
      return NextResponse.json({ error: "Organization not found" }, { status: 404 });
    }

    const [orgDepts, orgLocs, orgUsers, allRoles, roleCounts, orgForms] = await Promise.all([
      db.select().from(departments).where(eq(departments.organizationId, id)),
      db.select().from(locations).where(eq(locations.organizationId, id)),
      db
        .select({
          id: employees.id,
          userId: employees.userId,
          employeeCode: employees.employeeCode,
          name: users.name,
          email: users.email,
          jobTitle: employees.jobTitle,
          status: employees.status,
          joinedDate: employees.joinedDate,
          departmentId: employees.departmentId,
          locationId: employees.locationId,
        })
        .from(employees)
        .innerJoin(users, eq(employees.userId, users.id))
        .where(eq(employees.organizationId, id)),
      db.select().from(roles),
      db
        .select({
          roleKey: userRoles.roleKey,
          count: sql<number>`count(*)`,
        })
        .from(userRoles)
        .innerJoin(employees, eq(userRoles.userId, employees.userId))
        .where(eq(employees.organizationId, id))
        .groupBy(userRoles.roleKey),
      listForms(id),
    ]);

    const deptMap = new Map(orgDepts.map((d) => [d.id, d.name]));
    const locMap = new Map(orgLocs.map((l) => [l.id, l.name]));
    const roleCountMap = new Map(roleCounts.map((r) => [r.roleKey, Number(r.count)]));

    const enrichedUsers = orgUsers.map((u) => ({
      ...u,
      departmentName: deptMap.get(u.departmentId) || u.departmentId,
      locationName: locMap.get(u.locationId) || u.locationId,
    }));

    const enrichedRoles = allRoles.map((r) => ({
      ...r,
      userCount: roleCountMap.get(r.key) ?? 0,
    }));

    const forms = orgForms.map((f) => ({
      id: f.id,
      name: f.title,
      category: f.category,
      fields: f.questions.map((q) => q.text),
      status: f.status,
      entryCount: f.entryCount ?? 0,
      scoringEnabled: f.scoringEnabled,
    }));

    return NextResponse.json({
      organization: orgRows[0],
      departments: orgDepts,
      locations: orgLocs,
      users: enrichedUsers,
      roles: enrichedRoles,
      forms,
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: "Failed to load organization details", details: err.message },
      { status: 500 }
    );
  }
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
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

    const { id } = await context.params;
    const existing = await db
      .select()
      .from(organizations)
      .where(eq(organizations.id, id))
      .limit(1);

    if (existing.length === 0) {
      return NextResponse.json({ error: "Organization not found" }, { status: 404 });
    }

    const body = await req.json();
    const name = typeof body?.name === "string" ? body.name.trim() : existing[0].name;
    if (name.length < 2) {
      return NextResponse.json(
        { error: "Organization name must be at least 2 characters." },
        { status: 400 }
      );
    }

    const rawSlug =
      typeof body?.slug === "string" && body.slug.trim()
        ? body.slug.trim().toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^-|-$/g, "")
        : existing[0].slug;

    if (!rawSlug) {
      return NextResponse.json(
        { error: "Slug cannot be empty." },
        { status: 400 }
      );
    }

    await db
      .update(organizations)
      .set({ name, slug: rawSlug })
      .where(eq(organizations.id, id));

    return NextResponse.json({
      organization: {
        ...existing[0],
        name,
        slug: rawSlug,
      },
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: "Failed to update organization", details: err.message },
      { status: 500 }
    );
  }
}
