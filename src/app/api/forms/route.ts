import { NextRequest, NextResponse } from "next/server";
import { getSessionContext } from "@/lib/auth/session";
import { createForm, listForms } from "@/lib/forms/service";

export async function GET(req: NextRequest) {
  try {
    const session = await getSessionContext();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const organizationId = searchParams.get("organizationId") || undefined;
    const forms = await listForms(organizationId);

    return NextResponse.json({ forms });
  } catch (err: any) {
    return NextResponse.json(
      { error: "Failed to load forms", details: err.message },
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
    const title = typeof body?.title === "string" ? body.title.trim() : "";
    if (title.length < 2) {
      return NextResponse.json(
        { error: "Form title must be at least 2 characters." },
        { status: 400 }
      );
    }

    const form = await createForm({
      organizationId: body.organizationId || session.organizationId || "org_mc_global",
      title,
      category: body.category || "CORPORATE",
      description: body.description || "",
      scoringEnabled: Boolean(body.scoringEnabled),
      passingScore: body.scoringEnabled ? Number(body.passingScore ?? 0) : null,
      layoutColumns: body.layoutColumns,
      pageLayouts: body.pageLayouts,
      requireAuth: Boolean(body.requireAuth),
      questions: Array.isArray(body.questions) ? body.questions : [],
      connectedOrgIds: Array.isArray(body.connectedOrgIds) ? body.connectedOrgIds : undefined,
    });

    return NextResponse.json({ form }, { status: 201 });
  } catch (err: any) {
    return NextResponse.json(
      { error: "Failed to create form", details: err.message },
      { status: 500 }
    );
  }
}
