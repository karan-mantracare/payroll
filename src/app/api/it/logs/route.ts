import { NextRequest, NextResponse } from "next/server";
import { getSessionContext } from "@/lib/auth/session";
import { ensureItTables, recordItAssetLog, resolveItOrgId } from "@/lib/it/service";

export async function POST(req: NextRequest) {
  try {
    const session = await getSessionContext();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    await ensureItTables();

    const body = await req.json();
    const orgId = resolveItOrgId(session, body.organizationId);
    const comment = String(body.comment || "").trim();
    const assetType = String(body.assetType || "General").trim();

    if (!comment) {
      return NextResponse.json({ error: "Comment cannot be empty." }, { status: 400 });
    }

    const actor = session.name || session.email || "Admin";
    const createdAt = Date.now();
    const id = await recordItAssetLog({
      organizationId: orgId,
      assetId: body.assetId ? String(body.assetId) : null,
      assetType,
      assetTag: body.assetTag ? String(body.assetTag) : null,
      modelNo: body.modelNo ? String(body.modelNo) : null,
      action: "COMMENT",
      employeeId: body.employeeId ? String(body.employeeId) : null,
      employeeName: body.employeeName ? String(body.employeeName) : null,
      performedBy: actor,
      details: comment,
      createdAt,
    });

    return NextResponse.json({
      success: true,
      log: {
        id,
        assetId: body.assetId || null,
        assetType,
        assetTag: body.assetTag || null,
        modelNo: body.modelNo || null,
        action: "COMMENT",
        employeeId: body.employeeId || null,
        employeeName: body.employeeName || null,
        performedBy: actor,
        details: comment,
        createdAt,
      },
    });
  } catch (err: any) {
    console.error("[IT Logs POST] Error:", err);
    return NextResponse.json({ error: "Failed to save comment" }, { status: 500 });
  }
}
