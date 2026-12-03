import type { FormQuestion } from "@/components/FormQuestionsSpreadsheet";

export type VisibilityOperator =
  | "EQUALS"
  | "NOT_EQUALS"
  | "NOT_EMPTY"
  | "GTE"
  | "LTE";

export interface VisibilityRule {
  questionId: string;
  operator: VisibilityOperator;
  value: string;
}

export interface VisibilityLogic {
  match: "ALL" | "ANY";
  rules: VisibilityRule[];
}

function getAnswerTexts(
  targetQ: FormQuestion,
  answers: Record<string, string | string[]>
): string[] {
  const raw = answers[targetQ.id];
  if (raw === undefined || raw === null) return [];

  if (targetQ.type === "SINGLE_CHOICE") {
    const str = String(raw);
    if (!str) return [];
    const opt = (targetQ.options || []).find((o) => o.id === str);
    return opt ? [opt.label.trim(), str] : [str];
  }

  if (targetQ.type === "MULTIPLE_CHOICE") {
    const arr = Array.isArray(raw) ? raw : [];
    const texts: string[] = [];
    for (const id of arr) {
      const opt = (targetQ.options || []).find((o) => o.id === id);
      if (opt) texts.push(opt.label.trim());
      texts.push(id);
    }
    return texts;
  }

  const s = String(raw).trim();
  return s ? [s] : [];
}

export function evaluateVisibility(
  q: FormQuestion,
  allQuestions: FormQuestion[],
  answers: Record<string, string | string[]>,
  visited = new Set<string>()
): boolean {
  if (visited.has(q.id)) return true;
  visited.add(q.id);

  // If repeated by a controller question, the controller must also be visible
  if (q.repeatByQuestionId) {
    const controller = allQuestions.find((item) => item.id === q.repeatByQuestionId);
    if (!controller || !evaluateVisibility(controller, allQuestions, answers, new Set(visited))) {
      return false;
    }
  }

  const vis = q.visibility;
  if (!vis || !Array.isArray(vis.rules) || vis.rules.length === 0) {
    return true;
  }

  const evalRule = (rule: VisibilityRule): boolean => {
    const targetQ = allQuestions.find((item) => item.id === rule.questionId);
    if (!targetQ) return false;
    if (!evaluateVisibility(targetQ, allQuestions, answers, new Set(visited))) {
      return false;
    }

    const texts = getAnswerTexts(targetQ, answers);
    const expected = (rule.value || "").trim().toLowerCase();

    switch (rule.operator) {
      case "NOT_EMPTY":
        return texts.some((t) => t.trim().length > 0);
      case "EQUALS":
        return texts.some((t) => t.trim().toLowerCase() === expected);
      case "NOT_EQUALS":
        return !texts.some((t) => t.trim().toLowerCase() === expected);
      case "GTE": {
        const first = texts[0];
        if (first === undefined || first === "") return false;
        const num = Number(first);
        const targetNum = Number(rule.value);
        return Number.isFinite(num) && Number.isFinite(targetNum) && num >= targetNum;
      }
      case "LTE": {
        const first = texts[0];
        if (first === undefined || first === "") return false;
        const num = Number(first);
        const targetNum = Number(rule.value);
        return Number.isFinite(num) && Number.isFinite(targetNum) && num <= targetNum;
      }
      default:
        return true;
    }
  };

  return vis.match === "ANY"
    ? vis.rules.some(evalRule)
    : vis.rules.every(evalRule);
}

export function getRepeatCount(
  q: FormQuestion,
  allQuestions: FormQuestion[],
  answers: Record<string, string | string[]>
): number {
  if (!q.repeatByQuestionId) return 1;
  const controller = allQuestions.find((item) => item.id === q.repeatByQuestionId);
  if (!controller) return 0;
  if (!evaluateVisibility(controller, allQuestions, answers)) return 0;

  const raw = answers[controller.id];
  if (raw === undefined || raw === null || raw === "") return 0;

  let valStr = Array.isArray(raw) ? raw[0] || "" : String(raw);
  if (controller.type === "SINGLE_CHOICE") {
    const opt = (controller.options || []).find((o) => o.id === valStr);
    if (opt) valStr = opt.label;
  }

  const parsed = Number(valStr.trim());
  if (!Number.isFinite(parsed) || parsed <= 0) return 0;
  return Math.min(Math.floor(parsed), 20);
}

export function getMissingRequiredLabels(
  questionsToCheck: FormQuestion[],
  allQuestions: FormQuestion[],
  answers: Record<string, string | string[]>
): string[] {
  const missing: string[] = [];

  for (const q of questionsToCheck) {
    if (
      q.type === "PAGE_BREAK" ||
      q.type === "HEADING" ||
      q.type === "TEXT_BLOCK" ||
      q.type === "BREAK" ||
      !q.required
    ) {
      continue;
    }

    if (!evaluateVisibility(q, allQuestions, answers)) {
      continue;
    }

    if (q.repeatByQuestionId) {
      const count = getRepeatCount(q, allQuestions, answers);
      for (let i = 0; i < count; i++) {
        const key = `${q.id}__${i}`;
        const ans = answers[key];
        const empty = Array.isArray(ans)
          ? ans.length === 0
          : String(ans ?? "").trim().length === 0;
        if (empty) {
          missing.push(`${q.text || "Untitled"} (#${i + 1})`);
        }
      }
    } else {
      const ans = answers[q.id];
      const empty = Array.isArray(ans)
        ? ans.length === 0
        : String(ans ?? "").trim().length === 0;
      if (empty) {
        missing.push(q.text || "Untitled Question");
      }
    }
  }

  return missing;
}

export function isValidEmailValue(val: string): boolean {
  const trimmed = val.trim();
  const atIdx = trimmed.indexOf("@");
  const dotIdx = trimmed.lastIndexOf(".");
  return atIdx > 0 && dotIdx > atIdx + 1 && dotIdx < trimmed.length - 1;
}

export function getInvalidEmailLabels(
  questionsToCheck: FormQuestion[],
  allQuestions: FormQuestion[],
  answers: Record<string, string | string[]>
): string[] {
  const invalid: string[] = [];

  for (const q of questionsToCheck) {
    if (q.type !== "EMAIL") continue;
    if (!evaluateVisibility(q, allQuestions, answers)) continue;

    if (q.repeatByQuestionId) {
      const count = getRepeatCount(q, allQuestions, answers);
      for (let i = 0; i < count; i++) {
        const val = String(answers[`${q.id}__${i}`] ?? "").trim();
        if (val && !isValidEmailValue(val)) {
          invalid.push(`${q.text || "Email"} (#${i + 1})`);
        }
      }
    } else {
      const val = String(answers[q.id] ?? "").trim();
      if (val && !isValidEmailValue(val)) {
        invalid.push(q.text || "Email");
      }
    }
  }

  return invalid;
}

export function getNumberRangeError(
  val: string,
  minValue?: number,
  maxValue?: number
): string | null {
  const trimmed = val.trim();
  if (!trimmed) return null;
  const num = Number(trimmed);
  if (!Number.isFinite(num)) return "Please enter a valid number.";
  if (minValue !== undefined && minValue !== null && num < minValue) {
    return maxValue !== undefined && maxValue !== null
      ? `Value must be between ${minValue} and ${maxValue}.`
      : `Value must be at least ${minValue}.`;
  }
  if (maxValue !== undefined && maxValue !== null && num > maxValue) {
    return minValue !== undefined && minValue !== null
      ? `Value must be between ${minValue} and ${maxValue}.`
      : `Value must be at most ${maxValue}.`;
  }
  return null;
}

export function getInvalidNumberRangeLabels(
  questionsToCheck: FormQuestion[],
  allQuestions: FormQuestion[],
  answers: Record<string, string | string[]>
): string[] {
  const invalid: string[] = [];

  for (const q of questionsToCheck) {
    if (q.type !== "NUMBER") continue;
    if (
      (q.minValue === undefined || q.minValue === null) &&
      (q.maxValue === undefined || q.maxValue === null)
    ) {
      continue;
    }
    if (!evaluateVisibility(q, allQuestions, answers)) continue;

    if (q.repeatByQuestionId) {
      const count = getRepeatCount(q, allQuestions, answers);
      for (let i = 0; i < count; i++) {
        const val = String(answers[`${q.id}__${i}`] ?? "").trim();
        if (val && getNumberRangeError(val, q.minValue, q.maxValue)) {
          invalid.push(`${q.text || "Number"} (#${i + 1})`);
        }
      }
    } else {
      const val = String(answers[q.id] ?? "").trim();
      if (val && getNumberRangeError(val, q.minValue, q.maxValue)) {
        invalid.push(q.text || "Number");
      }
    }
  }

  return invalid;
}

export function formatRepeatedAnswer(
  q: FormQuestion,
  answers: Record<string, string | string[]>
): string {
  const keys = Object.keys(answers)
    .filter((k) => k.startsWith(`${q.id}__`))
    .sort((a, b) => {
      const idxA = Number(a.split("__")[1] || 0);
      const idxB = Number(b.split("__")[1] || 0);
      return idxA - idxB;
    });

  if (keys.length === 0) return "";

  const parts = keys
    .map((k) => {
      const idx = Number(k.split("__")[1] || 0) + 1;
      const raw = answers[k];
      let display = "";
      if (q.type === "SINGLE_CHOICE") {
        display = (q.options || []).find((o) => o.id === raw)?.label || String(raw || "");
      } else if (q.type === "MULTIPLE_CHOICE" && Array.isArray(raw)) {
        display = raw
          .map((id) => (q.options || []).find((o) => o.id === id)?.label || id)
          .join(", ");
      } else {
        display = String(raw || "").trim();
      }
      return display ? `#${idx}: ${display}` : "";
    })
    .filter(Boolean);

  return parts.join(" | ");
}
