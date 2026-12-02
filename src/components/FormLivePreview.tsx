"use client";

import React, { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, CheckCircle2 } from "lucide-react";
import type { FormQuestion } from "./FormQuestionsSpreadsheet";

interface FormLivePreviewProps {
  title: string;
  description?: string;
  questions: FormQuestion[];
  answers?: Record<string, string | string[]>;
  onAnswerChange?: (qId: string, value: string | string[]) => void;
  readOnlyPreview?: boolean;
}

/**
 * Multi-page live form renderer with Page Break support and Progress Bar.
 */
export default function FormLivePreview({
  title,
  description,
  questions,
  answers = {},
  onAnswerChange,
  readOnlyPreview = false,
}: FormLivePreviewProps) {
  const [localAnswers, setLocalAnswers] = useState<Record<string, string | string[]>>({});
  const [currentPage, setCurrentPage] = useState(0);
  const [pageError, setPageError] = useState<string | null>(null);

  const activeAnswers = onAnswerChange ? answers : localAnswers;
  const setAnswer = (qId: string, val: string | string[]) => {
    setPageError(null);
    if (onAnswerChange) {
      onAnswerChange(qId, val);
    } else {
      setLocalAnswers((prev) => ({ ...prev, [qId]: val }));
    }
  };

  // Sort by sortOrder then split into pages at PAGE_BREAK
  const pages = useMemo(() => {
    const sorted = [...questions].sort(
      (a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0)
    );
    const result: FormQuestion[][] = [[]];
    for (const item of sorted) {
      if (item.type === "PAGE_BREAK") {
        if (result[result.length - 1].length > 0) {
          result.push([]);
        }
      } else {
        result[result.length - 1].push(item);
      }
    }
    return result.filter((p) => p.length > 0);
  }, [questions]);

  const totalPages = Math.max(1, pages.length);
  const safePage = Math.min(currentPage, totalPages - 1);
  const currentQuestions = pages[safePage] || [];
  const progressPct = Math.round(((safePage + 1) / totalPages) * 100);

  return (
    <div className="space-y-4">
      {/* Form Header & Live Progress Bar */}
      <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-[#293381] dark:text-white">
              {title || "Untitled Form"}
            </h3>
            {description && (
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {description}
              </p>
            )}
          </div>
          <span className="px-2.5 py-1 rounded-full bg-[#EBF7FF] text-[#293381] dark:bg-[#36B4FF]/15 dark:text-[#36B4FF] text-[11px] font-bold whitespace-nowrap">
            Page {safePage + 1} of {totalPages}
          </span>
        </div>

        {/* Progress Bar */}
        <div className="space-y-1">
          <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            <span>Progress</span>
            <span>{progressPct}%</span>
          </div>
          <div className="w-full h-2 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
            <div
              className="h-full bg-[#293381] dark:bg-[#36B4FF] transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>
      </div>

      {/* Questions on Current Page */}
      {currentQuestions.length === 0 ? (
        <div className="p-8 text-center text-xs text-slate-400 border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
          Add questions in the grid to preview them here.
        </div>
      ) : (
        <div className="space-y-3">
          {currentQuestions.map((q, idx) => {
            const validOptions = (q.options || []).filter((o) => o.label.trim().length > 0);
            return (
              <div
                key={q.id}
                className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-2.5"
              >
                <div className="text-xs font-bold text-slate-900 dark:text-white">
                  Q{idx + 1}. {q.text || "Untitled Question"}
                  {q.required && (
                    <span className="text-rose-500 ml-1" title="Required">
                      *
                    </span>
                  )}
                </div>

                {q.type === "TEXT" ? (
                  <input
                    type="text"
                    value={String(activeAnswers[q.id] || "")}
                    onChange={(e) => setAnswer(q.id, e.target.value)}
                    placeholder="Enter your answer..."
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-xs"
                  />
                ) : q.type === "NUMBER" ? (
                  <input
                    type="number"
                    inputMode="decimal"
                    value={String(activeAnswers[q.id] || "")}
                    onChange={(e) => setAnswer(q.id, e.target.value)}
                    placeholder="Enter a number..."
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-xs"
                  />
                ) : q.type === "DATE" ? (
                  <input
                    type="date"
                    value={String(activeAnswers[q.id] || "")}
                    onChange={(e) => setAnswer(q.id, e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-xs"
                  />
                ) : q.type === "SINGLE_CHOICE" ? (
                  <div className="space-y-1.5">
                    {validOptions.map((opt) => (
                      <label
                        key={opt.id}
                        className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer"
                      >
                        <input
                          type="radio"
                          name={`preview-${q.id}`}
                          checked={activeAnswers[q.id] === opt.id}
                          onChange={() => setAnswer(q.id, opt.id)}
                        />
                        <span>{opt.label}</span>
                      </label>
                    ))}
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    {validOptions.map((opt) => {
                      const arr = Array.isArray(activeAnswers[q.id])
                        ? (activeAnswers[q.id] as string[])
                        : [];
                      return (
                        <label
                          key={opt.id}
                          className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer"
                        >
                          <input
                            type="checkbox"
                            checked={arr.includes(opt.id)}
                            onChange={(e) => {
                              const next = e.target.checked
                                ? [...arr, opt.id]
                                : arr.filter((id) => id !== opt.id);
                              setAnswer(q.id, next);
                            }}
                          />
                          <span>{opt.label}</span>
                        </label>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {pageError && (
        <div className="p-2.5 rounded-lg bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300 font-medium">
          {pageError}
        </div>
      )}

      {/* Pagination Controls */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between pt-2">
          <button
            type="button"
            disabled={safePage === 0}
            onClick={() => {
              setPageError(null);
              setCurrentPage((p) => Math.max(0, p - 1));
            }}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold disabled:opacity-40"
          >
            <ChevronLeft className="w-3.5 h-3.5" /> Previous
          </button>

          {safePage < totalPages - 1 ? (
            <button
              type="button"
              onClick={() => {
                if (!readOnlyPreview) {
                  const missing = currentQuestions.filter((q) => {
                    if (!q.required) return false;
                    const ans = activeAnswers[q.id];
                    if (Array.isArray(ans)) return ans.length === 0;
                    return String(ans ?? "").trim().length === 0;
                  });
                  if (missing.length > 0) {
                    setPageError(
                      `Please answer all required questions before continuing: ${missing
                        .map((q) => q.text || "Untitled Question")
                        .join(", ")}`
                    );
                    return;
                  }
                }
                setPageError(null);
                setCurrentPage((p) => Math.min(totalPages - 1, p + 1));
              }}
              className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-lg bg-[#293381] text-white text-xs font-semibold"
            >
              Next <ChevronRight className="w-3.5 h-3.5" />
            </button>
          ) : readOnlyPreview ? (
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
              <CheckCircle2 className="w-4 h-4" /> End of Form Preview
            </span>
          ) : null}
        </div>
      )}
    </div>
  );
}
