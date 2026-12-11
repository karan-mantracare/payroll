import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { eq, sql } from "drizzle-orm";
import { getSessionContext } from "@/lib/auth/session";
import { db, rawClient } from "@/lib/db/client";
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

let locationColsEnsured = false;
async function ensureLocationColumns() {
  if (locationColsEnsured) return;
  try {
    const [locInfo, orgInfo] = await Promise.all([
      rawClient.execute(`PRAGMA table_info(locations);`),
      rawClient.execute(`PRAGMA table_info(organizations);`),
    ]);
    const names = new Set(locInfo.rows.map((r: any) => String(r.name)));
    if (!names.has("short_name")) {
      await rawClient.execute(`ALTER TABLE locations ADD COLUMN short_name TEXT NOT NULL DEFAULT '';`);
    }
    if (!names.has("address")) {
      await rawClient.execute(`ALTER TABLE locations ADD COLUMN address TEXT NOT NULL DEFAULT '';`);
    }
    if (!names.has("is_main")) {
      await rawClient.execute(`ALTER TABLE locations ADD COLUMN is_main INTEGER NOT NULL DEFAULT 0;`);
    }
    if (!orgInfo.rows.some((r: any) => String(r.name) === "display_name")) {
      await rawClient.execute(
        `ALTER TABLE organizations ADD COLUMN display_name TEXT NOT NULL DEFAULT '';`
      );
    }
    if (!orgInfo.rows.some((r: any) => String(r.name) === "logo_url")) {
      await rawClient.execute(
        `ALTER TABLE organizations ADD COLUMN logo_url TEXT NOT NULL DEFAULT '';`
      );
    }
    await rawClient.execute(`
      CREATE TABLE IF NOT EXISTS org_department_links (
        organization_id TEXT NOT NULL,
        department_id TEXT NOT NULL,
        created_at INTEGER NOT NULL,
        PRIMARY KEY (organization_id, department_id)
      );
    `);
    await rawClient.execute(`
      CREATE TABLE IF NOT EXISTS org_department_unlinks (
        organization_id TEXT NOT NULL,
        department_id TEXT NOT NULL,
        created_at INTEGER NOT NULL,
        PRIMARY KEY (organization_id, department_id)
      );
    `);
    locationColsEnsured = true;
  } catch {
    // Retry next time
  }
}

async function getOrgDepartmentState(orgId: string) {
  const [allDepts, linksRes, unlinksRes] = await Promise.all([
    db.select().from(departments),
    rawClient.execute({
      sql: `SELECT department_id FROM org_department_links WHERE organization_id = ?;`,
      args: [orgId],
    }),
    rawClient.execute({
      sql: `SELECT department_id FROM org_department_unlinks WHERE organization_id = ?;`,
      args: [orgId],
    }),
  ]);
  const linkedIds = new Set(linksRes.rows.map((r: any) => String(r.department_id)));
  const unlinkedIds = new Set(unlinksRes.rows.map((r: any) => String(r.department_id)));
  const orgDepts = allDepts.filter(
    (d) => !unlinkedIds.has(d.id) && (d.organizationId === orgId || linkedIds.has(d.id))
  );
  return { orgDepts, allDepts };
}

async function getOrgLocationState(orgId: string) {
  const allLocs = await db.select().from(locations);
  const orgLocs = allLocs.filter((l) => l.organizationId === orgId);
  const seen = new Set<string>();
  const allLocations: typeof allLocs = [];
  for (const loc of allLocs) {
    const key = `${(loc.shortName || "").trim().toLowerCase()}|${loc.name.trim().toLowerCase()}`;
    if (!seen.has(key)) {
      seen.add(key);
      allLocations.push(loc);
    }
  }
  return { orgLocs, allLocations, allLocs };
}

function canEditLocations(session: Awaited<ReturnType<typeof getSessionContext>>) {
  if (!session) return false;
  if (session.isSuperAdmin) return true;
  const normalized = session.roles.map((r) =>
    r.trim().toUpperCase().replace(/\s+/g, "_")
  );
  return (
    normalized.includes("SUPER_ADMIN") ||
    normalized.includes("ADMIN") ||
    normalized.includes("HR_MANAGER") ||
    normalized.includes("TECH")
  );
}

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSessionContext();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    await ensureLocationColumns();
    const { id } = await context.params;
    const orgRows = await db
      .select()
      .from(organizations)
      .where(eq(organizations.id, id))
      .limit(1);

    if (orgRows.length === 0) {
      return NextResponse.json({ error: "Organization not found" }, { status: 404 });
    }

    const [{ orgDepts, allDepts }, { orgLocs, allLocations }, orgUsers, allRoles, roleCounts, orgForms] = await Promise.all([
      getOrgDepartmentState(id),
      getOrgLocationState(id),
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

    const deptMap = new Map(allDepts.map((d) => [d.id, d.name]));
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
      allDepartments: allDepts,
      locations: orgLocs,
      allLocations,
      canEditLocation: canEditLocations(session),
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

    await ensureLocationColumns();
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

    if (body?.type === "edit_location") {
      if (!canEditLocations(session)) {
        return NextResponse.json(
          {
            error:
              "Forbidden: Only HR Manager, Tech, Admin, or Super Admin can edit locations.",
          },
          { status: 403 }
        );
      }

      const locationId =
        typeof body?.locationId === "string" ? body.locationId.trim() : "";
      const shortName =
        typeof body?.shortName === "string" ? body.shortName.trim().toUpperCase() : "";
      const branchName =
        typeof body?.branchName === "string" ? body.branchName.trim() : "";
      const address = typeof body?.address === "string" ? body.address.trim() : "";

      if (!locationId || !shortName || !branchName || !address) {
        return NextResponse.json(
          { error: "Location ID, Short Name, Branch Name, and Address are required." },
          { status: 400 }
        );
      }

      const { orgLocs: existingOrgLocs } = await getOrgLocationState(id);
      if (!existingOrgLocs.some((l) => l.id === locationId)) {
        return NextResponse.json(
          { error: "Location not found in this organization." },
          { status: 404 }
        );
      }

      const dup = existingOrgLocs.find(
        (l) =>
          l.id !== locationId &&
          ((l.shortName || "").trim().toLowerCase() === shortName.toLowerCase() ||
            l.name.trim().toLowerCase() === branchName.toLowerCase())
      );
      if (dup) {
        return NextResponse.json(
          {
            error:
              "Another location with this Short Name or Branch Name already exists in this organization.",
          },
          { status: 409 }
        );
      }

      await rawClient.execute({
        sql: `UPDATE locations SET short_name = ?, name = ?, address = ?, city = ? WHERE organization_id = ? AND id = ?;`,
        args: [shortName, branchName, address, address, id, locationId],
      });

      const { orgLocs, allLocations } = await getOrgLocationState(id);
      return NextResponse.json({
        locations: orgLocs,
        allLocations,
      });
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

    if (body?.type === "set_main_location") {
      const locationId =
        typeof body?.locationId === "string" ? body.locationId.trim() : "";
      if (!locationId) {
        return NextResponse.json({ error: "locationId is required." }, { status: 400 });
      }
      const targetLoc = await rawClient.execute({
        sql: `SELECT id FROM locations WHERE organization_id = ? AND id = ? LIMIT 1;`,
        args: [id, locationId],
      });
      if (targetLoc.rows.length === 0) {
        return NextResponse.json({ error: "Location not found in this organization." }, { status: 404 });
      }

      await rawClient.execute({
        sql: `UPDATE locations SET is_main = 0 WHERE organization_id = ?;`,
        args: [id],
      });
      await rawClient.execute({
        sql: `UPDATE locations SET is_main = 1 WHERE organization_id = ? AND id = ?;`,
        args: [id, locationId],
      });

      const { orgLocs, allLocations } = await getOrgLocationState(id);
      return NextResponse.json({
        locations: orgLocs,
        allLocations,
      });
    }

    const name = typeof body?.name === "string" ? body.name.trim() : existing[0].name;
    const displayName =
      typeof body?.displayName === "string"
        ? body.displayName.trim()
        : existing[0].displayName || "";
    const logoUrl =
      typeof body?.logoUrl === "string"
        ? body.logoUrl.trim()
        : existing[0].logoUrl || "";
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
      .set({ name, displayName, slug: rawSlug, logoUrl })
      .where(eq(organizations.id, id));

    return NextResponse.json({
      organization: {
        ...existing[0],
        name,
        displayName,
        slug: rawSlug,
        logoUrl,
      },
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: "Failed to update organization", details: err.message },
      { status: 500 }
    );
  }
}

export async function POST(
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

    await ensureLocationColumns();
    const { id } = await context.params;
    const orgRows = await db
      .select()
      .from(organizations)
      .where(eq(organizations.id, id))
      .limit(1);

    if (orgRows.length === 0) {
      return NextResponse.json({ error: "Organization not found" }, { status: 404 });
    }

    const body = await req.json();
    const itemType = body?.type;
    const now = Date.now();

    if (itemType === "link_departments") {
      const departmentIds: string[] = Array.isArray(body?.departmentIds)
        ? body.departmentIds.map((x: unknown) => String(x).trim()).filter(Boolean)
        : [];
      if (departmentIds.length === 0) {
        return NextResponse.json(
          { error: "Select at least one department." },
          { status: 400 }
        );
      }

      for (const deptId of departmentIds) {
        await rawClient.execute({
          sql: `DELETE FROM org_department_unlinks WHERE organization_id = ? AND department_id = ?;`,
          args: [id, deptId],
        });
        await rawClient.execute({
          sql: `INSERT OR IGNORE INTO org_department_links (organization_id, department_id, created_at) VALUES (?, ?, ?);`,
          args: [id, deptId, now],
        });
      }

      const { orgDepts, allDepts } = await getOrgDepartmentState(id);
      return NextResponse.json({
        departments: orgDepts,
        allDepartments: allDepts,
      });
    }

    if (itemType === "department") {
      const rawItems: Array<{ name: string; code?: string }> = Array.isArray(body?.items)
        ? body.items
        : [{ name: body?.name, code: body?.code }];

      const cleaned = rawItems
        .map((item) => {
          const name = typeof item?.name === "string" ? item.name.trim() : "";
          const rawCode =
            typeof item?.code === "string" ? item.code.trim().toUpperCase() : "";
          const code =
            rawCode ||
            name
              .replace(/[^a-zA-Z0-9]+/g, "")
              .slice(0, 5)
              .toUpperCase();
          return { name, code };
        })
        .filter((item) => item.name.length > 0);

      if (cleaned.length === 0 || cleaned.some((c) => c.name.length < 2)) {
        return NextResponse.json(
          { error: "Each department name must be at least 2 characters." },
          { status: 400 }
        );
      }

      const existingDepts = await db.select().from(departments);
      for (const item of cleaned) {
        const existingMatch = existingDepts.find(
          (d) =>
            d.name.toLowerCase() === item.name.toLowerCase() ||
            (item.code && d.code.toUpperCase() === item.code)
        );
        let deptId: string;
        if (existingMatch) {
          deptId = existingMatch.id;
        } else {
          deptId = `dept_${randomUUID().slice(0, 8)}`;
          const newDept = {
            id: deptId,
            organizationId: id,
            name: item.name,
            code: item.code,
            createdAt: now,
          };
          await db.insert(departments).values(newDept);
          existingDepts.push(newDept);
        }

        await rawClient.execute({
          sql: `DELETE FROM org_department_unlinks WHERE organization_id = ? AND department_id = ?;`,
          args: [id, deptId],
        });
        await rawClient.execute({
          sql: `INSERT OR IGNORE INTO org_department_links (organization_id, department_id, created_at) VALUES (?, ?, ?);`,
          args: [id, deptId, now],
        });
      }

      const { orgDepts, allDepts } = await getOrgDepartmentState(id);

      return NextResponse.json(
        { departments: orgDepts, allDepartments: allDepts },
        { status: 201 }
      );
    }

    if (itemType === "link_locations") {
      const locationIds: string[] = Array.isArray(body?.locationIds)
        ? body.locationIds.map((x: unknown) => String(x).trim()).filter(Boolean)
        : [];
      if (locationIds.length === 0) {
        return NextResponse.json(
          { error: "Select at least one location." },
          { status: 400 }
        );
      }

      const { orgLocs: existingOrgLocs, allLocs } = await getOrgLocationState(id);
      const sourceMap = new Map(allLocs.map((l) => [l.id, l]));
      const existingShort = new Set(
        existingOrgLocs.map((l) => (l.shortName || "").trim().toLowerCase()).filter(Boolean)
      );
      const existingNames = new Set(
        existingOrgLocs.map((l) => l.name.trim().toLowerCase())
      );

      for (const locId of locationIds) {
        const src = sourceMap.get(locId);
        if (!src) continue;
        const shortKey = (src.shortName || "").trim().toLowerCase();
        const nameKey = src.name.trim().toLowerCase();
        if ((shortKey && existingShort.has(shortKey)) || existingNames.has(nameKey)) {
          continue;
        }
        if (shortKey) existingShort.add(shortKey);
        existingNames.add(nameKey);
        await db.insert(locations).values({
          id: `loc_${randomUUID().slice(0, 8)}`,
          organizationId: id,
          name: src.name,
          shortName: src.shortName || "",
          address: src.address || src.city || "",
          city: src.city || src.address || "",
          country: src.country || "India",
          createdAt: now,
        });
      }

      const { orgLocs, allLocations } = await getOrgLocationState(id);
      return NextResponse.json({
        locations: orgLocs,
        allLocations,
      });
    }

    if (itemType === "location") {
      const rawItems: Array<{ shortName?: string; branchName?: string; address?: string }> =
        Array.isArray(body?.items)
          ? body.items
          : [
            {
              shortName: body?.shortName,
              branchName: body?.branchName,
              address: body?.address,
            },
          ];

      const cleaned = rawItems
        .map((item) => ({
          shortName:
            typeof item?.shortName === "string" ? item.shortName.trim().toUpperCase() : "",
          branchName:
            typeof item?.branchName === "string" ? item.branchName.trim() : "",
          address: typeof item?.address === "string" ? item.address.trim() : "",
        }))
        .filter((item) => item.shortName || item.branchName || item.address);

      if (cleaned.length === 0) {
        return NextResponse.json(
          { error: "Short Name, Branch Name, and Address are all required." },
          { status: 400 }
        );
      }

      const incomplete = cleaned.find((i) => !i.shortName || !i.branchName || !i.address);
      if (incomplete) {
        return NextResponse.json(
          { error: "Short Name, Branch Name, and Address are required for every location." },
          { status: 400 }
        );
      }

      const orgLocs = await db
        .select()
        .from(locations)
        .where(eq(locations.organizationId, id));

      const seenShort = new Set(
        orgLocs.map((l) => (l.shortName || "").toLowerCase()).filter(Boolean)
      );
      const seenName = new Set(orgLocs.map((l) => l.name.toLowerCase()));

      for (const item of cleaned) {
        if (
          seenShort.has(item.shortName.toLowerCase()) ||
          seenName.has(item.branchName.toLowerCase())
        ) {
          return NextResponse.json(
            {
              error: `Location "${item.branchName}" (${item.shortName}) already exists in this organization.`,
            },
            { status: 409 }
          );
        }
        seenShort.add(item.shortName.toLowerCase());
        seenName.add(item.branchName.toLowerCase());
      }

      for (const item of cleaned) {
        await db.insert(locations).values({
          id: `loc_${randomUUID().slice(0, 8)}`,
          organizationId: id,
          name: item.branchName,
          shortName: item.shortName,
          address: item.address,
          city: item.address,
          country: "India",
          createdAt: now,
        });
      }

      const { orgLocs: updatedOrgLocs, allLocations } = await getOrgLocationState(id);
      return NextResponse.json(
        { locations: updatedOrgLocs, allLocations },
        { status: 201 }
      );
    }

    return NextResponse.json({ error: "Invalid item type." }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json(
      { error: "Failed to add item", details: err.message },
      { status: 500 }
    );
  }
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await ensureLocationColumns();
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
    const body = await req.json();

    if (body?.type === "location") {
      const locationId =
        typeof body?.locationId === "string" ? body.locationId.trim() : "";
      if (!locationId) {
        return NextResponse.json({ error: "locationId is required." }, { status: 400 });
      }

      const assignedRes = await rawClient.execute({
        sql: `SELECT COUNT(*) AS cnt FROM employees WHERE organization_id = ? AND location_id = ?;`,
        args: [id, locationId],
      });
      const assignedCount = Number(assignedRes.rows[0]?.cnt ?? 0);
      if (assignedCount > 0) {
        return NextResponse.json(
          {
            error: `Cannot remove: ${assignedCount} employee(s) are assigned to this location in this organization.`,
          },
          { status: 409 }
        );
      }

      await rawClient.execute({
        sql: `DELETE FROM locations WHERE organization_id = ? AND id = ?;`,
        args: [id, locationId],
      });

      const { orgLocs, allLocations } = await getOrgLocationState(id);
      return NextResponse.json({
        locations: orgLocs,
        allLocations,
      });
    }

    if (body?.type !== "department") {
      return NextResponse.json({ error: "Invalid item type." }, { status: 400 });
    }

    const departmentId =
      typeof body?.departmentId === "string" ? body.departmentId.trim() : "";
    if (!departmentId) {
      return NextResponse.json({ error: "departmentId is required." }, { status: 400 });
    }

    const assignedRes = await rawClient.execute({
      sql: `SELECT COUNT(*) AS cnt FROM employees WHERE organization_id = ? AND department_id = ?;`,
      args: [id, departmentId],
    });
    const assignedCount = Number(assignedRes.rows[0]?.cnt ?? 0);
    if (assignedCount > 0) {
      return NextResponse.json(
        {
          error: `Cannot remove: ${assignedCount} employee(s) are assigned to this department in this organization.`,
        },
        { status: 409 }
      );
    }

    await rawClient.execute({
      sql: `DELETE FROM org_department_links WHERE organization_id = ? AND department_id = ?;`,
      args: [id, departmentId],
    });
    await rawClient.execute({
      sql: `INSERT OR IGNORE INTO org_department_unlinks (organization_id, department_id, created_at) VALUES (?, ?, ?);`,
      args: [id, departmentId, Date.now()],
    });

    const { orgDepts, allDepts } = await getOrgDepartmentState(id);
    return NextResponse.json({
      departments: orgDepts,
      allDepartments: allDepts,
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: "Failed to remove department", details: err.message },
      { status: 500 }
    );
  }
}
