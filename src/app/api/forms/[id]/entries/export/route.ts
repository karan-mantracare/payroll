import { NextRequest, NextResponse } from "next/server";
import { getSessionContext } from "@/lib/auth/session";
import { sanitizeCsvCell } from "@/lib/export/csv";
import { getFormById, listFormEntries } from "@/lib/forms/service";
import { formatRepeatedAnswer } from "@/lib/forms/logic";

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

    const realQuestions = form.questions.filter(
      (q) =>
        q.type !== "PAGE_BREAK" &&
        q.type !== "HEADING" &&
        q.type !== "TEXT_BLOCK" &&
        q.type !== "BREAK"
    );

    const headers = [
      "Entry ID",
      "Respondent Name",
      "Respondent Email",
      "Score",
      "Max Score",
      "Result",
      "Submitted At",
      ...realQuestions.map((q, idx) => `Q${idx + 1}: ${q.text}`),
    ];

    const rows = entries.map((entry) => {
      const answerCols = realQuestions.map((q) => {
        if (q.repeatByQuestionId) {
          return formatRepeatedAnswer(q, entry.answers);
        }
        const ans = entry.answers[q.id];
        if (
          q.type === "TEXT" ||
          q.type === "EMAIL" ||
          q.type === "NUMBER" ||
          q.type === "DATE"
        ) {
          return String(ans || "");
        }
        if (Array.isArray(ans)) {
          return ans
            .map((optId) => q.options.find((o) => o.id === optId)?.label || optId)
            .join("; ");
        }
        return q.options.find((o) => o.id === ans)?.label || String(ans || "");
      });

      return [
        entry.id,
        entry.respondentName,
        entry.respondentEmail,
        form.scoringEnabled ? String(entry.totalScore) : "N/A",
        form.scoringEnabled ? String(entry.maxScore) : "N/A",
        entry.result,
        new Date(entry.submittedAt).toISOString(),
        ...answerCols,
      ]
        .map(sanitizeCsvCell)
        .join(",");
    });

    const csv = `\uFEFF${headers.map(sanitizeCsvCell).join(",")}\n${rows.join("\n")}`;
    const safeFilename = form.title.toLowerCase().replace(/[^a-z0-9]+/g, "-") || "form-entries";

    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${safeFilename}-entries.csv"`,
      },
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: "Failed to export entries", details: err.message },
      { status: 500 }
    );
  }
}
