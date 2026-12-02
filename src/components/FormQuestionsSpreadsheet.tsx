"use client";

import React, { useState } from "react";
import { createPortal } from "react-dom";
import { Plus, Split, Trash2, Columns, Copy, Check, GripVertical, Eraser, AlertTriangle, HelpCircle } from "lucide-react";

function ColumnTooltip({ text }: { text: string }) {
  const [coords, setCoords] = useState<{ top: number; left: number } | null>(null);

  const handleMouseEnter = (e: React.MouseEvent<HTMLSpanElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const tooltipWidth = 224;
    const left = Math.min(
      Math.max(12, rect.left),
      window.innerWidth - tooltipWidth - 16
    );
    setCoords({ top: rect.bottom + 6, left });
  };

  return (
    <span
      className="inline-flex items-center ml-1 align-middle"
      onMouseEnter={handleMouseEnter}
      onMouseLeave={() => setCoords(null)}
    >
      <HelpCircle className="w-3.5 h-3.5 text-[#36B4FF] cursor-help shrink-0" />
      {coords &&
        typeof document !== "undefined" &&
        createPortal(
          <span
            style={{
              position: "fixed",
              top: coords.top,
              left: coords.left,
              width: 224,
              backgroundColor: "#0F172A",
              color: "#FFFFFF",
              zIndex: 99999,
            }}
            className="pointer-events-none p-2 rounded-lg text-[11px] font-normal shadow-xl leading-snug border border-slate-700 whitespace-normal text-left"
          >
            {text}
          </span>,
          document.body
        )}
    </span>
  );
}

export type QuestionType =
  | "SINGLE_CHOICE"
  | "MULTIPLE_CHOICE"
  | "TEXT"
  | "NUMBER"
  | "DATE"
  | "PAGE_BREAK";

export interface FormOption {
  id: string;
  label: string;
  score: number;
}

export interface FormQuestion {
  id: string;
  sortOrder?: number;
  text: string;
  type: QuestionType;
  required?: boolean;
  options: FormOption[];
}

interface FormQuestionsSpreadsheetProps {
  questions: FormQuestion[];
  onChange: (next: FormQuestion[]) => void;
  scoringEnabled: boolean;
}

function makeId(prefix: string) {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}`;
}

/**
 * Handsontable-inspired spreadsheet grid for authoring form questions, options,
 * option scores, and page breaks without word wrapping.
 */
export default function FormQuestionsSpreadsheet({
  questions,
  onChange,
  scoringEnabled,
}: FormQuestionsSpreadsheetProps) {
  const maxOptionsCount = Math.max(
    2,
    ...questions
      .filter((q) => q.type !== "PAGE_BREAK")
      .map((q) => q.options?.length || 0)
  );

  const [optionHeaders, setOptionHeaders] = useState<string[]>(() =>
    Array.from({ length: maxOptionsCount }, (_, i) => `Option ${i + 1}`)
  );
  const [copiedGrid, setCopiedGrid] = useState(false);
  const [draggedRowIdx, setDraggedRowIdx] = useState<number | null>(null);
  const [dragOverRowIdx, setDragOverRowIdx] = useState<number | null>(null);
  const [showClearWarning, setShowClearWarning] = useState(false);
  const [pendingDeleteOptionColIdx, setPendingDeleteOptionColIdx] = useState<number | null>(null);

  // Ensure optionHeaders grows if loaded form has more options
  if (optionHeaders.length < maxOptionsCount) {
    const next = [...optionHeaders];
    for (let i = optionHeaders.length; i < maxOptionsCount; i++) {
      next.push(`Option ${i + 1}`);
    }
    setOptionHeaders(next);
  }

  const handleAddOptionColumn = () => {
    const nextIdx = optionHeaders.length + 1;
    setOptionHeaders((prev) => [...prev, `Option ${nextIdx}`]);
    onChange(
      questions.map((q) => {
        if (q.type === "PAGE_BREAK") return q;
        const opts = [...(q.options || [])];
        while (opts.length < nextIdx) {
          opts.push({ id: makeId("opt"), label: "", score: 0 });
        }
        return { ...q, options: opts };
      })
    );
  };

  const handleAddQuestion = () => {
    const nextOrder = questions.length + 1;
    onChange([
      ...questions,
      {
        id: makeId("q"),
        sortOrder: nextOrder,
        text: "",
        type: "SINGLE_CHOICE",
        options: Array.from({ length: optionHeaders.length }, () => ({
          id: makeId("opt"),
          label: "",
          score: 0,
        })),
      },
    ]);
  };

  const handleAddPageBreak = () => {
    const nextOrder = questions.length + 1;
    onChange([
      ...questions,
      {
        id: makeId("pb"),
        sortOrder: nextOrder,
        text: "--- PAGE BREAK ---",
        type: "PAGE_BREAK",
        options: [],
      },
    ]);
  };

  const updateQuestion = (qId: string, patch: Partial<FormQuestion>) => {
    onChange(questions.map((q) => (q.id === qId ? { ...q, ...patch } : q)));
  };

  const updateOption = (qId: string, optIndex: number, patch: Partial<FormOption>) => {
    onChange(
      questions.map((q) => {
        if (q.id !== qId) return q;
        const opts = [...(q.options || [])];
        while (opts.length <= optIndex) {
          opts.push({ id: makeId("opt"), label: "", score: 0 });
        }
        opts[optIndex] = { ...opts[optIndex], ...patch };
        return { ...q, options: opts };
      })
    );
  };

  const removeRow = (qId: string) => {
    onChange(
      questions
        .filter((q) => q.id !== qId)
        .map((q, idx) => ({ ...q, sortOrder: idx + 1 }))
    );
  };

  const handleDropRow = (targetIdx: number) => {
    if (draggedRowIdx === null || draggedRowIdx === targetIdx) {
      setDraggedRowIdx(null);
      setDragOverRowIdx(null);
      return;
    }
    const next = [...questions];
    const [moved] = next.splice(draggedRowIdx, 1);
    next.splice(targetIdx, 0, moved);
    onChange(next.map((q, idx) => ({ ...q, sortOrder: idx + 1 })));
    setDraggedRowIdx(null);
    setDragOverRowIdx(null);
  };

  const normalizeType = (raw: string): QuestionType => {
    const v = raw.trim().toLowerCase();
    if (v.includes("page")) return "PAGE_BREAK";
    if (v.includes("multi")) return "MULTIPLE_CHOICE";
    if (v === "number" || v.includes("numeric")) return "NUMBER";
    if (v === "date") return "DATE";
    if (v === "text" || v.includes("short")) return "TEXT";
    return "SINGLE_CHOICE";
  };

  const handleCellPaste = (
    e: React.ClipboardEvent<HTMLInputElement | HTMLSelectElement>,
    startRowIdx: number,
    startColIdx: number
  ) => {
    const text = e.clipboardData.getData("text/plain");
    if (!text || (!text.includes("\t") && !text.includes("\n"))) {
      return; // Single value paste: let browser handle normally
    }

    e.preventDefault();
    const lines = text
      .replace(/\r\n/g, "\n")
      .split("\n")
      .filter((line, idx, arr) => idx < arr.length - 1 || line.length > 0);
    if (lines.length === 0) return;

    const matrix = lines.map((line) => line.split("\t").map((cell) => cell.trim()));

    // Determine if we need more option columns
    let neededOptionCols = optionHeaders.length;
    for (const row of matrix) {
      const maxCol = startColIdx + row.length - 1;
      if (!scoringEnabled && maxCol >= 2) {
        neededOptionCols = Math.max(neededOptionCols, maxCol - 1);
      } else if (scoringEnabled && maxCol >= 2) {
        // Columns 2..(2+N-1) are Options, (2+N)..(2+2N-1) are Scores
        const span = maxCol - 1;
        if (span > optionHeaders.length * 2) {
          neededOptionCols = Math.max(neededOptionCols, Math.ceil(span / 2));
        }
      }
    }

    if (neededOptionCols > optionHeaders.length) {
      const nextHeaders = [...optionHeaders];
      for (let i = optionHeaders.length; i < neededOptionCols; i++) {
        nextHeaders.push(`Option ${i + 1}`);
      }
      setOptionHeaders(nextHeaders);
    }

    const nextQuestions: FormQuestion[] = questions.map((q) => ({
      ...q,
      options: (q.options || []).map((o) => ({ ...o })),
    }));

    while (nextQuestions.length < startRowIdx + matrix.length) {
      const idx = nextQuestions.length;
      nextQuestions.push({
        id: makeId("q"),
        sortOrder: idx + 1,
        text: "",
        type: "SINGLE_CHOICE",
        options: Array.from({ length: neededOptionCols }, () => ({
          id: makeId("opt"),
          label: "",
          score: 0,
        })),
      });
    }

    for (let r = 0; r < matrix.length; r++) {
      const targetRow = nextQuestions[startRowIdx + r];
      while (targetRow.options.length < neededOptionCols) {
        targetRow.options.push({ id: makeId("opt"), label: "", score: 0 });
      }

      const cells = matrix[r];
      for (let c = 0; c < cells.length; c++) {
        const colIdx = startColIdx + c;
        const val = cells[c];

        if (colIdx === 0) {
          targetRow.text = val;
        } else if (colIdx === 1) {
          targetRow.type = normalizeType(val);
        } else if (colIdx >= 2 && colIdx < 2 + neededOptionCols) {
          const optIdx = colIdx - 2;
          targetRow.options[optIdx].label = val;
        } else if (scoringEnabled && colIdx >= 2 + neededOptionCols) {
          const scoreIdx = colIdx - (2 + neededOptionCols);
          if (scoreIdx < neededOptionCols) {
            targetRow.options[scoreIdx].score = Number(val) || 0;
          }
        }
      }
    }

    onChange(nextQuestions.map((q, idx) => ({ ...q, sortOrder: idx + 1 })));
  };

  const handleCopyGrid = async () => {
    const headerCols = [
      "Questions",
      "Type",
      ...optionHeaders,
      ...(scoringEnabled ? optionHeaders.map((h, i) => `${h || `Option ${i + 1}`} Score`) : []),
    ];

    const bodyLines = questions.map((q) => {
      if (q.type === "PAGE_BREAK") {
        return ["--- PAGE BREAK ---", "PAGE_BREAK"].join("\t");
      }
      const optLabels = optionHeaders.map((_, i) => q.options?.[i]?.label || "");
      const optScores = scoringEnabled
        ? optionHeaders.map((_, i) => String(q.options?.[i]?.score ?? 0))
        : [];
      return [q.text, q.type, ...optLabels, ...optScores].join("\t");
    });

    const tsv = [headerCols.join("\t"), ...bodyLines].join("\n");
    try {
      await navigator.clipboard.writeText(tsv);
      setCopiedGrid(true);
      setTimeout(() => setCopiedGrid(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleClearAll = () => {
    setOptionHeaders(["Option 1", "Option 2"]);
    onChange([
      {
        id: makeId("q"),
        sortOrder: 1,
        text: "",
        type: "SINGLE_CHOICE",
        options: [
          { id: makeId("opt"), label: "", score: 0 },
          { id: makeId("opt"), label: "", score: 0 },
        ],
      },
    ]);
    setShowClearWarning(false);
  };

  const handleConfirmDeleteOptionColumn = () => {
    if (pendingDeleteOptionColIdx === null) return;
    const colIdx = pendingDeleteOptionColIdx;
    setOptionHeaders((prev) => prev.filter((_, i) => i !== colIdx));
    onChange(
      questions.map((q) => {
        if (q.type === "PAGE_BREAK") return q;
        return {
          ...q,
          options: (q.options || []).filter((_, i) => i !== colIdx),
        };
      })
    );
    setPendingDeleteOptionColIdx(null);
  };

  return (
    <div className="space-y-2.5">
      {/* Spreadsheet Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
          Questions &amp; Options Grid ({questions.filter((q) => q.type !== "PAGE_BREAK").length} Questions)
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void handleCopyGrid()}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-200 border border-slate-300 dark:border-slate-700 text-xs font-semibold transition"
            title="Copy grid to paste into Excel"
          >
            {copiedGrid ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
            {copiedGrid ? "Copied!" : "Copy Grid"}
          </button>
          <button
            type="button"
            onClick={handleAddQuestion}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#293381] hover:bg-[#1F2664] text-white text-xs font-semibold transition shadow-xs"
          >
            <Plus className="w-3.5 h-3.5" /> Add Question
          </button>
          <button
            type="button"
            onClick={handleAddOptionColumn}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#EBF7FF] hover:bg-[#D6EEFF] text-[#293381] dark:bg-[#36B4FF]/15 dark:text-[#36B4FF] border border-[#36B4FF]/30 text-xs font-semibold transition"
          >
            <Columns className="w-3.5 h-3.5" /> Add Option Column
          </button>
          <button
            type="button"
            onClick={handleAddPageBreak}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300 border border-amber-200 dark:border-amber-800 text-xs font-semibold transition"
          >
            <Split className="w-3.5 h-3.5" /> Add Page Break
          </button>
          <button
            type="button"
            onClick={() => setShowClearWarning(true)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300 border border-rose-200 dark:border-rose-800 text-xs font-semibold transition"
            title="Clear all questions, options, and scores"
          >
            <Eraser className="w-3.5 h-3.5" /> Clear All
          </button>
        </div>
      </div>

      {/* Clear All Data Warning Confirmation */}
      {showClearWarning && (
        <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-300 dark:border-rose-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs text-rose-800 dark:text-rose-200 font-semibold">
            <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
            <span>
              Warning: You are clearing all data (all questions, options, page breaks, and scores). This cannot be undone.
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setShowClearWarning(false)}
              className="px-3 py-1 rounded-lg border border-rose-300 dark:border-rose-700 text-xs font-semibold text-rose-700 dark:text-rose-200 hover:bg-rose-100 dark:hover:bg-rose-900/40 transition"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleClearAll}
              className="px-3 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold transition shadow-xs"
            >
              Yes, Clear All Data
            </button>
          </div>
        </div>
      )}

      {/* Delete Option Column Warning Confirmation */}
      {pendingDeleteOptionColIdx !== null && (
        <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs text-amber-900 dark:text-amber-200 font-semibold">
            <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
            <span>
              Warning: You are deleting column &ldquo;{optionHeaders[pendingDeleteOptionColIdx] || `Option ${pendingDeleteOptionColIdx + 1}`}&rdquo;
              {scoringEnabled ? " and its Score column" : ""} across all questions. This cannot be undone.
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setPendingDeleteOptionColIdx(null)}
              className="px-3 py-1 rounded-lg border border-amber-300 dark:border-amber-700 text-xs font-semibold text-amber-800 dark:text-amber-200 hover:bg-amber-100 dark:hover:bg-amber-900/40 transition"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleConfirmDeleteOptionColumn}
              className="px-3 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold transition shadow-xs"
            >
              Yes, Delete Column
            </button>
          </div>
        </div>
      )}

      {/* Spreadsheet Table Container (Scrollable X & Y, No Word Wrap) */}
      {scoringEnabled &&
        questions.some(
          (q) =>
            q.type !== "PAGE_BREAK" &&
            q.type !== "TEXT" &&
            q.type !== "NUMBER" &&
            q.type !== "DATE" &&
            (q.options || []).some((o) => !o.label.trim() && Number(o.score || 0) !== 0)
        ) && (
          <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-300 dark:border-rose-800 flex items-center gap-2 text-xs text-rose-700 dark:text-rose-200 font-semibold">
            <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>
              Error: A score is entered for a blank option. Leave score as 0 for blank options, or enter option text.
            </span>
          </div>
        )}
      <div className="border border-slate-300 dark:border-slate-700 rounded-xl overflow-auto max-h-[420px] bg-white dark:bg-slate-900 shadow-xs">
        <table className="border-collapse text-xs whitespace-nowrap w-max min-w-full">
          <thead className="sticky top-0 z-20 bg-slate-100 dark:bg-slate-800 border-b border-slate-300 dark:border-slate-700">
            <tr>
              <th className="py-2 px-2.5 border-r border-slate-300 dark:border-slate-700 text-center font-bold text-slate-500 w-16">
                <span className="inline-flex items-center">
                  Move
                  <ColumnTooltip text="Drag and drop rows using the grip handle to reorder questions or page breaks." />
                </span>
              </th>
              <th className="py-2 px-3 border-r border-slate-300 dark:border-slate-700 text-left font-bold text-slate-700 dark:text-slate-200 min-w-[280px]">
                <span className="inline-flex items-center">
                  Questions
                  <ColumnTooltip text="Enter the question prompt. You can also paste multiple rows directly from Excel or Google Sheets." />
                </span>
              </th>
              <th className="py-2 px-3 border-r border-slate-300 dark:border-slate-700 text-left font-bold text-slate-700 dark:text-slate-200 w-36">
                <span className="inline-flex items-center">
                  Type
                  <ColumnTooltip text="Choose Single Choice, Multiple Choice, Text, Number (numbers only), or Date (date picker)." />
                </span>
              </th>
              <th className="py-2 px-2.5 border-r border-slate-300 dark:border-slate-700 text-center font-bold text-slate-700 dark:text-slate-200 w-24">
                <span className="inline-flex items-center">
                  Required
                  <ColumnTooltip text="Mark this question as mandatory so respondents must answer it before submitting." />
                </span>
              </th>
              {optionHeaders.map((header, idx) => (
                <th
                  key={`opt-h-${idx}`}
                  className="py-1.5 px-2 border-r border-slate-300 dark:border-slate-700 text-left font-bold text-slate-700 dark:text-slate-200 min-w-[180px]"
                >
                  <div className="flex items-center gap-1">
                    <input
                      type="text"
                      value={header}
                      onChange={(e) => {
                        const val = e.target.value;
                        setOptionHeaders((prev) => prev.map((h, i) => (i === idx ? val : h)));
                      }}
                      title="Click to rename column header"
                      className="flex-1 min-w-0 bg-transparent font-bold text-xs text-slate-700 dark:text-slate-200 focus:outline-none focus:bg-white dark:focus:bg-slate-900 px-1 py-0.5 rounded"
                    />
                    <ColumnTooltip text="Answer choice text. Click the header to rename, or click the trash icon to delete this option column." />
                    {optionHeaders.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setPendingDeleteOptionColIdx(idx)}
                        title={`Delete ${header || `Option ${idx + 1}`} column`}
                        className="p-1 rounded text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </th>
              ))}
              {scoringEnabled &&
                optionHeaders.map((header, idx) => (
                  <th
                    key={`score-h-${idx}`}
                    className="py-2 px-3 border-r border-slate-300 dark:border-slate-700 text-left font-bold text-[#293381] dark:text-[#36B4FF] bg-[#EBF7FF]/60 dark:bg-[#36B4FF]/10 min-w-[140px]"
                  >
                    <span className="inline-flex items-center">
                      {header || `Option ${idx + 1}`} Score
                      <ColumnTooltip text="Points awarded when a user selects this option. Set higher points on correct answers." />
                    </span>
                  </th>
                ))}
              <th className="py-2 px-2.5 text-center font-bold text-slate-500 w-14">
                <span className="inline-flex items-center">
                  Del
                  <ColumnTooltip text="Delete this individual question or page break row." />
                </span>
              </th>
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
            {questions.map((q, rIdx) => {
              const isPageBreak = q.type === "PAGE_BREAK";
              const isDragOver = dragOverRowIdx === rIdx && draggedRowIdx !== rIdx;

              if (isPageBreak) {
                return (
                  <tr
                    key={q.id}
                    draggable
                    onDragStart={() => setDraggedRowIdx(rIdx)}
                    onDragOver={(e) => {
                      e.preventDefault();
                      setDragOverRowIdx(rIdx);
                    }}
                    onDrop={() => handleDropRow(rIdx)}
                    onDragEnd={() => {
                      setDraggedRowIdx(null);
                      setDragOverRowIdx(null);
                    }}
                    className={`bg-amber-50/70 dark:bg-amber-950/20 transition ${
                      isDragOver ? "ring-2 ring-inset ring-[#36B4FF]" : ""
                    }`}
                  >
                    <td
                      className="py-2 px-2.5 border-r border-slate-200 dark:border-slate-800 text-center font-mono text-slate-500 cursor-grab active:cursor-grabbing"
                      title="Drag to move row"
                    >
                      <span className="inline-flex items-center gap-1">
                        <GripVertical className="w-3.5 h-3.5 text-amber-600" />
                        {rIdx + 1}
                      </span>
                    </td>
                    <td
                      colSpan={3 + optionHeaders.length + (scoringEnabled ? optionHeaders.length : 0)}
                      className="py-2 px-3 border-r border-slate-200 dark:border-slate-800 font-bold text-amber-800 dark:text-amber-300"
                    >
                      <span className="inline-flex items-center gap-1.5">
                        <Split className="w-3.5 h-3.5" />
                        PAGE BREAK (Divides form into next page)
                      </span>
                    </td>
                    <td className="py-2 px-2.5 text-center">
                      <button
                        type="button"
                        onClick={() => removeRow(q.id)}
                        className="p-1 text-slate-400 hover:text-rose-600"
                        title="Remove Page Break"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                );
              }

              return (
                <tr
                  key={q.id}
                  draggable
                  onDragStart={() => setDraggedRowIdx(rIdx)}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragOverRowIdx(rIdx);
                  }}
                  onDrop={() => handleDropRow(rIdx)}
                  onDragEnd={() => {
                    setDraggedRowIdx(null);
                    setDragOverRowIdx(null);
                  }}
                  className={`hover:bg-slate-50/60 dark:hover:bg-slate-800/30 transition ${
                    isDragOver ? "ring-2 ring-inset ring-[#36B4FF]" : ""
                  }`}
                >
                  <td
                    className="py-1.5 px-2.5 border-r border-slate-200 dark:border-slate-800 text-center font-mono text-slate-400 bg-slate-50/60 dark:bg-slate-800/40 cursor-grab active:cursor-grabbing"
                    title="Drag to move row"
                  >
                    <span className="inline-flex items-center gap-1">
                      <GripVertical className="w-3.5 h-3.5 text-slate-400" />
                      {rIdx + 1}
                    </span>
                  </td>

                  {/* Column 1: Questions */}
                  <td className="p-1 border-r border-slate-200 dark:border-slate-800">
                    <input
                      type="text"
                      required
                      value={q.text}
                      onPaste={(e) => handleCellPaste(e, rIdx, 0)}
                      onChange={(e) => updateQuestion(q.id, { text: e.target.value })}
                      placeholder="Type question here..."
                      className="w-full min-w-[270px] px-2.5 py-1.5 bg-transparent focus:bg-white dark:focus:bg-slate-950 rounded text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-[#36B4FF]"
                    />
                  </td>

                  {/* Question Type */}
                  <td className="p-1 border-r border-slate-200 dark:border-slate-800">
                    <select
                      value={q.type}
                      onPaste={(e) => handleCellPaste(e, rIdx, 1)}
                      onChange={(e) =>
                        updateQuestion(q.id, { type: e.target.value as QuestionType })
                      }
                      className="w-full px-2 py-1.5 bg-transparent focus:bg-white dark:focus:bg-slate-950 rounded text-xs text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-[#36B4FF]"
                    >
                      <option value="SINGLE_CHOICE">Single Choice</option>
                      <option value="MULTIPLE_CHOICE">Multiple Choice</option>
                      <option value="TEXT">Text</option>
                      <option value="NUMBER">Number</option>
                      <option value="DATE">Date</option>
                    </select>
                  </td>

                  {/* Required Toggle */}
                  <td className="p-1 border-r border-slate-200 dark:border-slate-800 text-center">
                    <input
                      type="checkbox"
                      checked={Boolean(q.required)}
                      onChange={(e) =>
                        updateQuestion(q.id, { required: e.target.checked })
                      }
                      title="Mark question as required"
                      className="w-4 h-4 accent-[#293381] cursor-pointer align-middle"
                    />
                  </td>

                  {/* Option Columns */}
                  {optionHeaders.map((_, oIdx) => {
                    const opt = q.options?.[oIdx] || { id: "", label: "", score: 0 };
                    const isDirectInput =
                      q.type === "TEXT" || q.type === "NUMBER" || q.type === "DATE";
                    const directTypeLabel =
                      q.type === "NUMBER" ? "Number" : q.type === "DATE" ? "Date" : "Text";
                    return (
                      <td
                        key={`opt-c-${q.id}-${oIdx}`}
                        className="p-1 border-r border-slate-200 dark:border-slate-800"
                      >
                        {isDirectInput ? (
                          <span className="px-2 text-[11px] text-slate-400 italic">
                            N/A ({directTypeLabel})
                          </span>
                        ) : (
                          <input
                            type="text"
                            value={opt.label}
                            onPaste={(e) => handleCellPaste(e, rIdx, 2 + oIdx)}
                            onChange={(e) =>
                              updateOption(q.id, oIdx, { label: e.target.value })
                            }
                            placeholder="Leave blank to skip"
                            className="w-full min-w-[150px] px-2.5 py-1.5 bg-transparent focus:bg-white dark:focus:bg-slate-950 rounded text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-[#36B4FF]"
                          />
                        )}
                      </td>
                    );
                  })}

                  {/* Option Score Columns (when Enable Scoring is checked) */}
                  {scoringEnabled &&
                    optionHeaders.map((_, oIdx) => {
                      const opt = q.options?.[oIdx] || { id: "", label: "", score: 0 };
                      const isDirectInput =
                        q.type === "TEXT" || q.type === "NUMBER" || q.type === "DATE";
                      const hasBlankOptionScoreError =
                        !isDirectInput && !opt.label.trim() && Number(opt.score || 0) !== 0;
                      return (
                        <td
                          key={`score-c-${q.id}-${oIdx}`}
                          className={`p-1 border-r border-slate-200 dark:border-slate-800 ${
                            hasBlankOptionScoreError
                              ? "bg-rose-50 dark:bg-rose-950/40"
                              : "bg-[#EBF7FF]/25 dark:bg-[#36B4FF]/5"
                          }`}
                        >
                          {isDirectInput ? (
                            <span className="px-2 text-[11px] text-slate-400 italic">--</span>
                          ) : (
                            <input
                              type="number"
                              value={opt.score ?? 0}
                              onPaste={(e) =>
                                handleCellPaste(e, rIdx, 2 + optionHeaders.length + oIdx)
                              }
                              onChange={(e) =>
                                updateOption(q.id, oIdx, {
                                  score: Number(e.target.value) || 0,
                                })
                              }
                              title={
                                hasBlankOptionScoreError
                                  ? "Error: Score cannot be set when option is blank"
                                  : undefined
                              }
                              className={`w-full min-w-[100px] px-2.5 py-1.5 rounded text-xs font-mono text-center font-bold focus:outline-none focus:ring-1 ${
                                hasBlankOptionScoreError
                                  ? "bg-rose-100/80 text-rose-700 border border-rose-400 focus:ring-rose-500"
                                  : "bg-transparent focus:bg-white dark:focus:bg-slate-950 text-[#293381] dark:text-[#36B4FF] focus:ring-[#36B4FF]"
                              }`}
                            />
                          )}
                        </td>
                      );
                    })}

                  <td className="py-1.5 px-2.5 text-center">
                    <button
                      type="button"
                      onClick={() => removeRow(q.id)}
                      className="p-1 text-slate-400 hover:text-rose-600"
                      title="Delete Row"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="text-[11px] text-slate-400">
        Tip: Copy rows/columns from Excel or Google Sheets and paste (`Ctrl+V` / `Cmd+V`) directly into any cell. Rows and option columns expand automatically.
      </p>
    </div>
  );
}
