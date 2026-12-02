import { NextRequest, NextResponse } from "next/server";
import { getSessionContext } from "@/lib/auth/session";
import { copyFormToOrg } from "@/lib/forms/service";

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

    const { id } = await context.params;
    const body = await req.json();
    const targetOrganizationId =
      typeof body?.targetOrganizationId === "string" ? body.targetOrganizationId.trim() : "";

    if (!targetOrganizationId) {
      return NextResponse.json(
        { error: "Target organization is required." },
        { status: 400 }
      );
    }

    const copied = await copyFormToOrg(id, targetOrganizationId);
    if (!copied) {
      return NextResponse.json({ error: "Source form not found" }, { status: 404 });
    }

    return NextResponse.json({ form: copied }, { status: 201 });
  } catch (err: any) {
    return NextResponse.json(
      { error: "Failed to copy form", details: err.message },
      { status: 500 }
    );
  }
}
