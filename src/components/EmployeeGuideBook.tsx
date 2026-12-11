"use client";

import React, { useMemo, useState } from "react";
import {
  BookOpen,
  Search,
  X,
  CheckCircle2,
  Clipboard,
  Table as TableIcon,
  MousePointerClick,
  ShieldCheck,
  HelpCircle,
} from "lucide-react";

interface GuideEntry {
  id: string;
  category: string;
  badgeColor: "sky" | "emerald" | "amber" | "indigo" | "slate";
  title: string;
  summary: string;
  bullets: string[];
  tooltips?: { label: string; text: string }[];
  example?: string;
}

const GUIDE_SECTIONS: GuideEntry[] = [
  {
    id: "getting-started",
    category: "1. Getting Started",
    badgeColor: "sky",
    title: "Single vs. Spreadsheet Mode",
    summary:
      "Add one employee using the Single form, or switch to Spreadsheet to onboard multiple employees at once for the active organization.",
    bullets: [
      "Single Tab: Best for adding 1 employee with full field-by-field inputs.",
      "Spreadsheet Tab: Excel/Google Sheets-style grid for bulk onboarding dozens of employees in one go.",
      "Active Organization Sync: Departments and Locations automatically load for the organization currently selected in the top-bar Org Toggle.",
    ],
  },
  {
    id: "copy-paste",
    category: "2. Copy Grid & Paste",
    badgeColor: "indigo",
    title: "Copy Grid & Paste from Excel / Google Sheets",
    summary:
      "Use Copy Grid to grab the exact column headers, prepare your roster in Excel or Google Sheets, and paste directly into the grid.",
    bullets: [
      "Copy Grid Button: Copies the header row and all current rows as tab-separated values (TSV) ready for Excel or Google Sheets.",
      "Smart Paste (Ctrl+V / Cmd+V): Click any cell and paste multi-row, multi-column data. The grid automatically adds extra rows to fit every pasted employee.",
      "Name-to-ID Matching: Pasting Department or Location names (e.g. Engineering & Tech, Paschim Vihar) automatically matches them to the organization's Department and Location options.",
    ],
    tooltips: [
      {
        label: "Copy Grid tooltip",
        text: "Copy Grid (TSV for Excel / Google Sheets)",
      },
      {
        label: "Paste Help tooltip",
        text: "Paste rows/columns directly from Excel or Google Sheets (Ctrl+V / Cmd+V).",
      },
    ],
    example:
      "Tip: Click 'Copy Grid', paste into Excel, fill in 10 employees (with Department and Location names), copy the data rows, click cell #1 Full Name, and press Ctrl+V.",
  },
  {
    id: "columns",
    category: "3. Grid Columns",
    badgeColor: "emerald",
    title: "Employee IDs, Departments, Locations & Dates",
    summary:
      "Each column corresponds to an employee master field. Required columns are marked with an asterisk (*).",
    bullets: [
      "Full Name * & Work Email *: Required for every employee. Work Email must be unique across the system.",
      "Employee ID: Optional. Leave blank to auto-generate sequentially (e.g. EMP-012), or enter a custom code.",
      "Job Title *: Role / designation (or Position dropdown in JML mode).",
      "Department * & Location *: Choose from the organization's configured departments and branches.",
      "Type: FULL_TIME, PART_TIME, CONTRACT, or INTERN (defaults to FULL_TIME).",
      "Joining Date *: Use YYYY-MM-DD format (e.g. 2026-12-08).",
    ],
    tooltips: [
      {
        label: "Employee ID tooltip",
        text: "Optional. Leave blank to auto-generate from the org sequence.",
      },
      {
        label: "Department * tooltip",
        text: "Select or paste exact Department name from Excel.",
      },
      {
        label: "Location * tooltip",
        text: "Select or paste exact Location name from Excel.",
      },
      {
        label: "Type tooltip",
        text: "FULL_TIME, PART_TIME, CONTRACT, or INTERN.",
      },
      {
        label: "Joining Date * tooltip",
        text: "Format: YYYY-MM-DD (e.g. 2026-12-08).",
      },
    ],
  },
  {
    id: "toolbar",
    category: "4. Toolbar & Row Actions",
    badgeColor: "slate",
    title: "Adding, Duplicating & Clearing Rows",
    summary:
      "Compact icon buttons at the top of the spreadsheet and on each row help you manage entries quickly.",
    bullets: [
      "+1 & +5 Buttons: Append 1 or 5 blank employee rows pre-filled with default Department/Location.",
      "Clear Blank (Eraser icon): Removes unused blank rows while keeping any rows you have started editing.",
      "Duplicate Row (Copy icon): Clones the row right below it (keeping Department, Location, Job Title, and Date while clearing Email/ID).",
      "Remove Row (Trash icon): Deletes an unwanted row from the grid.",
    ],
    tooltips: [
      {
        label: "+1 / +5 tooltips",
        text: "Add 1 Row / Add 5 Rows",
      },
      {
        label: "Clear Blank tooltip",
        text: "Clear Blank Rows",
      },
      {
        label: "Actions tooltip",
        text: "Duplicate row or remove row from the grid.",
      },
    ],
  },
  {
    id: "saving",
    category: "5. Saving & Errors",
    badgeColor: "amber",
    title: "Safe Row-by-Row Validation & Saving",
    summary:
      "When you click Save Employees, each filled row is validated and saved sequentially with live visual feedback.",
    bullets: [
      "Live Status Icons: Each row shows a spinner while saving, a green check once saved, or a red highlight if an error occurs.",
      "No Lost Progress: If 1 row fails (e.g. duplicate Work Email or missing required field), already-saved rows stay green and won't be re-submitted.",
      "Error Details: Exact row errors are listed below the grid so you can fix only the failed rows and click Save again.",
    ],
  },
];

const BADGE_CLASSES: Record<GuideEntry["badgeColor"], string> = {
  sky: "bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-800",
  emerald:
    "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800",
  amber:
    "bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800",
  indigo:
    "bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/50 dark:text-indigo-300 dark:border-indigo-800",
  slate:
    "bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700",
};

function HighlightText({ text, query }: { text: string; query: string }) {
  const trimmed = query.trim();
  if (!trimmed) return <>{text}</>;
  const escaped = trimmed.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const parts = text.split(new RegExp(`(${escaped})`, "gi"));
  return (
    <>
      {parts.map((part, i) =>
        part.toLowerCase() === trimmed.toLowerCase() ? (
          <mark
            key={i}
            className="bg-amber-200/80 dark:bg-amber-500/40 text-inherit rounded px-0.5"
          >
            {part}
          </mark>
        ) : (
          <React.Fragment key={i}>{part}</React.Fragment>
        )
      )}
    </>
  );
}

export default function EmployeeGuideBook({
  onOpenSpreadsheet,
}: {
  onOpenSpreadsheet?: () => void;
}) {
  const [query, setQuery] = useState("");
  const [activeCategory, setActiveCategory] = useState<string>("ALL");

  const filteredSections = useMemo(() => {
    const q = query.trim().toLowerCase();
    return GUIDE_SECTIONS.filter((sec) => {
      if (activeCategory !== "ALL" && sec.id !== activeCategory) return false;
      if (!q) return true;
      const haystack = [
        sec.category,
        sec.title,
        sec.summary,
        ...sec.bullets,
        ...(sec.tooltips?.flatMap((t) => [t.label, t.text]) ?? []),
        sec.example ?? "",
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [query, activeCategory]);

  return (
    <div className="space-y-4">
      {/* Intro & Search Bar */}
      <div className="p-4 rounded-xl bg-sky-50/70 dark:bg-slate-800/60 border border-sky-200/80 dark:border-slate-700 space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1">
            <h3 className="text-[14px] font-bold text-[#293381] dark:text-[#36B4FF] flex items-center gap-2">
              <BookOpen className="w-4 h-4 shrink-0" />
              Employee Onboarding Guide Book
            </h3>
            <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
              A simple, searchable handbook covering single entry, spreadsheet bulk upload, Copy Grid, Excel paste, tooltips, and validation rules.
            </p>
          </div>
          <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-white dark:bg-slate-900 border border-sky-200 dark:border-slate-700 text-[#293381] dark:text-[#36B4FF] whitespace-nowrap">
            {filteredSections.length} of {GUIDE_SECTIONS.length} topics
          </span>
        </div>

        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search anything (e.g. Copy Grid, Ctrl+V, Employee ID, Department, error)..."
            className="w-full pl-8 pr-8 py-2 rounded-lg bg-white dark:bg-slate-900 border border-sky-200 dark:border-slate-700 text-[11px] text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#36B4FF]"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              aria-label="Clear search"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Quick Topic Filter Pills */}
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setActiveCategory("ALL")}
            className={`px-2.5 py-1 rounded-full text-[10px] font-semibold border transition ${
              activeCategory === "ALL"
                ? "bg-[#293381] text-white border-[#293381] dark:bg-[#36B4FF] dark:text-slate-950"
                : "bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-sky-300"
            }`}
          >
            All Topics
          </button>
          {GUIDE_SECTIONS.map((sec) => (
            <button
              key={sec.id}
              type="button"
              onClick={() =>
                setActiveCategory((prev) => (prev === sec.id ? "ALL" : sec.id))
              }
              className={`px-2.5 py-1 rounded-full text-[10px] font-semibold border transition ${
                activeCategory === sec.id
                  ? "bg-[#293381] text-white border-[#293381] dark:bg-[#36B4FF] dark:text-slate-950"
                  : "bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-sky-300"
              }`}
            >
              {sec.category}
            </button>
          ))}
        </div>
      </div>

      {/* Guide Cards */}
      {filteredSections.length === 0 ? (
        <div className="p-8 text-center rounded-xl border border-dashed border-slate-200 dark:border-slate-800 text-[11px] text-slate-500">
          No guide topics matched &ldquo;{query}&rdquo;. Try{" "}
          <span className="font-semibold text-[#293381] dark:text-[#36B4FF]">Copy Grid</span>,{" "}
          <span className="font-semibold text-[#293381] dark:text-[#36B4FF]">Department</span>, or{" "}
          <span className="font-semibold text-[#293381] dark:text-[#36B4FF]">Ctrl+V</span>.
        </div>
      ) : (
        <div className="space-y-3">
          {filteredSections.map((sec) => (
            <div
              key={sec.id}
              className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xs space-y-2.5"
            >
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`px-2 py-0.5 rounded-md border text-[10px] font-bold ${
                    BADGE_CLASSES[sec.badgeColor]
                  }`}
                >
                  <HighlightText text={sec.category} query={query} />
                </span>
                <h4 className="text-[13px] font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                  {sec.id === "getting-started" && <CheckCircle2 className="w-3.5 h-3.5 text-sky-500" />}
                  {sec.id === "copy-paste" && <Clipboard className="w-3.5 h-3.5 text-indigo-500" />}
                  {sec.id === "columns" && <TableIcon className="w-3.5 h-3.5 text-emerald-500" />}
                  {sec.id === "toolbar" && <MousePointerClick className="w-3.5 h-3.5 text-slate-500" />}
                  {sec.id === "saving" && <ShieldCheck className="w-3.5 h-3.5 text-amber-500" />}
                  <HighlightText text={sec.title} query={query} />
                </h4>
              </div>

              <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                <HighlightText text={sec.summary} query={query} />
              </p>

              <ul className="space-y-1.5 pl-1">
                {sec.bullets.map((b, idx) => {
                  const colonIdx = b.indexOf(":");
                  const lead = colonIdx > 0 ? b.slice(0, colonIdx + 1) : "";
                  const rest = colonIdx > 0 ? b.slice(colonIdx + 1) : b;
                  return (
                    <li
                      key={idx}
                      className="text-[10.5px] text-slate-700 dark:text-slate-300 leading-relaxed flex items-start gap-2"
                    >
                      <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-[#36B4FF] shrink-0" />
                      <span>
                        {lead && (
                          <strong className="text-[#293381] dark:text-[#36B4FF] font-semibold">
                            <HighlightText text={lead} query={query} />
                          </strong>
                        )}
                        <HighlightText text={rest} query={query} />
                      </span>
                    </li>
                  );
                })}
              </ul>

              {sec.example && (
                <div className="p-2.5 rounded-lg bg-emerald-50/70 dark:bg-emerald-950/25 border border-emerald-200/80 dark:border-emerald-800/60 text-[10.5px] text-emerald-900 dark:text-emerald-200 leading-relaxed">
                  <HighlightText text={sec.example} query={query} />
                </div>
              )}

              {sec.tooltips && sec.tooltips.length > 0 && (
                <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-1.5">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1">
                    <HelpCircle className="w-3 h-3 text-[#36B4FF]" />
                    Exact Page Tooltips
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {sec.tooltips.map((tip, tIdx) => (
                      <div
                        key={tIdx}
                        className="p-2 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700 text-[10px] text-slate-600 dark:text-slate-300 leading-snug"
                      >
                        <div className="font-semibold text-[#293381] dark:text-[#36B4FF] mb-0.5">
                          <HighlightText text={tip.label} query={query} />
                        </div>
                        <HighlightText text={tip.text} query={query} />
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {onOpenSpreadsheet && (
        <div className="flex justify-end pt-2">
          <button
            type="button"
            onClick={onOpenSpreadsheet}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#293381] hover:bg-[#1F2664] text-white text-xs font-semibold transition"
          >
            <TableIcon className="w-3.5 h-3.5" />
            Open Spreadsheet Grid
          </button>
        </div>
      )}
    </div>
  );
}
