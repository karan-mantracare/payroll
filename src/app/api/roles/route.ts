import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getSessionContext } from "@/lib/auth/session";
import { db } from "@/lib/db/client";
import { roles } from "@/lib/db/schema";

const ALLOWED_SCOPES = new Set([
  "ORGANIZATION",
  "DEPARTMENT",
  "TEAM",
  "DIRECT_REPORTS",
  "SELF",
]);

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
    const description = typeof body?.description === "string" ? body.description.trim() : "";
    const defaultScope =
      typeof body?.defaultScope === "string" && ALLOWED_SCOPES.has(body.defaultScope.trim())
        ? body.defaultScope.trim()
        : "SELF";

    if (name.length < 2) {
      return NextResponse.json(
        { error: "Role name must be at least 2 characters." },
        { status: 400 }
      );
    }
    if (description.length < 2) {
      return NextResponse.json(
        { error: "Role description is required." },
        { status: 400 }
      );
    }

    const rawKey =
      typeof body?.key === "string" && body.key.trim() ? body.key.trim() : name;
    const key = rawKey
      .toUpperCase()
      .replace(/[^A-Z0-9]+/g, "_")
      .replace(/^_|_$/g, "");

    if (!key) {
      return NextResponse.json(
        { error: "Valid role key could not be generated." },
        { status: 400 }
      );
    }

    const existing = await db
      .select({ key: roles.key })
      .from(roles)
      .where(eq(roles.key, key))
      .limit(1);

    if (existing.length > 0) {
      return NextResponse.json(
        { error: `Role with key "${key}" already exists.` },
        { status: 409 }
      );
    }

    const newRole = {
      key,
      name,
      description,
      isSystem: false,
      defaultScope,
    };

    await db.insert(roles).values(newRole);

    return NextResponse.json({ role: { ...newRole, userCount: 0 } }, { status: 201 });
  } catch (err: any) {
    return NextResponse.json(
      { error: "Failed to create role", details: err.message },
      { status: 500 }
    );
  }
}
