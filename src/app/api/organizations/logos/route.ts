import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { getSessionContext } from "@/lib/auth/session";
import { rawClient } from "@/lib/db/client";

let logoTableEnsured = false;
async function ensureLogoTable() {
  if (logoTableEnsured) return;
  await rawClient.execute(`
    CREATE TABLE IF NOT EXISTS org_logos (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      data_url TEXT NOT NULL,
      created_at INTEGER NOT NULL
    );
  `);
  logoTableEnsured = true;
}

export async function GET() {
  try {
    const session = await getSessionContext();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    await ensureLogoTable();
    const res = await rawClient.execute(
      `SELECT id, name, data_url AS dataUrl, created_at AS createdAt FROM org_logos ORDER BY created_at DESC;`
    );
    return NextResponse.json({
      logos: res.rows.map((r: any) => ({
        id: String(r.id),
        name: String(r.name),
        dataUrl: String(r.dataUrl),
        createdAt: Number(r.createdAt),
      })),
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: "Failed to load logos", details: err.message },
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

    await ensureLogoTable();
    const body = await req.json();
    const items: Array<{ name?: string; dataUrl?: string }> = Array.isArray(body?.items)
      ? body.items
      : [{ name: body?.name, dataUrl: body?.dataUrl }];

    const created: Array<{ id: string; name: string; dataUrl: string; createdAt: number }> = [];
    const now = Date.now();

    for (const item of items) {
      const name = typeof item?.name === "string" && item.name.trim() ? item.name.trim() : "Company Logo";
      const dataUrl = typeof item?.dataUrl === "string" ? item.dataUrl.trim() : "";

      if (!dataUrl.startsWith("data:image/")) {
        return NextResponse.json(
          { error: "Only image files (PNG, JPG, SVG, WebP) are supported." },
          { status: 400 }
        );
      }
      if (dataUrl.length > 1_500_000) {
        return NextResponse.json(
          { error: `Logo "${name}" exceeds the 1MB size limit.` },
          { status: 400 }
        );
      }

      const logo = {
        id: `logo_${randomUUID().slice(0, 8)}`,
        name,
        dataUrl,
        createdAt: now + created.length,
      };
      await rawClient.execute({
        sql: `INSERT INTO org_logos (id, name, data_url, created_at) VALUES (?, ?, ?, ?);`,
        args: [logo.id, logo.name, logo.dataUrl, logo.createdAt],
      });
      created.push(logo);
    }

    return NextResponse.json(
      created.length === 1 ? { logo: created[0], logos: created } : { logos: created },
      { status: 201 }
    );
  } catch (err: any) {
    return NextResponse.json(
      { error: "Failed to upload logo", details: err.message },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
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

    await ensureLogoTable();
    const body = await req.json();
    const id = typeof body?.id === "string" ? body.id.trim() : "";
    if (!id) {
      return NextResponse.json({ error: "Logo id is required." }, { status: 400 });
    }

    await rawClient.execute({
      sql: `DELETE FROM org_logos WHERE id = ?;`,
      args: [id],
    });

    return NextResponse.json({ deletedId: id });
  } catch (err: any) {
    return NextResponse.json(
      { error: "Failed to delete logo", details: err.message },
      { status: 500 }
    );
  }
}
