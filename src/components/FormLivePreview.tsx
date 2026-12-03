"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, ChevronLeft, ChevronRight, CheckCircle2, LayoutGrid, Search, X } from "lucide-react";
import type { FormOption, FormQuestion } from "./FormQuestionsSpreadsheet";
import {
  evaluateVisibility,
  getInvalidEmailLabels,
  getInvalidNumberRangeLabels,
  getMissingRequiredLabels,
  getNumberRangeError,
  getRepeatCount,
  isValidEmailValue,
} from "@/lib/forms/logic";

function SearchableChoiceDropdown({
  options,
  multiple,
  value,
  onChange,
}: {
  options: FormOption[];
  multiple: boolean;
  value: string | string[] | undefined;
  onChange: (next: string | string[]) => void;
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDocClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, [open]);

  const selectedIds = multiple
    ? Array.isArray(value)
      ? value
      : []
    : typeof value === "string" && value
    ? [value]
    : [];

  const selectedLabels = options
    .filter((o) => selectedIds.includes(o.id))
    .map((o) => o.label);

  const filteredOptions = options.filter((o) =>
    o.label.toLowerCase().includes(search.trim().toLowerCase())
  );

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="w-full flex items-center justify-between gap-2 px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-xs text-left text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-[#36B4FF]"
      >
        <span className="truncate">
          {selectedLabels.length === 0
            ? multiple
              ? "Select options..."
              : "Select an option..."
            : multiple
            ? `${selectedLabels.length} selected: ${selectedLabels.join(", ")}`
            : selectedLabels[0]}
        </span>
        <ChevronDown className={`w-4 h-4 text-slate-400 shrink-0 transition ${open ? "rotate-180" : ""}`} />
      </button>

      {open && (
        <div className="absolute left-0 right-0 mt-1 z-30 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-xl overflow-hidden">
          <div className="p-2 border-b border-slate-100 dark:border-slate-800 flex items-center gap-1.5">
            <Search className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search options..."
              className="flex-1 bg-transparent text-xs text-slate-800 dark:text-slate-100 focus:outline-none"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch("")}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="max-h-56 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/60">
            {filteredOptions.length === 0 ? (
              <div className="p-3 text-center text-[11px] text-slate-400">
                No matching options
              </div>
            ) : (
              filteredOptions.map((opt) => {
                const isSelected = selectedIds.includes(opt.id);
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      if (multiple) {
                        const next = isSelected
                          ? selectedIds.filter((id) => id !== opt.id)
                          : [...selectedIds, opt.id];
                        onChange(next);
                      } else {
                        onChange(opt.id);
                        setOpen(false);
                      }
                    }}
                    className={`w-full flex items-center gap-2 px-3 py-2 text-left text-xs transition ${
                      isSelected
                        ? "bg-[#EBF7FF] dark:bg-[#36B4FF]/15 text-[#293381] dark:text-[#36B4FF] font-semibold"
                        : "text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                    }`}
                  >
                    {multiple ? (
                      <input
                        type="checkbox"
                        readOnly
                        checked={isSelected}
                        className="accent-[#293381] pointer-events-none"
                      />
                    ) : (
                      <input
                        type="radio"
                        readOnly
                        checked={isSelected}
                        className="accent-[#293381] pointer-events-none"
                      />
                    )}
                    <span className="truncate">{opt.label}</span>
                  </button>
                );
              })
            )}
          </div>

          {multiple && (
            <div className="p-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50/70 dark:bg-slate-800/50">
              <button
                type="button"
                onClick={() => onChange([])}
                className="text-[11px] font-semibold text-slate-500 hover:text-rose-600"
              >
                Clear all
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="px-2.5 py-1 rounded-md bg-[#293381] text-white text-[11px] font-semibold"
              >
                Done
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

interface FormLivePreviewProps {
  title: string;
  description?: string;
  questions: FormQuestion[];
  answers?: Record<string, string | string[]>;
  onAnswerChange?: (qId: string, value: string | string[]) => void;
  readOnlyPreview?: boolean;
  columns?: 1 | 2 | 3;
  onColumnsChange?: (cols: 1 | 2 | 3) => void;
  pageLayouts?: Record<number, 1 | 2 | 3>;
  onPageLayoutChange?: (pageIdx: number, cols: 1 | 2 | 3) => void;
  onQuestionWidthToggle?: (qId: string, nextSpan: "auto" | "full") => void;
  showLayoutSelector?: boolean;
  submitAction?: React.ReactNode;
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
  columns,
  onColumnsChange,
  pageLayouts,
  onPageLayoutChange,
  onQuestionWidthToggle,
  showLayoutSelector = true,
  submitAction,
}: FormLivePreviewProps) {
  const [localAnswers, setLocalAnswers] = useState<Record<string, string | string[]>>({});
  const [currentPage, setCurrentPage] = useState(0);
  const [pageError, setPageError] = useState<string | null>(null);
  const [localCols, setLocalCols] = useState<1 | 2 | 3>(1);
  const [localPageLayouts, setLocalPageLayouts] = useState<Record<number, 1 | 2 | 3>>({});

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

  const gridCols =
    pageLayouts?.[safePage] ??
    localPageLayouts[safePage] ??
    columns ??
    localCols;

  const setGridCols = (cols: 1 | 2 | 3) => {
    setLocalCols(cols);
    setLocalPageLayouts((prev) => ({ ...prev, [safePage]: cols }));
    onColumnsChange?.(cols);
    onPageLayoutChange?.(safePage, cols);
  };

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
          <div className="flex flex-wrap items-center gap-2">
            {showLayoutSelector && (
              <div className="inline-flex items-center gap-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg p-0.5 text-[11px]">
                <span className="inline-flex items-center gap-1 px-1.5 text-slate-500 dark:text-slate-400 font-semibold">
                  <LayoutGrid className="w-3 h-3" />
                  {totalPages > 1 ? `Page ${safePage + 1} Grid` : "Grid"}
                </span>
                {([1, 2, 3] as const).map((cols) => (
                  <button
                    key={cols}
                    type="button"
                    onClick={() => setGridCols(cols)}
                    title={`${cols} Column${cols > 1 ? "s" : ""}`}
                    className={`px-2 py-0.5 rounded-md font-bold transition ${
                      gridCols === cols
                        ? "bg-[#293381] text-white dark:bg-[#36B4FF] dark:text-slate-950"
                        : "text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                    }`}
                  >
                    {cols}
                  </button>
                ))}
              </div>
            )}
            <span className="px-2.5 py-1 rounded-full bg-[#EBF7FF] text-[#293381] dark:bg-[#36B4FF]/15 dark:text-[#36B4FF] text-[11px] font-bold whitespace-nowrap">
              Page {safePage + 1} of {totalPages}
            </span>
          </div>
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
      ) : (() => {
        const visibleQuestions = currentQuestions.filter((q) =>
          readOnlyPreview ? true : evaluateVisibility(q, questions, activeAnswers)
        );

        const gridClass =
          gridCols === 1
            ? "grid grid-cols-1 gap-3"
            : gridCols === 2
            ? "grid grid-cols-1 md:grid-cols-2 gap-3"
            : "grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3";

        const renderFieldInput = (q: FormQuestion, answerKey: string) => {
          const validOptions = (q.options || []).filter((o) => o.label.trim().length > 0);
          if (q.type === "TEXT") {
            return (
              <input
                type="text"
                value={String(activeAnswers[answerKey] || "")}
                onChange={(e) => setAnswer(answerKey, e.target.value)}
                placeholder="Enter your answer..."
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-xs"
              />
            );
          }
          if (q.type === "EMAIL") {
            const emailVal = String(activeAnswers[answerKey] || "");
            const hasEmailError = emailVal.trim().length > 0 && !isValidEmailValue(emailVal);
            return (
              <div className="space-y-1">
                <input
                  type="email"
                  inputMode="email"
                  value={emailVal}
                  onChange={(e) => setAnswer(answerKey, e.target.value)}
                  placeholder="you@example.com"
                  className={`w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border rounded-lg text-xs ${
                    hasEmailError
                      ? "border-rose-400 focus:ring-1 focus:ring-rose-500"
                      : "border-slate-300 dark:border-slate-700"
                  }`}
                />
                {hasEmailError && (
                  <p className="text-[11px] text-rose-600 dark:text-rose-400">
                    Please enter a valid email address (must include &ldquo;@&rdquo; and &ldquo;.&rdquo;).
                  </p>
                )}
              </div>
            );
          }
          if (q.type === "NUMBER") {
            const numVal = String(activeAnswers[answerKey] || "");
            const rangeErr = getNumberRangeError(numVal, q.minValue, q.maxValue);
            return (
              <div className="space-y-1">
                <input
                  type="number"
                  inputMode="decimal"
                  min={q.minValue}
                  max={q.maxValue}
                  value={numVal}
                  onChange={(e) => setAnswer(answerKey, e.target.value)}
                  placeholder="Enter a number..."
                  className={`w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border rounded-lg text-xs ${
                    rangeErr
                      ? "border-rose-400 focus:ring-1 focus:ring-rose-500"
                      : "border-slate-300 dark:border-slate-700"
                  }`}
                />
                {rangeErr && (
                  <p className="text-[11px] text-rose-600 dark:text-rose-400">
                    {rangeErr}
                  </p>
                )}
              </div>
            );
          }
          if (q.type === "DATE") {
            return (
              <input
                type="date"
                value={String(activeAnswers[answerKey] || "")}
                onChange={(e) => setAnswer(answerKey, e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-xs"
              />
            );
          }
          if (q.type === "SINGLE_CHOICE") {
            return q.dropdown ? (
              <SearchableChoiceDropdown
                options={validOptions}
                multiple={false}
                value={activeAnswers[answerKey]}
                onChange={(val) => setAnswer(answerKey, val)}
              />
            ) : (
              <div className="space-y-1.5">
                {validOptions.map((opt) => (
                  <label
                    key={opt.id}
                    className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer"
                  >
                    <input
                      type="radio"
                      name={`preview-${answerKey}`}
                      checked={activeAnswers[answerKey] === opt.id}
                      onChange={() => setAnswer(answerKey, opt.id)}
                    />
                    <span>{opt.label}</span>
                  </label>
                ))}
              </div>
            );
          }
          return q.dropdown ? (
            <SearchableChoiceDropdown
              options={validOptions}
              multiple={true}
              value={activeAnswers[answerKey]}
              onChange={(val) => setAnswer(answerKey, val)}
            />
          ) : (
            <div className="space-y-1.5">
              {validOptions.map((opt) => {
                const arr = Array.isArray(activeAnswers[answerKey])
                  ? (activeAnswers[answerKey] as string[])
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
                        setAnswer(answerKey, next);
                      }}
                    />
                    <span>{opt.label}</span>
                  </label>
                );
              })}
            </div>
          );
        };

        // Group consecutive fields that share the same repeatByQuestionId
        type RenderBlock =
          | { kind: "single"; q: FormQuestion }
          | { kind: "repeat"; controllerId: string; fields: FormQuestion[] };

        const blocks: RenderBlock[] = [];
        for (const q of visibleQuestions) {
          if (q.repeatByQuestionId) {
            const last = blocks[blocks.length - 1];
            if (last && last.kind === "repeat" && last.controllerId === q.repeatByQuestionId) {
              last.fields.push(q);
            } else {
              blocks.push({ kind: "repeat", controllerId: q.repeatByQuestionId, fields: [q] });
            }
          } else {
            blocks.push({ kind: "single", q });
          }
        }

        let runningNumber = 0;

        return (
          <div className={gridClass}>
            {blocks.map((block, bIdx) => {
              if (block.kind === "repeat") {
                const controllerQ = questions.find((item) => item.id === block.controllerId);
                const count = readOnlyPreview
                  ? Math.max(1, getRepeatCount(block.fields[0], questions, activeAnswers))
                  : getRepeatCount(block.fields[0], questions, activeAnswers);
                if (count === 0) return null;

                return (
                  <div key={`repeat-${block.controllerId}-${bIdx}`} className="col-span-full space-y-3">
                    {Array.from({ length: count }, (_, instanceIdx) => (
                      <div
                        key={`inst-${instanceIdx}`}
                        className="p-4 rounded-xl border border-[#36B4FF]/40 bg-[#EBF7FF]/20 dark:bg-slate-900/70 space-y-3"
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-[#293381] dark:text-[#36B4FF]">
                            {controllerQ?.text ? `${controllerQ.text} — #${instanceIdx + 1}` : `Entry #${instanceIdx + 1}`}
                          </span>
                        </div>
                        <div className={gridClass}>
                          {block.fields.map((field) => (
                            <div
                              key={`${field.id}__${instanceIdx}`}
                              className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-2"
                            >
                              <div className="text-xs font-bold text-slate-900 dark:text-white">
                                {field.text || "Untitled Field"}
                                {field.required && (
                                  <span className="text-rose-500 ml-1" title="Required">
                                    *
                                  </span>
                                )}
                              </div>
                              {renderFieldInput(field, `${field.id}__${instanceIdx}`)}
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                );
              }

              const q = block.q;
              if (q.type === "BREAK") {
                return (
                  <hr
                    key={q.id}
                    className="col-span-full border-t border-slate-200 dark:border-slate-700 my-2"
                  />
                );
              }
              if (q.type === "HEADING") {
                return (
                  <div key={q.id} className="col-span-full pt-2 pb-0.5">
                    <h4 className="text-sm font-bold text-[#293381] dark:text-[#36B4FF]">
                      {q.text || "Section Heading"}
                    </h4>
                  </div>
                );
              }
              if (q.type === "TEXT_BLOCK") {
                return (
                  <div
                    key={q.id}
                    className="col-span-full py-1 text-xs sm:text-sm text-slate-700 dark:text-slate-200 leading-relaxed whitespace-pre-line"
                  >
                    {q.text || ""}
                  </div>
                );
              }

              runningNumber += 1;
              const isFullWidth = q.colSpan === "full";
              return (
                <div
                  key={q.id}
                  className={`p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-2.5 ${
                    isFullWidth ? "col-span-full" : ""
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="text-xs font-bold text-slate-900 dark:text-white">
                      Q{runningNumber}. {q.text || "Untitled Question"}
                      {q.required && (
                        <span className="text-rose-500 ml-1" title="Required">
                          *
                        </span>
                      )}
                    </div>
                    {readOnlyPreview && onQuestionWidthToggle && gridCols > 1 && (
                      <button
                        type="button"
                        onClick={() =>
                          onQuestionWidthToggle(q.id, isFullWidth ? "auto" : "full")
                        }
                        title="Toggle question width between 1 column and full row width"
                        className={`px-1.5 py-0.5 rounded text-[10px] font-semibold border shrink-0 transition ${
                          isFullWidth
                            ? "bg-[#EBF7FF] text-[#293381] border-[#36B4FF]/40 dark:bg-[#36B4FF]/20 dark:text-[#36B4FF]"
                            : "bg-slate-50 text-slate-500 border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700"
                        }`}
                      >
                        {isFullWidth ? "Full Row" : "1 Col"}
                      </button>
                    )}
                  </div>
                  {renderFieldInput(q, q.id)}
                </div>
              );
            })}
          </div>
        );
      })()}

      {pageError && (
        <div className="p-2.5 rounded-lg bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300 font-medium">
          {pageError}
        </div>
      )}

      {/* Pagination Controls */}
      {totalPages > 1 ? (
        <div className="flex items-center justify-between pt-3 border-t border-slate-200 dark:border-slate-800">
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
                  const missing = getMissingRequiredLabels(
                    currentQuestions,
                    questions,
                    activeAnswers
                  );
                  if (missing.length > 0) {
                    setPageError(
                      `Please answer all required questions before continuing: ${missing.join(", ")}`
                    );
                    return;
                  }
                  const invalidEmails = getInvalidEmailLabels(
                    currentQuestions,
                    questions,
                    activeAnswers
                  );
                  if (invalidEmails.length > 0) {
                    setPageError(
                      `Please enter a valid email address (must contain "@" and ".") for: ${invalidEmails.join(", ")}`
                    );
                    return;
                  }
                  const invalidNumbers = getInvalidNumberRangeLabels(
                    currentQuestions,
                    questions,
                    activeAnswers
                  );
                  if (invalidNumbers.length > 0) {
                    setPageError(
                      `Please enter a number within the allowed range for: ${invalidNumbers.join(", ")}`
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
          ) : submitAction ? (
            submitAction
          ) : readOnlyPreview ? (
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
              <CheckCircle2 className="w-4 h-4" /> End of Form Preview
            </span>
          ) : null}
        </div>
      ) : submitAction ? (
        <div className="flex justify-end pt-3 border-t border-slate-200 dark:border-slate-800">
          {submitAction}
        </div>
      ) : null}
    </div>
  );
}
