import { NextRequest, NextResponse } from "next/server";
import { getSessionContext } from "@/lib/auth/session";
import { getFormById, submitFormEntry } from "@/lib/forms/service";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const form = await getFormById(id);
    if (!form || form.status !== "ACTIVE") {
      return NextResponse.json({ error: "Form not found or inactive" }, { status: 404 });
    }

    const session = form.requireAuth ? await getSessionContext() : null;
    if (form.requireAuth && !session) {
      return NextResponse.json(
        {
          error: "Only logged-in system users can access this form.",
          requireAuth: true,
          formTitle: form.title,
        },
        { status: 401 }
      );
    }

    return NextResponse.json({
      form: {
        id: form.id,
        organizationId: form.organizationId,
        title: form.title,
        description: form.description,
        scoringEnabled: form.scoringEnabled,
        layoutColumns: form.layoutColumns,
        pageLayouts: form.pageLayouts,
        requireAuth: form.requireAuth,
        questions: form.questions,
      },
      currentUser: session
        ? { name: session.name, email: session.email }
        : null,
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: "Failed to load form", details: err.message },
      { status: 500 }
    );
  }
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const form = await getFormById(id);
    if (!form || form.status !== "ACTIVE") {
      return NextResponse.json({ error: "Form not found or inactive" }, { status: 404 });
    }

    const session = form.requireAuth ? await getSessionContext() : null;
    if (form.requireAuth && !session) {
      return NextResponse.json(
        { error: "You must be logged in to submit this form." },
        { status: 401 }
      );
    }

    const body = await req.json();
    const answers = body?.answers && typeof body.answers === "object" ? body.answers : {};
    const inferredName =
      form.questions
        .filter((q) => q.type === "TEXT" && q.text.toLowerCase().includes("name"))
        .map((q) => String(answers[q.id] || "").trim())
        .find(Boolean) || "";
    const inferredEmail =
      form.questions
        .filter(
          (q) =>
            q.type === "EMAIL" ||
            (q.type === "TEXT" && q.text.toLowerCase().includes("email"))
        )
        .map((q) => String(answers[q.id] || "").trim())
        .find(Boolean) || "";

    const respondentName =
      typeof body?.respondentName === "string" && body.respondentName.trim()
        ? body.respondentName.trim()
        : session?.name || inferredName || "Respondent";
    const respondentEmail =
      typeof body?.respondentEmail === "string" && body.respondentEmail.trim()
        ? body.respondentEmail.trim()
        : session?.email || inferredEmail || "";

    const entry = await submitFormEntry(id, {
      organizationId: form.organizationId,
      respondentName,
      respondentEmail,
      answers,
    });

    if (!entry) {
      return NextResponse.json({ error: "Form not found" }, { status: 404 });
    }

    return NextResponse.json(
      {
        entry: {
          id: entry.id,
          result: entry.result,
          totalScore: entry.totalScore,
          maxScore: entry.maxScore,
        },
      },
      { status: 201 }
    );
  } catch (err: any) {
    return NextResponse.json(
      { error: err.message || "Failed to submit form" },
      { status: 400 }
    );
  }
}
