"use client";

import React, { useMemo, useState } from "react";
import {
  BookOpen,
  Search,
  X,
  CheckCircle2,
  GitBranch,
  Award,
  LayoutGrid,
  MousePointerClick,
  ListChecks,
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
    id: "basics",
    category: "1. Getting Started",
    badgeColor: "sky",
    title: "What is a Form & Basic Settings",
    summary:
      "A form lets you collect structured answers from candidates, employees, or external users—such as onboarding details, policy quizzes, or feedback.",
    bullets: [
      "Form Title *: The main name shown at the top of your form (required before you can Preview or Create).",
      "Category & Organization: Groups the form under a department/category and links it to a company.",
      "Description: A short subtitle shown under the form title to explain the purpose to respondents.",
      "Allow only system users to fill data: When checked, anyone opening the form link must sign in first. Uncheck it if external candidates should fill it without logging in.",
    ],
    tooltips: [
      {
        label: "Allow only system users tooltip",
        text: "When checked, only logged-in users can open and submit this form.",
      },
    ],
  },
  {
    id: "question-types",
    category: "2. Question Types",
    badgeColor: "indigo",
    title: "All Question & Layout Types Explained",
    summary:
      "Each row in the grid has a Type dropdown. Pick the type that matches the kind of answer or layout element you want.",
    bullets: [
      "Single Choice: Respondent picks 1 option (radio buttons by default, or a dropdown if Dropdown is checked).",
      "Multiple Choice: Respondent can check 1 or more options (checkboxes, or a multi-select searchable dropdown).",
      "Text: Short open-ended text box (names, addresses, summaries).",
      "Email: Text box that validates the answer contains '@' and '.' (e.g. name@company.com).",
      "Number: Accepts numbers only. You can also set Minimum & Maximum limits inside + Logic (e.g. 0 to 100 for %, or 11111111 to 99999999999).",
      "Date: Shows a calendar date picker for DOB, joining date, etc.",
      "Heading: Displays a bold section title inside the form (no input box, no options needed).",
      "Text Block: Displays a read-only paragraph or instructions (great for company info pages between Page Breaks).",
      "Break: Draws a clean horizontal separator line between questions (disables question & option fields).",
      "Page Break: Splits the form into multiple steps/pages and updates the live progress bar.",
    ],
    tooltips: [
      {
        label: "Type column tooltip",
        text: "Choose Single Choice, Multiple Choice, Text, Number (numbers only), or Date (date picker).",
      },
    ],
  },
  {
    id: "columns",
    category: "3. Grid Columns",
    badgeColor: "emerald",
    title: "Required, Dropdown, Move, Options & Delete",
    summary:
      "The spreadsheet grid works like Excel—you can type directly or copy-paste rows and columns from Excel or Google Sheets.",
    bullets: [
      "Move: Drag and drop the grip handle to reorder any question or page break.",
      "Questions: Type your question prompt (or paste multiple rows from Excel/Sheets using Ctrl+V / Cmd+V).",
      "Required: Check to make a question mandatory. Use the checkbox in the Required column header to mark or unmark all questions at once.",
      "Dropdown: Check on Single Choice or Multiple Choice rows to show options in a compact searchable dropdown instead of a long vertical list. Use the header checkbox to toggle all choice rows.",
      "Option 1, Option 2, ...: Enter choice labels. Click the column header name to rename it, or leave a cell blank ('Leave blank to skip') if a question has fewer options than other rows.",
      "Del: Delete an individual question row or page break, or click the trash icon on an Option column header to remove that column.",
    ],
    tooltips: [
      {
        label: "Move tooltip",
        text: "Drag and drop rows using the grip handle to reorder questions or page breaks.",
      },
      {
        label: "Questions tooltip",
        text: "Enter the question prompt. You can also paste multiple rows directly from Excel or Google Sheets.",
      },
      {
        label: "Required tooltip",
        text: "Mark this question as mandatory so respondents must answer it before submitting. Use the header checkbox to toggle all.",
      },
      {
        label: "Dropdown tooltip",
        text: "Show Single Choice or Multiple Choice options inside a compact searchable dropdown. Use the header checkbox to toggle all.",
      },
      {
        label: "Option column tooltip",
        text: "Answer choice text. Click the header to rename, or click the trash icon to delete this option column.",
      },
      {
        label: "Del tooltip",
        text: "Delete this individual question or page break row.",
      },
    ],
  },
  {
    id: "conditions-repeat",
    category: "4. Smart Logic",
    badgeColor: "amber",
    title: "How to Use Conditions (Show/Hide), Min/Max & Repeat",
    summary:
      "Click '+ Logic' in the Logic / Repeat column on any row to show fields conditionally, set number limits, or repeat fields dynamically.",
    bullets: [
      "Show this field when (Conditions): Add 1 or more rules pointing to earlier questions. Choose 'Match ALL conditions (AND)' when every rule must be true, or 'Match ANY condition (OR)' when at least one rule must be true.",
      "Operators: Equals, Not Equals, Is Answered (not empty), >= (greater or equal), and <= (less or equal).",
      "Hidden questions are skipped automatically by Required validation so respondents are never blocked by hidden fields.",
      "Number Range (Min & Max): On Number rows, set Minimum and Maximum values to reject out-of-range numbers.",
      "Repeat this field based on count from: Link fields (like Nominee Name, DOB, Relationship) to a Number or Single Choice count question (like 'Select Number of Nominees'). Entering 3 automatically renders 3 numbered cards (#1, #2, #3).",
    ],
    tooltips: [
      {
        label: "Logic / Repeat tooltip",
        text: "Show/hide this row based on earlier answers (AND/OR), or repeat it dynamically based on a count question (e.g. Number of Nominees).",
      },
    ],
    example:
      "Example: Set 'Provide ESI No.' to show when 'Registered in ESI?' Equals 'Yes'. Set 'Select Number of Nominees' to Match ANY (ESI = Yes OR PF = Yes). Link Nominee Name, DOB, and Relationship to repeat from 'Select Number of Nominees'.",
  },
  {
    id: "toolbar-actions",
    category: "5. Toolbar & Actions",
    badgeColor: "slate",
    title: "Toolbar Icons & Table Action Buttons",
    summary:
      "Use the compact icon toolbar above the grid to build faster, and use the row action icons on the Forms list to manage and share forms.",
    bullets: [
      "Copy Icon: Copies the entire grid so you can paste it into Excel or Google Sheets.",
      "Add Option Column Icon: Inserts a new Option column (after your active option column or at the end).",
      "Clear All Icon: Clears all rows, options, and scores (asks for confirmation first).",
      "After Active | At End: Controls whether '+' (Add Question), Add Page Break, and Add Option Column insert right after your currently selected row/column or at the bottom.",
      "+ Icon (Add Question): Adds a new question row.",
      "Page Break Icon: Adds a Page Break divider to start a new page.",
      "Forms List Actions: Eye = View Entries & Export Excel/PDF • Pencil = Edit Form • Copy = Duplicate in same org or Copy to another Org • Paper Plane (Send) = Copy Form Link or Send direct invite to a user.",
    ],
  },
  {
    id: "scoring",
    category: "6. Scoring & Results",
    badgeColor: "emerald",
    title: "How to Do Scoring & Pass / Fail Criteria",
    summary:
      "Enable Scoring turns your form into a graded assessment or quiz with automatic PASS / FAIL calculation.",
    bullets: [
      "Enable Scoring: Check this box to reveal 'Option Score' columns next to every Option column.",
      "Set Points on Correct Options: Enter positive points (e.g. 5 or 10) on correct answers and 0 on wrong answers.",
      "Blank Option Rule: Never enter a non-zero score on a cell whose Option text is blank—leave blank options at 0 or fill in the option text.",
      "Do you want to mark Pass or Fail?: Check this and enter a Passing Score up to the Total Option Score Sum. Respondents scoring >= Passing Score are marked PASS; below are marked FAIL.",
      "Reports: View all entries with scores/results, export to Excel, or open any single entry to see green (correct) / red (wrong) highlights and export a personal PDF.",
    ],
    tooltips: [
      {
        label: "Enable Scoring tooltip",
        text: "If you want one correct and wrong answer, set scoring on those options which are correct.",
      },
      {
        label: "Option Score tooltip",
        text: "Points awarded when a user selects this option. Set higher points on correct answers.",
      },
    ],
  },
  {
    id: "preview-layout",
    category: "7. Preview & Layout",
    badgeColor: "sky",
    title: "Preview Mode, Page-Wise Grid & Question Width",
    summary:
      "Switch to the Preview tab anytime to test your form exactly as respondents will see it—including multi-page navigation and grid columns.",
    bullets: [
      "Page N Grid (1 | 2 | 3): Choose 1, 2, or 3 columns per page. Each page remembers its own column layout.",
      "Question Width (1 Col / Full Row): On 2- or 3-column pages, click '1 Col / Full Row' on any question card in Preview to make long fields (like Address) span the full row.",
      "Submit Button: On multi-page forms, the Submit Form button automatically appears only on the final page after the user completes all earlier pages.",
    ],
  },
];

const BADGE_CLASSES: Record<GuideEntry["badgeColor"], string> = {
  sky: "bg-sky-50 text-sky-800 border-sky-200 dark:bg-sky-950/40 dark:text-sky-300 dark:border-sky-800",
  emerald:
    "bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800",
  amber:
    "bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800",
  indigo:
    "bg-indigo-50 text-indigo-800 border-indigo-200 dark:bg-indigo-950/40 dark:text-indigo-300 dark:border-indigo-800",
  slate:
    "bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700",
};

function HighlightText({ text, query }: { text: string; query: string }) {
  const q = query.trim();
  if (!q) return <>{text}</>;
  const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const parts = text.split(new RegExp(`(${escaped})`, "gi"));
  return (
    <>
      {parts.map((part, i) =>
        part.toLowerCase() === q.toLowerCase() ? (
          <mark
            key={i}
            className="bg-amber-200/80 dark:bg-amber-500/35 text-slate-900 dark:text-amber-100 px-0.5 rounded"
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

export default function FormGuideBook() {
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
        ...(sec.tooltips || []).flatMap((t) => [t.label, t.text]),
        sec.example || "",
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
              Form Builder Guide Book
            </h3>
            <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
              A simple, searchable handbook covering every field type, tooltip, condition, repeat group, scoring rule, and button on this page.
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
            placeholder="Search anything (e.g. dropdown, tooltip, UAN, scoring, page break, repeat, Ctrl+V)..."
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
          No guide topics matched &ldquo;{query}&rdquo;. Try another keyword like{" "}
          <span className="font-semibold text-[#293381] dark:text-[#36B4FF]">scoring</span>,{" "}
          <span className="font-semibold text-[#293381] dark:text-[#36B4FF]">dropdown</span>, or{" "}
          <span className="font-semibold text-[#293381] dark:text-[#36B4FF]">repeat</span>.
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
                  {sec.id === "basics" && <CheckCircle2 className="w-3.5 h-3.5 text-sky-500" />}
                  {sec.id === "question-types" && <ListChecks className="w-3.5 h-3.5 text-indigo-500" />}
                  {sec.id === "conditions-repeat" && <GitBranch className="w-3.5 h-3.5 text-amber-500" />}
                  {sec.id === "scoring" && <Award className="w-3.5 h-3.5 text-emerald-500" />}
                  {sec.id === "preview-layout" && <LayoutGrid className="w-3.5 h-3.5 text-sky-500" />}
                  {sec.id === "toolbar-actions" && <MousePointerClick className="w-3.5 h-3.5 text-slate-500" />}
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
    </div>
  );
}
