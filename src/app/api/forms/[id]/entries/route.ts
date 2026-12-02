import { NextRequest, NextResponse } from "next/server";
import { getSessionContext } from "@/lib/auth/session";
import { listFormEntries, submitFormEntry } from "@/lib/forms/service";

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
    const entries = await listFormEntries(id);
    return NextResponse.json({ entries });
  } catch (err: any) {
    return NextResponse.json(
      { error: "Failed to load entries", details: err.message },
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

    const { id } = await context.params;
    const body = await req.json();
    const respondentName =
      typeof body?.respondentName === "string" && body.respondentName.trim()
        ? body.respondentName.trim()
        : session.name;
    const respondentEmail =
      typeof body?.respondentEmail === "string" && body.respondentEmail.trim()
        ? body.respondentEmail.trim()
        : session.email;

    const entry = await submitFormEntry(id, {
      organizationId: body?.organizationId || session.organizationId,
      respondentName,
      respondentEmail,
      answers: body?.answers && typeof body.answers === "object" ? body.answers : {},
    });

    if (!entry) {
      return NextResponse.json({ error: "Form not found" }, { status: 404 });
    }

    return NextResponse.json({ entry }, { status: 201 });
  } catch (err: any) {
    return NextResponse.json(
      { error: "Failed to submit form entry", details: err.message },
      { status: 500 }
    );
  }
}
