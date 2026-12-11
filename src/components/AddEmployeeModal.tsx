"use client";

import React, { useEffect, useState } from "react";
import {
  AlertCircle,
  BookOpen,
  Check,
  CheckCircle2,
  Clipboard,
  Copy,
  Eraser,
  HelpCircle,
  Loader2,
  Plus,
  Table as TableIcon,
  Trash2,
  UserCheck,
  UserPlus,
  X,
} from "lucide-react";
import { HorizontalScrollTable } from "@/components/HorizontalScrollTable";
import EmployeeGuideBook from "@/components/EmployeeGuideBook";

function ColumnTooltip({ text }: { text: string }) {
  return (
    <span className="relative inline-flex items-center group ml-1 align-middle">
      <HelpCircle className="w-3 h-3 text-slate-400 hover:text-[#293381] dark:hover:text-[#36B4FF] cursor-help" />
      <span
        style={{ backgroundColor: "#0f172a", color: "#ffffff" }}
        className="pointer-events-none invisible opacity-0 group-hover:visible group-hover:opacity-100 transition-opacity duration-150 absolute left-0 top-full mt-1.5 z-50 w-52 px-2.5 py-1.5 rounded-lg text-[11px] font-normal leading-snug shadow-lg border border-slate-700/60 whitespace-normal text-left normal-case"
      >
        {text}
      </span>
    </span>
  );
}

interface OptionItem {
  id: string;
  name: string;
}

interface AddEmployeeModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: (created: unknown) => void;
  departments?: OptionItem[];
  locations?: OptionItem[];
  organizationId?: string;
  variant?: "full" | "jml";
}

interface EmployeeFormRow {
  name: string;
  email: string;
  employeeCode: string;
  departmentId: string;
  locationId: string;
  jobTitle: string;
  employmentType: string;
  probationStatus: string;
  joinedDate: string;
  phone: string;
  dateOfBirth: string;
  gender: string;
  rowStatus?: "idle" | "saving" | "saved" | "error";
  rowError?: string;
}

const JML_POSITIONS = ["HR", "Ops", "Tech", "BD", "CS", "Product", "IT"] as const;
const GENDER_OPTIONS = ["Male", "Female", "Other"] as const;

function makeEmptyRow(defaultDept = "", defaultLoc = ""): EmployeeFormRow {
  return {
    name: "",
    email: "",
    employeeCode: "",
    departmentId: defaultDept,
    locationId: defaultLoc,
    jobTitle: "",
    employmentType: "FULL_TIME",
    probationStatus: "IN_PROBATION",
    joinedDate: new Date().toISOString().split("T")[0],
    phone: "",
    dateOfBirth: "",
    gender: "",
    rowStatus: "idle",
  };
}

/**
 * Shared Right Drawer for creating single or multiple employee profiles
 * (with Excel/Google Sheets-style spreadsheet bulk entry & paste).
 */
export default function AddEmployeeModal({
  isOpen,
  onClose,
  onSuccess,
  departments,
  locations,
  organizationId,
  variant = "full",
}: AddEmployeeModalProps) {
  const [entryMode, setEntryMode] = useState<"single" | "bulk" | "guide">("single");
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [bulkSummary, setBulkSummary] = useState<string | null>(null);
  const [copiedGrid, setCopiedGrid] = useState(false);

  const [deptOptions, setDeptOptions] = useState<OptionItem[]>(departments || []);
  const [locOptions, setLocOptions] = useState<OptionItem[]>(locations || []);

  const [createForm, setCreateForm] = useState<EmployeeFormRow>(() => makeEmptyRow());
  const [bulkRows, setBulkRows] = useState<EmployeeFormRow[]>(() => [
    makeEmptyRow(),
    makeEmptyRow(),
    makeEmptyRow(),
  ]);

  useEffect(() => {
    if (departments && departments.length > 0) {
      setDeptOptions(departments);
    }
    if (locations && locations.length > 0) {
      setLocOptions(locations);
    }
  }, [departments, locations]);

  useEffect(() => {
    if (!isOpen) return;
    setCreateError(null);
    setBulkSummary(null);

    if (departments && departments.length > 0 && locations && locations.length > 0) return;

    let cancelled = false;
    async function loadOptions() {
      try {
        const activeOrgId =
          organizationId ||
          (typeof window !== "undefined"
            ? window.localStorage.getItem("payroll_selected_company_id")
            : null);

        if (activeOrgId) {
          const orgRes = await fetch(`/payroll/api/organizations/${activeOrgId}`);
          if (orgRes.ok) {
            const orgJson = await orgRes.json();
            if (!cancelled) {
              if (Array.isArray(orgJson.departments)) setDeptOptions(orgJson.departments);
              if (Array.isArray(orgJson.locations)) setLocOptions(orgJson.locations);
            }
            return;
          }
        }

        const res = await fetch("/payroll/api/employees?page=1&pageSize=1");
        if (!res.ok) return;
        const json = await res.json();
        if (cancelled) return;
        if (Array.isArray(json.filters?.departments)) {
          setDeptOptions(json.filters.departments);
        }
        if (Array.isArray(json.filters?.locations)) {
          setLocOptions(json.filters.locations);
        }
      } catch {
        // Ignore silent lookup failure
      }
    }
    void loadOptions();
    return () => {
      cancelled = true;
    };
  }, [isOpen, departments, locations, organizationId]);

  if (!isOpen) return null;

  const resolveDepartmentForPosition = (position: string) => {
    const pos = position.toLowerCase();
    const matched = deptOptions.find((d) => {
      const name = d.name.toLowerCase();
      if (pos === "hr") return name.includes("hr") || name.includes("human");
      if (pos === "tech" || pos === "it" || pos === "product") {
        return name.includes("eng") || name.includes("tech");
      }
      return false;
    });
    return matched?.id || deptOptions[0]?.id || "dept_eng";
  };

  const buildPayload = (row: EmployeeFormRow) => {
    const activeOrgId =
      organizationId ||
      (typeof window !== "undefined"
        ? window.localStorage.getItem("payroll_selected_company_id") || undefined
        : undefined);

    if (variant === "jml") {
      return {
        name: row.name.trim(),
        email: row.email.trim(),
        phone: row.phone.trim(),
        dateOfBirth: row.dateOfBirth,
        gender: row.gender,
        jobTitle: row.jobTitle,
        departmentId: resolveDepartmentForPosition(row.jobTitle),
        locationId: locOptions[0]?.id || "loc_delhi",
        joinedDate: new Date().toISOString().split("T")[0],
        employmentType: "FULL_TIME",
        probationStatus: "IN_PROBATION",
        ...(activeOrgId ? { organizationId: activeOrgId } : {}),
      };
    }

    return {
      name: row.name.trim(),
      email: row.email.trim(),
      employeeCode: row.employeeCode.trim(),
      departmentId: row.departmentId,
      locationId: row.locationId,
      jobTitle: row.jobTitle.trim(),
      employmentType: row.employmentType || "FULL_TIME",
      probationStatus: row.probationStatus || "IN_PROBATION",
      joinedDate: row.joinedDate || new Date().toISOString().split("T")[0],
      ...(activeOrgId ? { organizationId: activeOrgId } : {}),
    };
  };

  const handleSingleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    setCreateError(null);

    try {
      const res = await fetch("/payroll/api/employees", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(buildPayload(createForm)),
      });

      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "Failed to create employee");
      }

      setCreateForm(makeEmptyRow());
      onClose();
      onSuccess?.(json);
    } catch (err: any) {
      setCreateError(err.message);
    } finally {
      setCreating(false);
    }
  };

  const fullColumns: Array<keyof EmployeeFormRow> = [
    "name",
    "email",
    "employeeCode",
    "jobTitle",
    "departmentId",
    "locationId",
    "employmentType",
    "joinedDate",
  ];

  const jmlColumns: Array<keyof EmployeeFormRow> = [
    "name",
    "email",
    "phone",
    "dateOfBirth",
    "gender",
    "jobTitle",
  ];

  const resolveOptionValue = (col: keyof EmployeeFormRow, raw: string) => {
    const val = raw.trim();
    if (col === "departmentId") {
      const found = deptOptions.find(
        (d) => d.id === val || d.name.toLowerCase() === val.toLowerCase()
      );
      return found?.id || val;
    }
    if (col === "locationId") {
      const found = locOptions.find(
        (l) => l.id === val || l.name.toLowerCase() === val.toLowerCase()
      );
      return found?.id || val;
    }
    if (col === "employmentType") {
      const upper = val.toUpperCase().replace(/\s+/g, "_");
      if (["FULL_TIME", "PART_TIME", "CONTRACT", "INTERN"].includes(upper)) return upper;
      return "FULL_TIME";
    }
    if (col === "gender") {
      const matched = GENDER_OPTIONS.find((g) => g.toLowerCase() === val.toLowerCase());
      return matched || val;
    }
    if (col === "jobTitle" && variant === "jml") {
      const matched = JML_POSITIONS.find((p) => p.toLowerCase() === val.toLowerCase());
      return matched || val;
    }
    return val;
  };

  const handleBulkPaste = (
    e: React.ClipboardEvent<HTMLInputElement | HTMLSelectElement>,
    startRowIdx: number,
    startColKey: keyof EmployeeFormRow
  ) => {
    const text = e.clipboardData.getData("text/plain");
    if (!text.includes("\n") && !text.includes("\t")) return;

    e.preventDefault();
    const cols = variant === "jml" ? jmlColumns : fullColumns;
    const startColIdx = Math.max(0, cols.indexOf(startColKey));
    const lines = text
      .split(/\r?\n/)
      .map((l) => l.trimEnd())
      .filter((l) => l.trim().length > 0);

    if (lines.length === 0) return;

    setBulkRows((prev) => {
      const next = [...prev];
      while (next.length < startRowIdx + lines.length) {
        next.push(makeEmptyRow(deptOptions[0]?.id || "", locOptions[0]?.id || ""));
      }

      lines.forEach((line, rOffset) => {
        const cells = line.split("\t");
        const targetRow = { ...next[startRowIdx + rOffset], rowStatus: "idle" as const, rowError: undefined };
        cells.forEach((cellVal, cOffset) => {
          const colKey = cols[startColIdx + cOffset];
          if (!colKey) return;
          (targetRow as Record<string, unknown>)[colKey] = resolveOptionValue(colKey, cellVal);
        });
        next[startRowIdx + rOffset] = targetRow;
      });

      return next;
    });
  };

  const updateBulkCell = (idx: number, key: keyof EmployeeFormRow, value: string) => {
    setBulkRows((prev) =>
      prev.map((row, i) =>
        i === idx ? { ...row, [key]: value, rowStatus: "idle", rowError: undefined } : row
      )
    );
  };

  const isRowFilled = (r: EmployeeFormRow) =>
    Boolean(r.name.trim() || r.email.trim() || r.jobTitle.trim() || r.employeeCode.trim());

  const handleCopyGrid = async () => {
    const deptNameMap = new Map(deptOptions.map((d) => [d.id, d.name]));
    const locNameMap = new Map(locOptions.map((l) => [l.id, l.name]));
    const headers =
      variant === "jml"
        ? ["Name", "Email", "Number", "DOB", "Gender", "Position"]
        : [
          "Full Name",
          "Work Email",
          "Employee ID",
          "Job Title",
          "Department",
          "Location",
          "Employment Type",
          "Joining Date",
        ];
    const dataLines = bulkRows.map((r) =>
      variant === "jml"
        ? [r.name, r.email, r.phone, r.dateOfBirth, r.gender, r.jobTitle].join("\t")
        : [
          r.name,
          r.email,
          r.employeeCode,
          r.jobTitle,
          deptNameMap.get(r.departmentId) || r.departmentId,
          locNameMap.get(r.locationId) || r.locationId,
          r.employmentType,
          r.joinedDate,
        ].join("\t")
    );
    const tsv = [headers.join("\t"), ...dataLines].join("\n");
    try {
      await navigator.clipboard.writeText(tsv);
      setCopiedGrid(true);
      setTimeout(() => setCopiedGrid(false), 1800);
    } catch {
      // Fallback ignored
    }
  };

  const handleBulkSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateError(null);
    setBulkSummary(null);

    const activeIndices = bulkRows
      .map((r, idx) => ({ r, idx }))
      .filter(({ r }) => isRowFilled(r) && r.rowStatus !== "saved");

    if (activeIndices.length === 0) {
      setCreateError("Enter at least one employee row before saving.");
      return;
    }

    // Client-side validation for required fields
    let hasValidationErr = false;
    const validated = bulkRows.map((r) => {
      if (!isRowFilled(r) || r.rowStatus === "saved") return r;
      if (variant === "jml") {
        if (!r.name.trim() || !r.email.trim() || !r.phone.trim() || !r.dateOfBirth || !r.gender || !r.jobTitle) {
          hasValidationErr = true;
          return { ...r, rowStatus: "error" as const, rowError: "All fields are required" };
        }
      } else {
        if (!r.name.trim() || !r.email.trim() || !r.jobTitle.trim() || !r.departmentId || !r.locationId || !r.joinedDate) {
          hasValidationErr = true;
          return { ...r, rowStatus: "error" as const, rowError: "Name, Email, Job Title, Dept, Location & Date required" };
        }
      }
      return r;
    });

    if (hasValidationErr) {
      setBulkRows(validated);
      setCreateError("Please complete all required fields highlighted in red.");
      return;
    }

    setCreating(true);
    let successCount = 0;
    let failCount = 0;
    const updatedRows = [...bulkRows];

    for (const { r, idx } of activeIndices) {
      updatedRows[idx] = { ...updatedRows[idx], rowStatus: "saving", rowError: undefined };
      setBulkRows([...updatedRows]);

      try {
        const res = await fetch("/payroll/api/employees", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(buildPayload(r)),
        });
        const json = await res.json();
        if (!res.ok) {
          throw new Error(json.error || "Failed to create");
        }
        updatedRows[idx] = { ...updatedRows[idx], rowStatus: "saved", rowError: undefined };
        successCount += 1;
      } catch (err: any) {
        updatedRows[idx] = {
          ...updatedRows[idx],
          rowStatus: "error",
          rowError: err.message || "Error",
        };
        failCount += 1;
      }
      setBulkRows([...updatedRows]);
    }

    setCreating(false);

    if (failCount === 0 && successCount > 0) {
      setBulkRows([
        makeEmptyRow(deptOptions[0]?.id || "", locOptions[0]?.id || ""),
        makeEmptyRow(deptOptions[0]?.id || "", locOptions[0]?.id || ""),
        makeEmptyRow(deptOptions[0]?.id || "", locOptions[0]?.id || ""),
      ]);
      onClose();
      onSuccess?.({ createdCount: successCount });
    } else if (successCount > 0) {
      setBulkSummary(`Created ${successCount} employee(s). ${failCount} row(s) had errors below.`);
      onSuccess?.({ createdCount: successCount });
    } else {
      setCreateError("No employees were created. Review row errors below.");
    }
  };

  return (
    <div className="fixed inset-0 !mt-0 z-[100] flex justify-end">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/50 backdrop-blur-sm"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Right Drawer Panel */}
      <div className="relative z-10 w-full max-w-4xl bg-white dark:bg-slate-900 h-full shadow-2xl border-l border-slate-200 dark:border-slate-800 flex flex-col">
        {/* Drawer Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#EBF7FF] dark:bg-[#36B4FF]/15 text-[#293381] dark:text-[#36B4FF] flex items-center justify-center">
              <UserCheck className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-[#293381] dark:text-white">
                Add Employee Profile
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 dark:hover:text-white dark:hover:bg-slate-800 transition"
            aria-label="Close drawer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Mode Switcher Tabs */}
        <div className="px-6 pt-3 pb-2 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3 bg-slate-50/70 dark:bg-slate-800/30 shrink-0">
          <div className="inline-flex rounded-xl bg-slate-200/70 dark:bg-slate-800 p-1 gap-1">
            <button
              type="button"
              onClick={() => {
                setEntryMode("single");
                setCreateError(null);
                setBulkSummary(null);
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition ${entryMode === "single"
                  ? "bg-white dark:bg-slate-900 text-[#293381] dark:text-[#36B4FF] shadow-xs"
                  : "text-slate-600 dark:text-slate-400 hover:text-slate-900"
                }`}
            >
              <UserPlus className="w-3.5 h-3.5" />
              Single
            </button>
            <button
              type="button"
              onClick={() => {
                setEntryMode("bulk");
                setCreateError(null);
                setBulkSummary(null);
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition ${entryMode === "bulk"
                  ? "bg-white dark:bg-slate-900 text-[#293381] dark:text-[#36B4FF] shadow-xs"
                  : "text-slate-600 dark:text-slate-400 hover:text-slate-900"
                }`}
            >
              <TableIcon className="w-3.5 h-3.5" />
              Spreadsheet
            </button>
            <button
              type="button"
              onClick={() => {
                setEntryMode("guide");
                setCreateError(null);
                setBulkSummary(null);
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition ${entryMode === "guide"
                  ? "bg-white dark:bg-slate-900 text-[#293381] dark:text-[#36B4FF] shadow-xs"
                  : "text-slate-600 dark:text-slate-400 hover:text-slate-900"
                }`}
            >
              <BookOpen className="w-3.5 h-3.5" />
              Guide Book
            </button>
          </div>

          {entryMode === "bulk" && (
            <span className="text-[11px] text-slate-500 hidden sm:inline">
              {bulkRows.filter(isRowFilled).length} row(s) ready
            </span>
          )}
        </div>

        {/* Body */}
        {entryMode === "single" ? (
          <form onSubmit={handleSingleSubmit} className="flex-1 flex flex-col min-h-0">
            <div className="flex-1 overflow-y-auto p-6 space-y-4">
              {createError && (
                <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/20 text-rose-600 dark:text-rose-400 text-xs flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{createError}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {variant === "jml" ? (
                  <>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Name *
                      </label>
                      <input
                        type="text"
                        required
                        value={createForm.name}
                        onChange={(e) => setCreateForm({ ...createForm, name: e.target.value })}
                        className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#36B4FF]"
                        placeholder="e.g. John Doe"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Email *
                      </label>
                      <input
                        type="email"
                        required
                        value={createForm.email}
                        onChange={(e) => setCreateForm({ ...createForm, email: e.target.value })}
                        className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#36B4FF]"
                        placeholder="john@mantracare.com"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Number *
                      </label>
                      <input
                        type="tel"
                        required
                        value={createForm.phone}
                        onChange={(e) => setCreateForm({ ...createForm, phone: e.target.value })}
                        className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#36B4FF]"
                        placeholder="+91 9876543210"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        DOB *
                      </label>
                      <input
                        type="date"
                        required
                        value={createForm.dateOfBirth}
                        onChange={(e) => setCreateForm({ ...createForm, dateOfBirth: e.target.value })}
                        className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#36B4FF]"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Gender *
                      </label>
                      <select
                        required
                        value={createForm.gender}
                        onChange={(e) => setCreateForm({ ...createForm, gender: e.target.value })}
                        className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#36B4FF]"
                      >
                        <option value="">Select Gender</option>
                        {GENDER_OPTIONS.map((g) => (
                          <option key={g} value={g}>
                            {g}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Position *
                      </label>
                      <select
                        required
                        value={createForm.jobTitle}
                        onChange={(e) => setCreateForm({ ...createForm, jobTitle: e.target.value })}
                        className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#36B4FF]"
                      >
                        <option value="">Select Position</option>
                        {JML_POSITIONS.map((pos) => (
                          <option key={pos} value={pos}>
                            {pos}
                          </option>
                        ))}
                      </select>
                    </div>
                  </>
                ) : (
                  <>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Full Name *
                      </label>
                      <input
                        type="text"
                        required
                        value={createForm.name}
                        onChange={(e) => setCreateForm({ ...createForm, name: e.target.value })}
                        className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#36B4FF]"
                        placeholder="e.g. John Doe"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Work Email *
                      </label>
                      <input
                        type="email"
                        required
                        value={createForm.email}
                        onChange={(e) => setCreateForm({ ...createForm, email: e.target.value })}
                        className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#36B4FF]"
                        placeholder="john@mantracare.com"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Employee ID (Optional)
                      </label>
                      <input
                        type="text"
                        value={createForm.employeeCode}
                        onChange={(e) => setCreateForm({ ...createForm, employeeCode: e.target.value })}
                        className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#36B4FF] uppercase font-mono"
                        placeholder="Auto-generated if empty"
                      />
                      <p className="text-[11px] text-slate-400 mt-1">Leave empty to use configured sequence</p>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Designation / Job Title *
                      </label>
                      <input
                        type="text"
                        required
                        value={createForm.jobTitle}
                        onChange={(e) => setCreateForm({ ...createForm, jobTitle: e.target.value })}
                        className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#36B4FF]"
                        placeholder="Senior Software Engineer"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Department *
                      </label>
                      <select
                        required
                        value={createForm.departmentId}
                        onChange={(e) => setCreateForm({ ...createForm, departmentId: e.target.value })}
                        className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#36B4FF]"
                      >
                        <option value="">Select Department</option>
                        {deptOptions.map((d) => (
                          <option key={d.id} value={d.id}>
                            {d.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Location *
                      </label>
                      <select
                        required
                        value={createForm.locationId}
                        onChange={(e) => setCreateForm({ ...createForm, locationId: e.target.value })}
                        className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#36B4FF]"
                      >
                        <option value="">Select Location</option>
                        {locOptions.map((l) => (
                          <option key={l.id} value={l.id}>
                            {l.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Employment Type
                      </label>
                      <select
                        value={createForm.employmentType}
                        onChange={(e) => setCreateForm({ ...createForm, employmentType: e.target.value })}
                        className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#36B4FF]"
                      >
                        <option value="FULL_TIME">Full Time</option>
                        <option value="PART_TIME">Part Time</option>
                        <option value="CONTRACT">Contract</option>
                        <option value="INTERN">Intern</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Joining Date *
                      </label>
                      <input
                        type="date"
                        required
                        value={createForm.joinedDate}
                        onChange={(e) => setCreateForm({ ...createForm, joinedDate: e.target.value })}
                        className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#36B4FF]"
                      />
                    </div>
                  </>
                )}
              </div>
            </div>

            <div className="px-6 py-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-3 shrink-0">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 text-sm font-medium transition"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={creating}
                className="px-4 py-2 rounded-lg bg-[#293381] hover:bg-[#1F2664] text-white text-sm font-semibold transition flex items-center gap-2 disabled:opacity-50"
              >
                {creating && <Loader2 className="w-4 h-4 animate-spin" />}
                Save Employee
              </button>
            </div>
          </form>
        ) : entryMode === "bulk" ? (
          <form onSubmit={handleBulkSubmit} className="flex-1 flex flex-col min-h-0">
            <div className="flex-1 overflow-y-auto p-6 space-y-3">
              {/* Compact Icon Spreadsheet Toolbar */}
              <div className="flex items-center justify-between gap-2 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    title="Add 1 Row"
                    aria-label="Add 1 Row"
                    onClick={() =>
                      setBulkRows((prev) => [
                        ...prev,
                        makeEmptyRow(deptOptions[0]?.id || "", locOptions[0]?.id || ""),
                      ])
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#293381] hover:bg-[#1F2664] text-white text-xs font-semibold transition"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>1</span>
                  </button>
                  <button
                    type="button"
                    title="Add 5 Rows"
                    aria-label="Add 5 Rows"
                    onClick={() =>
                      setBulkRows((prev) => [
                        ...prev,
                        ...Array.from({ length: 5 }, () =>
                          makeEmptyRow(deptOptions[0]?.id || "", locOptions[0]?.id || "")
                        ),
                      ])
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>5</span>
                  </button>
                  <button
                    type="button"
                    title="Copy Grid (TSV for Excel / Google Sheets)"
                    aria-label="Copy Grid"
                    onClick={() => void handleCopyGrid()}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-semibold transition ${copiedGrid
                        ? "bg-emerald-50 border-emerald-300 text-emerald-700 dark:bg-emerald-950/30 dark:border-emerald-700 dark:text-emerald-300"
                        : "bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                      }`}
                  >
                    {copiedGrid ? (
                      <Check className="w-3.5 h-3.5" />
                    ) : (
                      <Clipboard className="w-3.5 h-3.5" />
                    )}
                    <span>{copiedGrid ? "Copied" : "Copy Grid"}</span>
                  </button>
                  <button
                    type="button"
                    title="Clear Blank Rows"
                    aria-label="Clear Blank Rows"
                    onClick={() => {
                      const kept = bulkRows.filter(isRowFilled);
                      setBulkRows(
                        kept.length > 0
                          ? kept
                          : [makeEmptyRow(deptOptions[0]?.id || "", locOptions[0]?.id || "")]
                      );
                    }}
                    className="p-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                  >
                    <Eraser className="w-3.5 h-3.5" />
                  </button>
                </div>

                <span
                  className="relative group inline-flex items-center gap-1 text-slate-400 hover:text-[#293381] dark:hover:text-[#36B4FF] cursor-help"
                  title="Paste rows/columns directly from Excel or Google Sheets (Ctrl+V / Cmd+V)"
                >
                  <HelpCircle className="w-4 h-4" />
                  <span
                    style={{ backgroundColor: "#0f172a", color: "#ffffff" }}
                    className="pointer-events-none invisible opacity-0 group-hover:visible group-hover:opacity-100 transition-opacity duration-150 absolute right-0 top-full mt-1.5 z-50 w-60 px-2.5 py-1.5 rounded-lg text-[11px] font-normal leading-snug shadow-lg border border-slate-700/60"
                  >
                    Paste rows/columns directly from Excel or Google Sheets (Ctrl+V / Cmd+V).
                  </span>
                </span>
              </div>

              {createError && (
                <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/20 text-rose-600 dark:text-rose-400 text-xs flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{createError}</span>
                </div>
              )}

              {bulkSummary && (
                <div className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-700 dark:text-emerald-300 text-xs flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{bulkSummary}</span>
                </div>
              )}

              {/* Spreadsheet Table */}
              <HorizontalScrollTable className="border border-slate-300 dark:border-slate-700 rounded-xl overflow-auto max-h-[55vh] bg-white dark:bg-slate-900 shadow-xs">
                <table className="border-collapse text-xs whitespace-nowrap w-max min-w-full">
                  <thead className="sticky top-0 z-20 bg-slate-100 dark:bg-slate-800 border-b border-slate-300 dark:border-slate-700">
                    <tr>
                      <th className="py-2 px-2.5 border-r border-slate-300 dark:border-slate-700 text-center font-bold text-slate-500 w-10">
                        #
                      </th>
                      {variant === "jml" ? (
                        <>
                          <th className="py-2 px-3 border-r border-slate-300 dark:border-slate-700 text-left font-bold text-slate-700 dark:text-slate-200 min-w-[160px]">
                            Name *
                          </th>
                          <th className="py-2 px-3 border-r border-slate-300 dark:border-slate-700 text-left font-bold text-slate-700 dark:text-slate-200 min-w-[190px]">
                            Email *
                          </th>
                          <th className="py-2 px-3 border-r border-slate-300 dark:border-slate-700 text-left font-bold text-slate-700 dark:text-slate-200 min-w-[140px]">
                            Number *
                          </th>
                          <th className="py-2 px-3 border-r border-slate-300 dark:border-slate-700 text-left font-bold text-slate-700 dark:text-slate-200 min-w-[135px]">
                            DOB *
                          </th>
                          <th className="py-2 px-3 border-r border-slate-300 dark:border-slate-700 text-left font-bold text-slate-700 dark:text-slate-200 min-w-[120px]">
                            Gender *
                          </th>
                          <th className="py-2 px-3 border-r border-slate-300 dark:border-slate-700 text-left font-bold text-slate-700 dark:text-slate-200 min-w-[130px]">
                            Position *
                          </th>
                        </>
                      ) : (
                        <>
                          <th className="py-2 px-3 border-r border-slate-300 dark:border-slate-700 text-left font-bold text-slate-700 dark:text-slate-200 min-w-[160px]">
                            Full Name *
                          </th>
                          <th className="py-2 px-3 border-r border-slate-300 dark:border-slate-700 text-left font-bold text-slate-700 dark:text-slate-200 min-w-[190px]">
                            Work Email *
                          </th>
                          <th className="py-2 px-3 border-r border-slate-300 dark:border-slate-700 text-left font-bold text-slate-700 dark:text-slate-200 min-w-[130px]">
                            <span className="inline-flex items-center">
                              Employee ID
                              <ColumnTooltip text="Optional. Leave blank to auto-generate from the org sequence." />
                            </span>
                          </th>
                          <th className="py-2 px-3 border-r border-slate-300 dark:border-slate-700 text-left font-bold text-slate-700 dark:text-slate-200 min-w-[170px]">
                            Job Title *
                          </th>
                          <th className="py-2 px-3 border-r border-slate-300 dark:border-slate-700 text-left font-bold text-slate-700 dark:text-slate-200 min-w-[165px]">
                            <span className="inline-flex items-center">
                              Department *
                              <ColumnTooltip text="Select or paste exact Department name from Excel." />
                            </span>
                          </th>
                          <th className="py-2 px-3 border-r border-slate-300 dark:border-slate-700 text-left font-bold text-slate-700 dark:text-slate-200 min-w-[165px]">
                            <span className="inline-flex items-center">
                              Location *
                              <ColumnTooltip text="Select or paste exact Location name from Excel." />
                            </span>
                          </th>
                          <th className="py-2 px-3 border-r border-slate-300 dark:border-slate-700 text-left font-bold text-slate-700 dark:text-slate-200 min-w-[125px]">
                            <span className="inline-flex items-center">
                              Type
                              <ColumnTooltip text="FULL_TIME, PART_TIME, CONTRACT, or INTERN." />
                            </span>
                          </th>
                          <th className="py-2 px-3 border-r border-slate-300 dark:border-slate-700 text-left font-bold text-slate-700 dark:text-slate-200 min-w-[135px]">
                            <span className="inline-flex items-center">
                              Joining Date *
                              <ColumnTooltip text="Format: YYYY-MM-DD (e.g. 2026-12-08)." />
                            </span>
                          </th>
                        </>
                      )}
                      <th className="py-2 px-2.5 text-center font-bold text-slate-600 dark:text-slate-300 w-24">
                        <span className="inline-flex items-center">
                          Actions
                          <ColumnTooltip text="Duplicate row or remove row from the grid." />
                        </span>
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                    {bulkRows.map((row, idx) => {
                      const isSaved = row.rowStatus === "saved";
                      const isErr = row.rowStatus === "error";
                      return (
                        <tr
                          key={idx}
                          className={`${isSaved
                              ? "bg-emerald-50/70 dark:bg-emerald-950/20"
                              : isErr
                                ? "bg-rose-50/70 dark:bg-rose-950/20"
                                : "hover:bg-slate-50/70 dark:hover:bg-slate-800/30"
                            }`}
                          title={row.rowError || undefined}
                        >
                          <td className="px-2.5 py-1.5 border-r border-slate-200 dark:border-slate-800 text-center font-mono text-slate-400">
                            {row.rowStatus === "saving" ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin mx-auto text-[#36B4FF]" />
                            ) : isSaved ? (
                              <CheckCircle2 className="w-3.5 h-3.5 mx-auto text-emerald-600" />
                            ) : (
                              idx + 1
                            )}
                          </td>

                          {variant === "jml" ? (
                            <>
                              <td className="p-0 border-r border-slate-200 dark:border-slate-800">
                                <input
                                  type="text"
                                  disabled={isSaved}
                                  value={row.name}
                                  onPaste={(e) => handleBulkPaste(e, idx, "name")}
                                  onChange={(e) => updateBulkCell(idx, "name", e.target.value)}
                                  placeholder="Full name"
                                  className="w-full px-2.5 py-2 bg-transparent focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:ring-1 focus:ring-inset focus:ring-[#36B4FF]"
                                />
                              </td>
                              <td className="p-0 border-r border-slate-200 dark:border-slate-800">
                                <input
                                  type="email"
                                  disabled={isSaved}
                                  value={row.email}
                                  onPaste={(e) => handleBulkPaste(e, idx, "email")}
                                  onChange={(e) => updateBulkCell(idx, "email", e.target.value)}
                                  placeholder="email@mantracare.com"
                                  className="w-full px-2.5 py-2 bg-transparent focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:ring-1 focus:ring-inset focus:ring-[#36B4FF]"
                                />
                              </td>
                              <td className="p-0 border-r border-slate-200 dark:border-slate-800">
                                <input
                                  type="tel"
                                  disabled={isSaved}
                                  value={row.phone}
                                  onPaste={(e) => handleBulkPaste(e, idx, "phone")}
                                  onChange={(e) => updateBulkCell(idx, "phone", e.target.value)}
                                  placeholder="+91 ..."
                                  className="w-full px-2.5 py-2 bg-transparent focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:ring-1 focus:ring-inset focus:ring-[#36B4FF]"
                                />
                              </td>
                              <td className="p-0 border-r border-slate-200 dark:border-slate-800">
                                <input
                                  type="date"
                                  disabled={isSaved}
                                  value={row.dateOfBirth}
                                  onPaste={(e) => handleBulkPaste(e, idx, "dateOfBirth")}
                                  onChange={(e) => updateBulkCell(idx, "dateOfBirth", e.target.value)}
                                  className="w-full px-2 py-2 bg-transparent focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:ring-1 focus:ring-inset focus:ring-[#36B4FF]"
                                />
                              </td>
                              <td className="p-0 border-r border-slate-200 dark:border-slate-800">
                                <select
                                  disabled={isSaved}
                                  value={row.gender}
                                  onPaste={(e) => handleBulkPaste(e, idx, "gender")}
                                  onChange={(e) => updateBulkCell(idx, "gender", e.target.value)}
                                  className="w-full px-2 py-2 bg-transparent focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:ring-1 focus:ring-inset focus:ring-[#36B4FF]"
                                >
                                  <option value="">Select</option>
                                  {GENDER_OPTIONS.map((g) => (
                                    <option key={g} value={g}>
                                      {g}
                                    </option>
                                  ))}
                                </select>
                              </td>
                              <td className="p-0 border-r border-slate-200 dark:border-slate-800">
                                <select
                                  disabled={isSaved}
                                  value={row.jobTitle}
                                  onPaste={(e) => handleBulkPaste(e, idx, "jobTitle")}
                                  onChange={(e) => updateBulkCell(idx, "jobTitle", e.target.value)}
                                  className="w-full px-2 py-2 bg-transparent focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:ring-1 focus:ring-inset focus:ring-[#36B4FF]"
                                >
                                  <option value="">Select</option>
                                  {JML_POSITIONS.map((p) => (
                                    <option key={p} value={p}>
                                      {p}
                                    </option>
                                  ))}
                                </select>
                              </td>
                            </>
                          ) : (
                            <>
                              <td className="p-0 border-r border-slate-200 dark:border-slate-800">
                                <input
                                  type="text"
                                  disabled={isSaved}
                                  value={row.name}
                                  onPaste={(e) => handleBulkPaste(e, idx, "name")}
                                  onChange={(e) => updateBulkCell(idx, "name", e.target.value)}
                                  placeholder="Full name"
                                  className="w-full px-2.5 py-2 bg-transparent focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:ring-1 focus:ring-inset focus:ring-[#36B4FF]"
                                />
                              </td>
                              <td className="p-0 border-r border-slate-200 dark:border-slate-800">
                                <input
                                  type="email"
                                  disabled={isSaved}
                                  value={row.email}
                                  onPaste={(e) => handleBulkPaste(e, idx, "email")}
                                  onChange={(e) => updateBulkCell(idx, "email", e.target.value)}
                                  placeholder="work@mantracare.com"
                                  className="w-full px-2.5 py-2 bg-transparent focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:ring-1 focus:ring-inset focus:ring-[#36B4FF]"
                                />
                              </td>
                              <td className="p-0 border-r border-slate-200 dark:border-slate-800">
                                <input
                                  type="text"
                                  disabled={isSaved}
                                  value={row.employeeCode}
                                  onPaste={(e) => handleBulkPaste(e, idx, "employeeCode")}
                                  onChange={(e) =>
                                    updateBulkCell(idx, "employeeCode", e.target.value.toUpperCase())
                                  }
                                  placeholder="Auto if empty"
                                  className="w-full px-2.5 py-2 bg-transparent font-mono uppercase focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:ring-1 focus:ring-inset focus:ring-[#36B4FF]"
                                />
                              </td>
                              <td className="p-0 border-r border-slate-200 dark:border-slate-800">
                                <input
                                  type="text"
                                  disabled={isSaved}
                                  value={row.jobTitle}
                                  onPaste={(e) => handleBulkPaste(e, idx, "jobTitle")}
                                  onChange={(e) => updateBulkCell(idx, "jobTitle", e.target.value)}
                                  placeholder="Job title"
                                  className="w-full px-2.5 py-2 bg-transparent focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:ring-1 focus:ring-inset focus:ring-[#36B4FF]"
                                />
                              </td>
                              <td className="p-0 border-r border-slate-200 dark:border-slate-800">
                                <select
                                  disabled={isSaved}
                                  value={row.departmentId}
                                  onPaste={(e) => handleBulkPaste(e, idx, "departmentId")}
                                  onChange={(e) => updateBulkCell(idx, "departmentId", e.target.value)}
                                  className="w-full px-2 py-2 bg-transparent focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:ring-1 focus:ring-inset focus:ring-[#36B4FF]"
                                >
                                  <option value="">Select Dept</option>
                                  {deptOptions.map((d) => (
                                    <option key={d.id} value={d.id}>
                                      {d.name}
                                    </option>
                                  ))}
                                </select>
                              </td>
                              <td className="p-0 border-r border-slate-200 dark:border-slate-800">
                                <select
                                  disabled={isSaved}
                                  value={row.locationId}
                                  onPaste={(e) => handleBulkPaste(e, idx, "locationId")}
                                  onChange={(e) => updateBulkCell(idx, "locationId", e.target.value)}
                                  className="w-full px-2 py-2 bg-transparent focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:ring-1 focus:ring-inset focus:ring-[#36B4FF]"
                                >
                                  <option value="">Select Loc</option>
                                  {locOptions.map((l) => (
                                    <option key={l.id} value={l.id}>
                                      {l.name}
                                    </option>
                                  ))}
                                </select>
                              </td>
                              <td className="p-0 border-r border-slate-200 dark:border-slate-800">
                                <select
                                  disabled={isSaved}
                                  value={row.employmentType}
                                  onPaste={(e) => handleBulkPaste(e, idx, "employmentType")}
                                  onChange={(e) =>
                                    updateBulkCell(idx, "employmentType", e.target.value)
                                  }
                                  className="w-full px-2 py-2 bg-transparent focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:ring-1 focus:ring-inset focus:ring-[#36B4FF]"
                                >
                                  <option value="FULL_TIME">Full Time</option>
                                  <option value="PART_TIME">Part Time</option>
                                  <option value="CONTRACT">Contract</option>
                                  <option value="INTERN">Intern</option>
                                </select>
                              </td>
                              <td className="p-0 border-r border-slate-200 dark:border-slate-800">
                                <input
                                  type="date"
                                  disabled={isSaved}
                                  value={row.joinedDate}
                                  onPaste={(e) => handleBulkPaste(e, idx, "joinedDate")}
                                  onChange={(e) => updateBulkCell(idx, "joinedDate", e.target.value)}
                                  className="w-full px-2 py-2 bg-transparent focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:ring-1 focus:ring-inset focus:ring-[#36B4FF]"
                                />
                              </td>
                            </>
                          )}

                          <td className="px-2 py-1 text-center">
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                disabled={isSaved}
                                onClick={() =>
                                  setBulkRows((prev) => {
                                    const copy: EmployeeFormRow = {
                                      ...row,
                                      employeeCode: "",
                                      email: "",
                                      rowStatus: "idle",
                                      rowError: undefined,
                                    };
                                    const next = [...prev];
                                    next.splice(idx + 1, 0, copy);
                                    return next;
                                  })
                                }
                                title="Duplicate row"
                                className="p-1 rounded text-slate-400 hover:text-[#293381] dark:hover:text-[#36B4FF] disabled:opacity-30"
                              >
                                <Copy className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                disabled={bulkRows.length === 1}
                                onClick={() =>
                                  setBulkRows((prev) => prev.filter((_, i) => i !== idx))
                                }
                                title="Remove row"
                                className="p-1 rounded text-slate-400 hover:text-rose-600 disabled:opacity-30"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </HorizontalScrollTable>

              {bulkRows.some((r) => r.rowError) && (
                <div className="space-y-1">
                  {bulkRows.map((r, i) =>
                    r.rowError ? (
                      <div key={i} className="text-[11px] text-rose-600 dark:text-rose-400">
                        Row {i + 1}: {r.rowError}
                      </div>
                    ) : null
                  )}
                </div>
              )}
            </div>

            <div className="px-6 py-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-3 shrink-0">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 text-sm font-medium transition"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={creating}
                className="px-4 py-2 rounded-lg bg-[#293381] hover:bg-[#1F2664] text-white text-sm font-semibold transition flex items-center gap-2 disabled:opacity-50"
              >
                {creating && <Loader2 className="w-4 h-4 animate-spin" />}
                Save Employees ({bulkRows.filter((r) => isRowFilled(r) && r.rowStatus !== "saved").length})
              </button>
            </div>
          </form>
        ) : (
          <div className="flex-1 overflow-y-auto p-6">
            <EmployeeGuideBook onOpenSpreadsheet={() => setEntryMode("bulk")} />
          </div>
        )}
      </div>
    </div>
  );
}
