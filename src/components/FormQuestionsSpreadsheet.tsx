"use client";

import React, { useState } from "react";
import { Plus, Split, Trash2, Columns } from "lucide-react";

export type QuestionType = "SINGLE_CHOICE" | "MULTIPLE_CHOICE" | "TEXT" | "PAGE_BREAK";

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
    onChange(questions.filter((q) => q.id !== qId));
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
        </div>
      </div>

      {/* Spreadsheet Table Container (Scrollable X & Y, No Word Wrap) */}
      <div className="border border-slate-300 dark:border-slate-700 rounded-xl overflow-auto max-h-[420px] bg-white dark:bg-slate-900 shadow-xs">
        <table className="border-collapse text-xs whitespace-nowrap w-max min-w-full">
          <thead className="sticky top-0 z-10 bg-slate-100 dark:bg-slate-800 border-b border-slate-300 dark:border-slate-700">
            <tr>
              <th className="py-2 px-2.5 border-r border-slate-300 dark:border-slate-700 text-center font-bold text-slate-500 w-10">
                #
              </th>
              <th className="py-2 px-3 border-r border-slate-300 dark:border-slate-700 text-left font-bold text-slate-700 dark:text-slate-200 w-24">
                Sort Order
              </th>
              <th className="py-2 px-3 border-r border-slate-300 dark:border-slate-700 text-left font-bold text-slate-700 dark:text-slate-200 min-w-[280px]">
                Questions
              </th>
              <th className="py-2 px-3 border-r border-slate-300 dark:border-slate-700 text-left font-bold text-slate-700 dark:text-slate-200 w-36">
                Type
              </th>
              {optionHeaders.map((header, idx) => (
                <th
                  key={`opt-h-${idx}`}
                  className="py-1.5 px-2 border-r border-slate-300 dark:border-slate-700 text-left font-bold text-slate-700 dark:text-slate-200 min-w-[160px]"
                >
                  <input
                    type="text"
                    value={header}
                    onChange={(e) => {
                      const val = e.target.value;
                      setOptionHeaders((prev) => prev.map((h, i) => (i === idx ? val : h)));
                    }}
                    title="Click to rename column header"
                    className="w-full bg-transparent font-bold text-xs text-slate-700 dark:text-slate-200 focus:outline-none focus:bg-white dark:focus:bg-slate-900 px-1 py-0.5 rounded"
                  />
                </th>
              ))}
              {scoringEnabled &&
                optionHeaders.map((header, idx) => (
                  <th
                    key={`score-h-${idx}`}
                    className="py-2 px-3 border-r border-slate-300 dark:border-slate-700 text-left font-bold text-[#293381] dark:text-[#36B4FF] bg-[#EBF7FF]/60 dark:bg-[#36B4FF]/10 min-w-[120px]"
                  >
                    {header || `Option ${idx + 1}`} Score
                  </th>
                ))}
              <th className="py-2 px-2.5 text-center font-bold text-slate-500 w-12">
                Del
              </th>
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
            {questions.map((q, rIdx) => {
              const isPageBreak = q.type === "PAGE_BREAK";

              if (isPageBreak) {
                return (
                  <tr
                    key={q.id}
                    className="bg-amber-50/70 dark:bg-amber-950/20"
                  >
                    <td className="py-2 px-2.5 border-r border-slate-200 dark:border-slate-800 text-center font-mono text-slate-400">
                      {rIdx + 1}
                    </td>
                    <td className="py-1.5 px-2 border-r border-slate-200 dark:border-slate-800">
                      <input
                        type="number"
                        value={q.sortOrder ?? rIdx + 1}
                        onChange={(e) =>
                          updateQuestion(q.id, { sortOrder: Number(e.target.value) })
                        }
                        className="w-16 px-2 py-1 bg-white dark:bg-slate-900 border border-amber-200 dark:border-amber-800 rounded text-xs font-mono text-center"
                      />
                    </td>
                    <td
                      colSpan={2 + optionHeaders.length + (scoringEnabled ? optionHeaders.length : 0)}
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
                <tr key={q.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/30">
                  <td className="py-1.5 px-2.5 border-r border-slate-200 dark:border-slate-800 text-center font-mono text-slate-400 bg-slate-50/60 dark:bg-slate-800/40">
                    {rIdx + 1}
                  </td>

                  {/* Column 1: Sort Order */}
                  <td className="p-1 border-r border-slate-200 dark:border-slate-800">
                    <input
                      type="number"
                      value={q.sortOrder ?? rIdx + 1}
                      onChange={(e) =>
                        updateQuestion(q.id, { sortOrder: Number(e.target.value) })
                      }
                      className="w-full px-2 py-1.5 bg-transparent focus:bg-white dark:focus:bg-slate-950 rounded text-xs font-mono text-center focus:outline-none focus:ring-1 focus:ring-[#36B4FF]"
                    />
                  </td>

                  {/* Column 2: Questions */}
                  <td className="p-1 border-r border-slate-200 dark:border-slate-800">
                    <input
                      type="text"
                      required
                      value={q.text}
                      onChange={(e) => updateQuestion(q.id, { text: e.target.value })}
                      placeholder="Type question here..."
                      className="w-full min-w-[270px] px-2.5 py-1.5 bg-transparent focus:bg-white dark:focus:bg-slate-950 rounded text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-[#36B4FF]"
                    />
                  </td>

                  {/* Question Type */}
                  <td className="p-1 border-r border-slate-200 dark:border-slate-800">
                    <select
                      value={q.type}
                      onChange={(e) =>
                        updateQuestion(q.id, { type: e.target.value as QuestionType })
                      }
                      className="w-full px-2 py-1.5 bg-transparent focus:bg-white dark:focus:bg-slate-950 rounded text-xs text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-[#36B4FF]"
                    >
                      <option value="SINGLE_CHOICE">Single Choice</option>
                      <option value="MULTIPLE_CHOICE">Multiple Choice</option>
                      <option value="TEXT">Text</option>
                    </select>
                  </td>

                  {/* Option Columns */}
                  {optionHeaders.map((_, oIdx) => {
                    const opt = q.options?.[oIdx] || { id: "", label: "", score: 0 };
                    return (
                      <td
                        key={`opt-c-${q.id}-${oIdx}`}
                        className="p-1 border-r border-slate-200 dark:border-slate-800"
                      >
                        {q.type === "TEXT" ? (
                          <span className="px-2 text-[11px] text-slate-400 italic">N/A (Text)</span>
                        ) : (
                          <input
                            type="text"
                            value={opt.label}
                            onChange={(e) =>
                              updateOption(q.id, oIdx, { label: e.target.value })
                            }
                            placeholder={`Option ${oIdx + 1}`}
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
                      return (
                        <td
                          key={`score-c-${q.id}-${oIdx}`}
                          className="p-1 border-r border-slate-200 dark:border-slate-800 bg-[#EBF7FF]/25 dark:bg-[#36B4FF]/5"
                        >
                          {q.type === "TEXT" ? (
                            <span className="px-2 text-[11px] text-slate-400 italic">--</span>
                          ) : (
                            <input
                              type="number"
                              value={opt.score ?? 0}
                              onChange={(e) =>
                                updateOption(q.id, oIdx, {
                                  score: Number(e.target.value) || 0,
                                })
                              }
                              className="w-full min-w-[100px] px-2.5 py-1.5 bg-transparent focus:bg-white dark:focus:bg-slate-950 rounded text-xs font-mono text-center text-[#293381] dark:text-[#36B4FF] font-bold focus:outline-none focus:ring-1 focus:ring-[#36B4FF]"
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
    </div>
  );
}
