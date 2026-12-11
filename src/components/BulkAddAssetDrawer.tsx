"use client";

import React, { useEffect, useState } from "react";
import {
  AlertCircle,
  BookOpen,
  Boxes,
  Check,
  CheckCircle2,
  ClipboardPaste,
  Copy,
  Eraser,
  HelpCircle,
  Loader2,
  Plus,
  Table as TableIcon,
  Trash2,
  X,
} from "lucide-react";
import { HorizontalScrollTable } from "@/components/HorizontalScrollTable";

interface BulkAddAssetDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
  organizationId?: string;
}

type TagType = "MODEL_NO" | "SERIAL_NO" | "IMEI_NO" | "OTHERS";

interface BulkAssetRow {
  category: "HARDWARE" | "SOFTWARE";
  assetType: string;
  brand: string;
  tagType: TagType;
  customLabel: string;
  tagValue: string;
  vendor: string;
  purchasedOn: string;
  quantity: string;
}

interface RowState {
  status: "idle" | "saving" | "saved" | "error";
  error?: string;
}

const createEmptyAssetRow = (): BulkAssetRow => ({
  category: "HARDWARE",
  assetType: "",
  brand: "",
  tagType: "MODEL_NO",
  customLabel: "",
  tagValue: "",
  vendor: "",
  purchasedOn: new Date().toISOString().slice(0, 10),
  quantity: "1",
});

const isRowBlank = (r: BulkAssetRow) =>
  !r.assetType.trim() && !r.brand.trim() && !r.tagValue.trim() && !r.vendor.trim();

const isUniqueTagType = (t: TagType) => t === "SERIAL_NO" || t === "IMEI_NO";

function parseCategory(val: string): "HARDWARE" | "SOFTWARE" {
  const v = val.trim().toLowerCase();
  return v.includes("soft") ? "SOFTWARE" : "HARDWARE";
}

function parseTagType(val: string): TagType {
  const v = val.trim().toLowerCase();
  if (v.includes("serial")) return "SERIAL_NO";
  if (v.includes("imei")) return "IMEI_NO";
  if (v.includes("other")) return "OTHERS";
  return "MODEL_NO";
}

export default function BulkAddAssetDrawer({
  isOpen,
  onClose,
  onSuccess,
  organizationId,
}: BulkAddAssetDrawerProps) {
  const [activeTab, setActiveTab] = useState<"spreadsheet" | "guide">("spreadsheet");
  const [rows, setRows] = useState<BulkAssetRow[]>([
    createEmptyAssetRow(),
    createEmptyAssetRow(),
    createEmptyAssetRow(),
  ]);
  const [rowStates, setRowStates] = useState<RowState[]>([
    { status: "idle" },
    { status: "idle" },
    { status: "idle" },
  ]);
  const [saving, setSaving] = useState(false);
  const [copiedGrid, setCopiedGrid] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const updateRow = (idx: number, patch: Partial<BulkAssetRow>) => {
    setRows((prev) =>
      prev.map((r, i) => {
        if (i !== idx) return r;
        const next = { ...r, ...patch };
        if (isUniqueTagType(next.tagType)) {
          next.quantity = "1";
        }
        return next;
      })
    );
    setRowStates((prev) =>
      prev.map((s, i) => (i === idx && s.status === "error" ? { status: "idle" } : s))
    );
  };

  const addRows = (count: number) => {
    setRows((prev) => [...prev, ...Array.from({ length: count }, createEmptyAssetRow)]);
    setRowStates((prev) => [
      ...prev,
      ...Array.from({ length: count }, () => ({ status: "idle" as const })),
    ]);
  };

  const removeRow = (idx: number) => {
    if (rows.length <= 1) {
      setRows([createEmptyAssetRow()]);
      setRowStates([{ status: "idle" }]);
      return;
    }
    setRows((prev) => prev.filter((_, i) => i !== idx));
    setRowStates((prev) => prev.filter((_, i) => i !== idx));
  };

  const clearBlankRows = () => {
    const keptIndices = rows
      .map((r, idx) => (!isRowBlank(r) ? idx : -1))
      .filter((idx) => idx !== -1);
    if (keptIndices.length === 0) {
      setRows([createEmptyAssetRow()]);
      setRowStates([{ status: "idle" }]);
      return;
    }
    setRows(keptIndices.map((idx) => rows[idx]));
    setRowStates(keptIndices.map((idx) => rowStates[idx]));
  };

  const clearAllRows = () => {
    setRows([createEmptyAssetRow(), createEmptyAssetRow(), createEmptyAssetRow()]);
    setRowStates([{ status: "idle" }, { status: "idle" }, { status: "idle" }]);
  };

  const handleCopyGrid = async () => {
    const today = new Date().toISOString().slice(0, 10);
    const header = [
      "Category",
      "Asset Type",
      "Brand",
      "Tag Type",
      "Tag Name (If Others)",
      "Tag Value",
      "Vendor",
      "Purchased On",
      "Quantity",
    ].join("\t");
    const examples = [
      ["Hardware", "Mouse", "Logitech", "Model No", "", "MX Master 3S", "Amazon", today, "10"].join("\t"),
      ["Hardware", "Laptop", "Apple", "Serial No", "", "C02XYZ9812", "Apple Store", today, "1"].join("\t"),
      ["Hardware", "Phone", "Samsung", "IMEI No", "", "356938035643809", "Croma", today, "1"].join("\t"),
      ["Software", "Workspace", "Google", "Others", "License Key", "GW-ENT-2026-01", "Google Cloud", today, "25"].join("\t"),
    ];
    try {
      await navigator.clipboard.writeText(`${header}\n${examples.join("\n")}`);
      setCopiedGrid(true);
      setTimeout(() => setCopiedGrid(false), 2000);
    } catch {}
  };

  const applyPastedText = (text: string, startRow: number, startCol: number) => {
    if (!text || (!text.includes("\t") && !text.includes("\n"))) return false;

    let lines = text
      .replace(/\r\n/g, "\n")
      .replace(/\r/g, "\n")
      .split("\n")
      .filter((l) => l.trim().length > 0);

    if (lines.length === 0) return false;

    // Skip pasted header row if user copied starting from row 1
    if (
      lines[0].toLowerCase().includes("category") &&
      lines[0].toLowerCase().includes("asset type")
    ) {
      lines = lines.slice(1);
    }
    if (lines.length === 0) return false;

    const neededRows = startRow + lines.length;
    const nextRows = [...rows];
    const nextStates = [...rowStates];
    while (nextRows.length < neededRows) {
      nextRows.push(createEmptyAssetRow());
      nextStates.push({ status: "idle" });
    }

    const colKeys: (keyof BulkAssetRow)[] = [
      "category",
      "assetType",
      "brand",
      "tagType",
      "customLabel",
      "tagValue",
      "vendor",
      "purchasedOn",
      "quantity",
    ];

    lines.forEach((line, rOffset) => {
      const cells = line.split("\t");
      const rIdx = startRow + rOffset;
      const row = { ...nextRows[rIdx] };

      cells.forEach((cellVal, cOffset) => {
        const colIdx = startCol + cOffset;
        if (colIdx >= colKeys.length) return;
        const key = colKeys[colIdx];
        const trimmed = cellVal.trim();
        if (key === "category") row.category = parseCategory(trimmed);
        else if (key === "tagType") row.tagType = parseTagType(trimmed);
        else if (key === "quantity") row.quantity = trimmed || "1";
        else if (key === "purchasedOn") row.purchasedOn = trimmed || row.purchasedOn;
        else (row[key] as string) = trimmed;
      });

      if (isUniqueTagType(row.tagType)) {
        row.quantity = "1";
      }
      nextRows[rIdx] = row;
      nextStates[rIdx] = { status: "idle" };
    });

    setRows(nextRows);
    setRowStates(nextStates);
    return true;
  };

  const handlePaste = (
    e: React.ClipboardEvent,
    startRow: number,
    startCol: number
  ) => {
    const text = e.clipboardData.getData("text/plain");
    if (applyPastedText(text, startRow, startCol)) {
      e.preventDefault();
      e.stopPropagation();
    }
  };

  const handlePasteFromClipboard = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text) {
        const firstEmptyIdx = rows.findIndex((r) => isRowBlank(r));
        const targetRow = firstEmptyIdx === -1 ? rows.length : firstEmptyIdx;
        applyPastedText(text, targetRow, 0);
      }
    } catch {}
  };

  const readyCount = rows.filter(
    (r, idx) => !isRowBlank(r) && rowStates[idx]?.status !== "saved"
  ).length;

  const handleSaveAll = async () => {
    const activeOrgId =
      organizationId ||
      (typeof window !== "undefined"
        ? window.localStorage.getItem("payroll_selected_company_id") || ""
        : "");

    setSaving(true);
    let anySaved = false;
    let allSucceeded = true;

    for (let i = 0; i < rows.length; i++) {
      const r = rows[i];
      if (isRowBlank(r) || rowStates[i]?.status === "saved") continue;

      if (!r.assetType.trim() || !r.brand.trim() || !r.tagValue.trim() || !r.vendor.trim() || !r.purchasedOn) {
        setRowStates((prev) =>
          prev.map((s, idx) =>
            idx === i ? { status: "error", error: "All required fields must be filled" } : s
          )
        );
        allSucceeded = false;
        continue;
      }

      setRowStates((prev) =>
        prev.map((s, idx) => (idx === i ? { status: "saving" } : s))
      );

      try {
        const effectiveQty = isUniqueTagType(r.tagType)
          ? 1
          : Math.max(1, parseInt(r.quantity, 10) || 1);

        const res = await fetch("/payroll/api/it/inventory", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ...(activeOrgId ? { organizationId: activeOrgId } : {}),
            assetCategory: r.category,
            assetType: r.assetType.trim(),
            brand: r.brand.trim(),
            vendor: r.vendor.trim(),
            purchasedOn: r.purchasedOn,
            quantity: effectiveQty,
            tags: [
              {
                type: r.tagType,
                ...(r.tagType === "OTHERS" && r.customLabel.trim()
                  ? { customLabel: r.customLabel.trim() }
                  : {}),
                value: r.tagValue.trim(),
              },
            ],
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Failed to save row");

        anySaved = true;
        setRowStates((prev) =>
          prev.map((s, idx) => (idx === i ? { status: "saved" } : s))
        );
      } catch (err: any) {
        allSucceeded = false;
        setRowStates((prev) =>
          prev.map((s, idx) =>
            idx === i ? { status: "error", error: err?.message || "Save failed" } : s
          )
        );
      }
    }

    setSaving(false);
    if (anySaved && onSuccess) onSuccess();
    if (anySaved && allSucceeded) {
      setTimeout(() => {
        setRows([createEmptyAssetRow(), createEmptyAssetRow(), createEmptyAssetRow()]);
        setRowStates([{ status: "idle" }, { status: "idle" }, { status: "idle" }]);
        onClose();
      }, 400);
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-[105] flex justify-end bg-slate-900/45 backdrop-blur-[2px]"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-5xl h-full bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col"
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#293381]/10 dark:bg-[#36B4FF]/15 text-[#293381] dark:text-[#36B4FF] flex items-center justify-center">
              <Boxes className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold text-[#293381] dark:text-white">
                Bulk Add Asset Stock
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Add multiple hardware or software assets at once or paste from Excel / Google Sheets.
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Mode Tabs */}
        <div className="px-6 pt-3 pb-2 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="inline-flex gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl">
            <button
              type="button"
              onClick={() => setActiveTab("spreadsheet")}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                activeTab === "spreadsheet"
                  ? "bg-white dark:bg-slate-900 text-[#293381] dark:text-[#36B4FF] shadow-sm"
                  : "text-slate-600 dark:text-slate-400"
              }`}
            >
              <TableIcon className="w-3.5 h-3.5" />
              Spreadsheet
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("guide")}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                activeTab === "guide"
                  ? "bg-white dark:bg-slate-900 text-[#293381] dark:text-[#36B4FF] shadow-sm"
                  : "text-slate-600 dark:text-slate-400"
              }`}
            >
              <BookOpen className="w-3.5 h-3.5" />
              Guide Book
            </button>
          </div>
          <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            {readyCount} row(s) ready
          </span>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {activeTab === "spreadsheet" ? (
            <>
              {/* Toolbar */}
              <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-2">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => addRows(1)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#293381] text-white text-xs font-semibold"
                  >
                    <Plus className="w-3.5 h-3.5" /> 1
                  </button>
                  <button
                    type="button"
                    onClick={() => addRows(5)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200"
                  >
                    <Plus className="w-3.5 h-3.5" /> 5
                  </button>
                  <button
                    type="button"
                    onClick={handleCopyGrid}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200"
                  >
                    {copiedGrid ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                    {copiedGrid ? "Copied" : "Copy Grid"}
                  </button>
                  <button
                    type="button"
                    onClick={handlePasteFromClipboard}
                    title="Paste copied rows starting from Category (Column 1)"
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-[#36B4FF]"
                  >
                    <ClipboardPaste className="w-3.5 h-3.5" />
                    Paste
                  </button>
                  <button
                    type="button"
                    onClick={clearBlankRows}
                    title="Clear blank rows"
                    className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300"
                  >
                    <Eraser className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={clearAllRows}
                    title="Clear all data"
                    aria-label="Clear all data"
                    className="p-1.5 rounded-lg border border-rose-200 dark:border-rose-800/60 bg-white dark:bg-slate-900 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                <span
                  title="Paste rows/columns directly from Excel or Google Sheets (Ctrl+V / Cmd+V)"
                  className="inline-flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400"
                >
                  <HelpCircle className="w-3.5 h-3.5" />
                  Paste from Excel / Sheets supported
                </span>
              </div>

              {/* Grid */}
              <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                <HorizontalScrollTable>
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-800 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                        <th className="py-2.5 px-2.5 w-10 text-center">#</th>
                        <th className="py-2.5 px-2.5 min-w-[110px]">Category *</th>
                        <th className="py-2.5 px-2.5 min-w-[125px]">Asset Type *</th>
                        <th className="py-2.5 px-2.5 min-w-[115px]">Brand *</th>
                        <th className="py-2.5 px-2.5 min-w-[120px]">Tag Type *</th>
                        <th className="py-2.5 px-2.5 min-w-[135px]">Tag Name (If Others)</th>
                        <th className="py-2.5 px-2.5 min-w-[140px]">Tag Value *</th>
                        <th className="py-2.5 px-2.5 min-w-[120px]">Vendor *</th>
                        <th className="py-2.5 px-2.5 min-w-[130px]">Purchased On *</th>
                        <th className="py-2.5 px-2.5 min-w-[88px] whitespace-nowrap">Qty *</th>
                        <th className="py-2.5 px-2.5 w-10"></th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {rows.map((row, idx) => {
                        const st = rowStates[idx] || { status: "idle" };
                        const lockQty = isUniqueTagType(row.tagType);
                        return (
                          <tr
                            key={idx}
                            onPaste={(e) => handlePaste(e, idx, 0)}
                            className={
                              st.status === "saved"
                                ? "bg-emerald-50/40 dark:bg-emerald-950/20"
                                : st.status === "error"
                                ? "bg-rose-50/40 dark:bg-rose-950/20"
                                : "bg-white dark:bg-slate-900"
                            }
                          >
                            <td className="py-2 px-2.5 text-center font-mono text-[11px] text-slate-400">
                              {st.status === "saving" ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin mx-auto text-[#36B4FF]" />
                              ) : st.status === "saved" ? (
                                <CheckCircle2 className="w-3.5 h-3.5 mx-auto text-emerald-600" />
                              ) : st.status === "error" ? (
                                <span title={st.error}>
                                  <AlertCircle className="w-3.5 h-3.5 mx-auto text-rose-500" />
                                </span>
                              ) : (
                                idx + 1
                              )}
                            </td>
                            <td className="p-1.5">
                              <select
                                value={row.category}
                                disabled={st.status === "saved"}
                                onPaste={(e) => handlePaste(e, idx, 0)}
                                onChange={(e) =>
                                  updateRow(idx, {
                                    category: e.target.value as "HARDWARE" | "SOFTWARE",
                                  })
                                }
                                className="w-full px-2 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-transparent text-xs"
                              >
                                <option value="HARDWARE">Hardware</option>
                                <option value="SOFTWARE">Software</option>
                              </select>
                            </td>
                            <td className="p-1.5">
                              <input
                                value={row.assetType}
                                disabled={st.status === "saved"}
                                onPaste={(e) => handlePaste(e, idx, 1)}
                                onChange={(e) => updateRow(idx, { assetType: e.target.value })}
                                placeholder="Mouse, Laptop"
                                className="w-full px-2 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-transparent text-xs"
                              />
                            </td>
                            <td className="p-1.5">
                              <input
                                value={row.brand}
                                disabled={st.status === "saved"}
                                onPaste={(e) => handlePaste(e, idx, 2)}
                                onChange={(e) => updateRow(idx, { brand: e.target.value })}
                                placeholder="Logitech, Apple"
                                className="w-full px-2 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-transparent text-xs"
                              />
                            </td>
                            <td className="p-1.5">
                              <select
                                value={row.tagType}
                                disabled={st.status === "saved"}
                                onPaste={(e) => handlePaste(e, idx, 3)}
                                onChange={(e) =>
                                  updateRow(idx, { tagType: e.target.value as TagType })
                                }
                                className="w-full px-2 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-transparent text-xs"
                              >
                                <option value="MODEL_NO">Model No</option>
                                <option value="SERIAL_NO">Serial No</option>
                                <option value="IMEI_NO">IMEI No</option>
                                <option value="OTHERS">Others</option>
                              </select>
                            </td>
                            <td className="p-1.5">
                              <input
                                value={row.customLabel}
                                disabled={row.tagType !== "OTHERS" || st.status === "saved"}
                                onPaste={(e) => handlePaste(e, idx, 4)}
                                onChange={(e) => updateRow(idx, { customLabel: e.target.value })}
                                placeholder={row.tagType === "OTHERS" ? "e.g. License Key" : "—"}
                                className="w-full px-2 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-transparent text-xs disabled:opacity-45 disabled:cursor-not-allowed"
                              />
                            </td>
                            <td className="p-1.5">
                              <input
                                value={row.tagValue}
                                disabled={st.status === "saved"}
                                onPaste={(e) => handlePaste(e, idx, 5)}
                                onChange={(e) => updateRow(idx, { tagValue: e.target.value })}
                                placeholder="Value"
                                className="w-full px-2 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-transparent text-xs"
                              />
                            </td>
                            <td className="p-1.5">
                              <input
                                value={row.vendor}
                                disabled={st.status === "saved"}
                                onPaste={(e) => handlePaste(e, idx, 6)}
                                onChange={(e) => updateRow(idx, { vendor: e.target.value })}
                                placeholder="Amazon"
                                className="w-full px-2 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-transparent text-xs"
                              />
                            </td>
                            <td className="p-1.5">
                              <input
                                type="date"
                                value={row.purchasedOn}
                                disabled={st.status === "saved"}
                                onPaste={(e) => handlePaste(e, idx, 7)}
                                onChange={(e) => updateRow(idx, { purchasedOn: e.target.value })}
                                className="w-full px-2 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-transparent text-xs"
                              />
                            </td>
                            <td className="p-1.5">
                              <input
                                type="number"
                                min={1}
                                max={lockQty ? 1 : 500}
                                disabled={lockQty || st.status === "saved"}
                                value={lockQty ? "1" : row.quantity}
                                onPaste={(e) => handlePaste(e, idx, 8)}
                                onChange={(e) => updateRow(idx, { quantity: e.target.value })}
                                className="w-full min-w-[68px] px-2 py-1.5 text-center rounded border border-slate-200 dark:border-slate-700 bg-transparent text-xs disabled:opacity-60 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                              />
                            </td>
                            <td className="p-1.5 text-center">
                              <button
                                type="button"
                                onClick={() => removeRow(idx)}
                                className="p-1 text-slate-400 hover:text-rose-600"
                                title="Remove row"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </HorizontalScrollTable>
              </div>
            </>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 text-xs">
              <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40 space-y-1.5">
                <h4 className="font-bold text-[#293381] dark:text-[#36B4FF]">
                  1. Copy Grid & Example Rows
                </h4>
                <p className="text-slate-600 dark:text-slate-300">
                  Click <strong>Copy Grid</strong> to copy the exact column headers along with <strong>4 example rows</strong> (one each for <code>Model No</code>, <code>Serial No</code>, <code>IMEI No</code>, and <code>Others</code>). Fill your data in Excel / Google Sheets, then paste into any cell with <kbd>Ctrl+V</kbd> / <kbd>Cmd+V</kbd>.
                </p>
              </div>
              <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40 space-y-1.5">
                <h4 className="font-bold text-[#293381] dark:text-[#36B4FF]">
                  2. How &ldquo;Tag Name (If Others)&rdquo; Works
                </h4>
                <p className="text-slate-600 dark:text-slate-300">
                  Leave <strong>Tag Name</strong> blank for <code>Model No</code>, <code>Serial No</code>, or <code>IMEI No</code>. Only fill <strong>Tag Name</strong> when <strong>Tag Type</strong> is <code>Others</code> (for example: <em>License Key</em>, <em>MAC Address</em>, or <em>Part No</em>).
                </p>
              </div>
              <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40 space-y-1.5">
                <h4 className="font-bold text-[#293381] dark:text-[#36B4FF]">
                  3. Tag Type & Quantity Lock
                </h4>
                <p className="text-slate-600 dark:text-slate-300">
                  For <strong>Serial No</strong> or <strong>IMEI No</strong>, quantity is locked to <strong>1</strong> because each identifier belongs to a single device. Use <strong>Model No</strong> or <strong>Others</strong> for multi-quantity batches.
                </p>
              </div>
              <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40 space-y-1.5">
                <h4 className="font-bold text-[#293381] dark:text-[#36B4FF]">
                  4. Safe Row-by-Row Saving
                </h4>
                <p className="text-slate-600 dark:text-slate-300">
                  Select <strong>Hardware</strong> for physical items or <strong>Software</strong> for licenses. Each row saves sequentially with live status icons — saved rows stay green so only failed rows need fixing.
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2.5 bg-slate-50/70 dark:bg-slate-800/30">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={saving || readyCount === 0}
            onClick={handleSaveAll}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#293381] hover:bg-[#1F2664] text-white text-xs font-semibold disabled:opacity-60"
          >
            {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            Save Assets ({readyCount})
          </button>
        </div>
      </div>
    </div>
  );
}
