import { NextRequest, NextResponse } from "next/server";
import { getSessionContext } from "@/lib/auth/session";
import { getFormById, listFormEntries, updateForm } from "@/lib/forms/service";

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
    const form = await getFormById(id);
    if (!form) {
      return NextResponse.json({ error: "Form not found" }, { status: 404 });
    }

    const entries = await listFormEntries(id);
    return NextResponse.json({ form, entries });
  } catch (err: any) {
    return NextResponse.json(
      { error: "Failed to load form", details: err.message },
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
    const existing = await getFormById(id);
    if (!existing) {
      return NextResponse.json({ error: "Form not found" }, { status: 404 });
    }

    const body = await req.json();

    let connectedOrgIds = existing.connectedOrgIds;
    if (typeof body.connectOrgId === "string" && body.connectOrgId.trim()) {
      connectedOrgIds = Array.from(new Set([...connectedOrgIds, body.connectOrgId.trim()]));
    }
    if (typeof body.disconnectOrgId === "string" && body.disconnectOrgId.trim()) {
      connectedOrgIds = connectedOrgIds.filter((oid) => oid !== body.disconnectOrgId.trim());
    }
    if (Array.isArray(body.connectedOrgIds)) {
      connectedOrgIds = body.connectedOrgIds;
    }

    const updated = await updateForm(id, {
      title: body.title,
      category: body.category,
      description: body.description,
      scoringEnabled: body.scoringEnabled,
      passingScore: body.passingScore,
      layoutColumns: body.layoutColumns,
      pageLayouts: body.pageLayouts,
      requireAuth: body.requireAuth,
      questions: body.questions,
      status: body.status,
      connectedOrgIds,
    });

    return NextResponse.json({ form: updated });
  } catch (err: any) {
    return NextResponse.json(
      { error: "Failed to update form", details: err.message },
      { status: 500 }
    );
  }
}
