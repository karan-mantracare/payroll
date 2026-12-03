import { NextRequest, NextResponse } from "next/server";
import { getSessionContext } from "@/lib/auth/session";
import { getFormById, getFormEntryById } from "@/lib/forms/service";
import { formatRepeatedAnswer } from "@/lib/forms/logic";

export const runtime = "nodejs";

function escapeHtml(value: string | undefined | null): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export async function POST(
  _req: NextRequest,
  context: { params: Promise<{ id: string; entryId: string }> }
) {
  let browser: any = null;
  try {
    const session = await getSessionContext();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id, entryId } = await context.params;
    const [form, entry] = await Promise.all([
      getFormById(id),
      getFormEntryById(id, entryId),
    ]);

    if (!form || !entry) {
      return NextResponse.json({ error: "Form or entry not found" }, { status: 404 });
    }

    const questionBlocks = form.questions
      .filter(
        (q) =>
          q.type !== "PAGE_BREAK" &&
          q.type !== "HEADING" &&
          q.type !== "TEXT_BLOCK" &&
          q.type !== "BREAK"
      )
      .map((q, idx) => {
        const rawAns = entry.answers[q.id];
        let userAnswerText = "No answer provided";
        let isCorrect = false;
        let correctAnswerText = "";

        const isDirectInput =
          q.type === "TEXT" ||
          q.type === "EMAIL" ||
          q.type === "NUMBER" ||
          q.type === "DATE" ||
          Boolean(q.repeatByQuestionId);
        if (q.repeatByQuestionId) {
          userAnswerText = formatRepeatedAnswer(q, entry.answers) || "No answer provided";
        } else if (isDirectInput) {
          userAnswerText = String(rawAns || "No answer provided");
        } else if (q.type === "SINGLE_CHOICE") {
          const selectedOpt = q.options.find((o) => o.id === rawAns);
          userAnswerText = selectedOpt ? selectedOpt.label : "Not answered";
          const maxScore = q.options.reduce((m, o) => Math.max(m, Number(o.score || 0)), 0);
          const correctOpts = q.options.filter((o) => Number(o.score || 0) === maxScore && maxScore > 0);
          correctAnswerText = correctOpts.map((o) => o.label).join(", ");
          isCorrect = form.scoringEnabled && Boolean(selectedOpt && Number(selectedOpt.score || 0) === maxScore && maxScore > 0);
        } else if (q.type === "MULTIPLE_CHOICE") {
          const selectedIds = Array.isArray(rawAns) ? rawAns : [];
          const selectedOpts = q.options.filter((o) => selectedIds.includes(o.id));
          userAnswerText =
            selectedOpts.length > 0
              ? selectedOpts.map((o) => o.label).join(", ")
              : "Not answered";
          const correctOpts = q.options.filter((o) => Number(o.score || 0) > 0);
          correctAnswerText = correctOpts.map((o) => o.label).join(", ");
          isCorrect =
            form.scoringEnabled &&
            correctOpts.length > 0 &&
            selectedOpts.length === correctOpts.length &&
            correctOpts.every((co) => selectedIds.includes(co.id));
        }

        const bg = !form.scoringEnabled || isDirectInput
          ? "#F8FAFC"
          : isCorrect
          ? "#ECFDF5"
          : "#FFF1F2";
        const border = !form.scoringEnabled || isDirectInput
          ? "#E2E8F0"
          : isCorrect
          ? "#A7F3D0"
          : "#FECDD3";

        const correctHtml =
          form.scoringEnabled && !isDirectInput && !isCorrect && correctAnswerText
            ? `<div style="margin-top:6px;font-size:12px;color:#047857;font-weight:600;">Correct Answer: ${escapeHtml(correctAnswerText)}</div>`
            : "";

        return `
          <div style="background:${bg};border:1px solid ${border};border-radius:10px;padding:12px 14px;margin-bottom:10px;">
            <div style="font-size:13px;font-weight:700;color:#0F172A;margin-bottom:4px;">
              Q${idx + 1}. ${escapeHtml(q.text)}
            </div>
            <div style="font-size:12px;color:#334155;">
              <strong>Selected Answer:</strong> ${escapeHtml(userAnswerText)}
            </div>
            ${correctHtml}
          </div>
        `;
      })
      .join("");

    const resultBadgeColor =
      entry.result === "PASS"
        ? "background:#DCFCE7;color:#166534;border:1px solid #86EFAC;"
        : entry.result === "FAIL"
        ? "background:#FFE4E6;color:#9F1239;border:1px solid #FDA4AF;"
        : "background:#E0F2FE;color:#075985;border:1px solid #7DD3FC;";

    const html = `<!doctype html>
<html>
<head><meta charset="utf-8" /></head>
<body style="font-family:Arial,sans-serif;padding:28px;color:#0F172A;">
  <div style="display:flex;justify-content:space-between;align-items:flex-start;border-bottom:2px solid #293381;padding-bottom:16px;margin-bottom:20px;">
    <div>
      <div style="font-size:11px;font-weight:700;color:#36B4FF;text-transform:uppercase;letter-spacing:1px;">MantraCare Assessment Result</div>
      <h1 style="margin:4px 0 2px;font-size:20px;color:#293381;">${escapeHtml(form.title)}</h1>
      <div style="font-size:12px;color:#475569;">${escapeHtml(entry.respondentName)} (${escapeHtml(entry.respondentEmail)})</div>
      <div style="font-size:11px;color:#64748B;margin-top:2px;">Submitted: ${escapeHtml(new Date(entry.submittedAt).toLocaleString())}</div>
    </div>
    <div style="text-align:right;">
      ${
        form.scoringEnabled
          ? `<div style="font-size:22px;font-weight:800;color:#293381;">${entry.totalScore} / ${entry.maxScore}</div>`
          : ""
      }
      <span style="display:inline-block;margin-top:4px;padding:4px 12px;border-radius:999px;font-size:11px;font-weight:700;${resultBadgeColor}">
        ${escapeHtml(entry.result)}
      </span>
    </div>
  </div>
  ${questionBlocks}
</body>
</html>`;

    const puppeteer = await import("puppeteer");
    browser = await puppeteer.default.launch({
      headless: true,
      args: ["--no-sandbox", "--disable-setuid-sandbox"],
    });
    const page = await browser.newPage();
    await page.setContent(html, { waitUntil: "networkidle0" });
    const pdfBuffer = await page.pdf({ format: "A4", printBackground: true });

    const safeName = entry.respondentName.toLowerCase().replace(/[^a-z0-9]+/g, "-") || "result";
    return new NextResponse(Buffer.from(pdfBuffer), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${safeName}-result.pdf"`,
      },
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: "Failed to generate PDF", details: err.message },
      { status: 500 }
    );
  } finally {
    if (browser) {
      await browser.close().catch(() => {});
    }
  }
}
