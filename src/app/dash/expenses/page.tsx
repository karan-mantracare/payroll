"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  FileText,
  Loader2,
  Paperclip,
  Plus,
  Receipt,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { HorizontalScrollTable } from "@/components/HorizontalScrollTable";
import ActivityLogsModal from "@/components/ActivityLogsModal";
import { InfoTooltip } from "@/components/InfoTooltip";

type ExpenseKind = "COMPANY_EXPENSE" | "ADVANCE_REQUEST" | "REIMBURSEMENT";

interface ExpenseRow {
  id: string;
  expenseKind: ExpenseKind;
  title: string;
  category: string;
  amount: number;
  currency: string;
  expenseDate: string;
  vendor?: string | null;
  description: string;
  attachmentName?: string | null;
  attachmentData?: string | null;
  status: string;
  reviewedBy?: string | null;
  reviewNotes?: string | null;
  createdAt: number;
}

const KIND_BADGE: Record<ExpenseKind, { label: string; cls: string }> = {
  COMPANY_EXPENSE: {
    label: "Company Paid",
    cls: "bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/40 dark:text-indigo-300 dark:border-indigo-800",
  },
  ADVANCE_REQUEST: {
    label: "Expense Approval",
    cls: "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-800",
  },
  REIMBURSEMENT: {
    label: "Reimbursement",
    cls: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800",
  },
};

const STATUS_BADGE: Record<string, string> = {
  PENDING: "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800",
  APPROVED: "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-800",
  PAID: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800",
  RECORDED: "bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700",
  REJECTED: "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800",
};

function formatCurrency(val: number) {
  return `₹${Number(val || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
}

export default function MyExpensesPage() {
  const [expenses, setExpenses] = useState<ExpenseRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<"ALL" | ExpenseKind>("ALL");
  const [toast, setToast] = useState<{ type: "success" | "error"; text: string } | null>(null);

  // Modal state
  const [showModal, setShowModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const todayStr = new Date().toISOString().slice(0, 10);
  const [form, setForm] = useState({
    expenseDate: todayStr,
    paidBy: "SELF" as "SELF" | "COMPANY",
    title: "",
    category: "Travel",
    amount: "",
    vendor: "",
    description: "",
    attachmentName: "",
    attachmentData: "",
  });

  const isPreviousDate = Boolean(form.expenseDate && form.expenseDate < todayStr);
  const isTodayOrPast = Boolean(form.expenseDate && form.expenseDate <= todayStr);
  const derivedExpenseKind: ExpenseKind = !isTodayOrPast
    ? "ADVANCE_REQUEST"
    : form.paidBy === "SELF"
    ? "REIMBURSEMENT"
    : "COMPANY_EXPENSE";

  // Attachment preview & Logs modal
  const [previewDoc, setPreviewDoc] = useState<{ name: string; data: string } | null>(null);
  const [logsModal, setLogsModal] = useState<{
    title: string;
    subtitle: string;
    entityId: string;
  } | null>(null);

  const showToast = (type: "success" | "error", text: string) => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 4000);
  };

  const getActiveOrgId = () =>
    typeof window !== "undefined"
      ? window.localStorage.getItem("payroll_selected_company_id") || ""
      : "";

  const fetchExpenses = useCallback(async () => {
    setLoading(true);
    try {
      const orgId = getActiveOrgId();
      const qs = orgId ? `?organizationId=${encodeURIComponent(orgId)}` : "";
      const res = await fetch(`/payroll/api/expenses${qs}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load expenses");
      setExpenses(data.expenses || []);
    } catch (err: any) {
      showToast("error", err?.message || "Failed to load expenses");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchExpenses();
  }, [fetchExpenses]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (previewDoc) setPreviewDoc(null);
      else if (showModal) setShowModal(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [previewDoc, showModal]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 3 * 1024 * 1024) {
      showToast("error", "File size must be under 3 MB.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setForm((prev) => ({
        ...prev,
        attachmentName: file.name,
        attachmentData: String(reader.result || ""),
      }));
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const orgId = getActiveOrgId();
      const res = await fetch("/payroll/api/expenses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(orgId ? { organizationId: orgId } : {}),
          expenseKind: derivedExpenseKind,
          title: form.title,
          category: form.category,
          amount: Number(form.amount),
          expenseDate: form.expenseDate,
          vendor: form.vendor,
          description: form.description,
          attachmentName:
            isTodayOrPast && form.paidBy === "SELF" ? form.attachmentName : "",
          attachmentData:
            isTodayOrPast && form.paidBy === "SELF" ? form.attachmentData : "",
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to submit expense");

      showToast(
        "success",
        derivedExpenseKind === "REIMBURSEMENT"
          ? "Reimbursement claim submitted for approval."
          : derivedExpenseKind === "ADVANCE_REQUEST"
          ? "Expense approval request submitted."
          : "Company-paid expense recorded."
      );
      setShowModal(false);
      window.dispatchEvent(new Event("payroll:approvals-updated"));
      setForm({
        expenseDate: todayStr,
        paidBy: "SELF",
        title: "",
        category: "Travel",
        amount: "",
        vendor: "",
        description: "",
        attachmentName: "",
        attachmentData: "",
      });
      await fetchExpenses();
    } catch (err: any) {
      showToast("error", err?.message || "Failed to submit expense");
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancel = async (id: string) => {
    try {
      const res = await fetch(`/payroll/api/expenses?id=${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Failed to cancel request");
      showToast("success", "Expense request cancelled.");
      window.dispatchEvent(new Event("payroll:approvals-updated"));
      await fetchExpenses();
    } catch (err: any) {
      showToast("error", err?.message || "Failed to cancel request");
    }
  };

  const filtered = useMemo(() => {
    if (tab === "ALL") return expenses;
    return expenses.filter((e) => e.expenseKind === tab);
  }, [expenses, tab]);

  const metrics = useMemo(() => {
    return expenses.reduce(
      (acc, e) => {
        if (e.expenseKind === "COMPANY_EXPENSE") acc.companySpent += Number(e.amount || 0);
        if (e.status === "PENDING") acc.pending += Number(e.amount || 0);
        if (e.status === "APPROVED" || e.status === "PAID") acc.approved += Number(e.amount || 0);
        return acc;
      },
      { companySpent: 0, pending: 0, approved: 0 }
    );
  }, [expenses]);

  return (
    <div className="space-y-6">
      {toast && (
        <div
          className={`fixed top-5 right-5 z-[110] flex items-center gap-2.5 px-4 py-3 rounded-xl shadow-lg border text-xs font-semibold ${
            toast.type === "success"
              ? "bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/90 dark:text-emerald-200 dark:border-emerald-800"
              : "bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-950/90 dark:text-rose-200 dark:border-rose-800"
          }`}
        >
          {toast.type === "success" ? <CheckCircle2 className="w-4 h-4" /> : <AlertTriangle className="w-4 h-4" />}
          <span>{toast.text}</span>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#293381] dark:text-white tracking-tight flex items-center gap-2">
            <Receipt className="w-6 h-6 text-[#36B4FF]" />
            My Expenses
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            View company expenses made for you, request an advance for approval, or submit reimbursements with receipts.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <InfoTooltip text="Today or past dates let you select Paid By (Self = Reimbursement with proof, Company = Company Paid). Future dates submit an Expense Approval." align="right" />
          <button
            onClick={() => setShowModal(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#293381] hover:bg-[#1F2664] text-white text-xs font-semibold shadow-sm transition"
          >
            <Plus className="w-4 h-4" />
            Add Expense
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 shadow-sm">
          <div className="text-xs font-medium text-slate-500">Company Expenses for Me</div>
          <div className="text-2xl font-bold text-[#293381] dark:text-white mt-1">
            {formatCurrency(metrics.companySpent)}
          </div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 shadow-sm">
          <div className="text-xs font-medium text-slate-500">Pending Approval</div>
          <div className="text-2xl font-bold text-amber-600 dark:text-amber-400 mt-1">
            {formatCurrency(metrics.pending)}
          </div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 shadow-sm">
          <div className="text-xs font-medium text-slate-500">Approved / Reimbursed</div>
          <div className="text-2xl font-bold text-emerald-600 dark:text-emerald-400 mt-1">
            {formatCurrency(metrics.approved)}
          </div>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="inline-flex flex-wrap gap-1.5 bg-slate-100 dark:bg-slate-800/80 p-1 rounded-xl">
        {[
          { id: "ALL", label: "All Expenses" },
          { id: "COMPANY_EXPENSE", label: "Company Paid" },
          { id: "ADVANCE_REQUEST", label: "Expense Approvals" },
          { id: "REIMBURSEMENT", label: "Reimbursements" },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id as any)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
              tab === t.id
                ? "bg-white dark:bg-slate-900 text-[#293381] dark:text-[#36B4FF] shadow-sm"
                : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Expenses Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm overflow-hidden">
        <HorizontalScrollTable>
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/80 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <th className="py-3.5 px-4">Type</th>
                <th className="py-3.5 px-4">Title &amp; Category</th>
                <th className="py-3.5 px-4">Amount</th>
                <th className="py-3.5 px-4">Date</th>
                <th className="py-3.5 px-4">Attachment</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4 text-right">
                  Action
                  <InfoTooltip text="View Logs & Comments or Cancel pending expense requests." align="right" />
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400">
                    <Loader2 className="w-5 h-5 animate-spin mx-auto mb-2 text-[#36B4FF]" />
                    Loading expenses...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400">
                    No expenses found in this view.
                  </td>
                </tr>
              ) : (
                filtered.map((exp) => {
                  const kindMeta = KIND_BADGE[exp.expenseKind] || KIND_BADGE.REIMBURSEMENT;
                  return (
                    <tr key={exp.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40">
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span
                          className={`inline-flex px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${kindMeta.cls}`}
                        >
                          {kindMeta.label}
                        </span>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-[#293381] dark:text-white">{exp.title}</div>
                        <div className="text-[11px] text-slate-400">
                          {exp.category}
                          {exp.vendor ? ` • ${exp.vendor}` : ""} — {exp.description}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 font-bold text-slate-800 dark:text-slate-100 whitespace-nowrap">
                        {formatCurrency(exp.amount)}
                      </td>
                      <td className="py-3.5 px-4 text-slate-500 whitespace-nowrap">{exp.expenseDate}</td>
                      <td className="py-3.5 px-4">
                        {exp.attachmentData ? (
                          <button
                            onClick={() =>
                              setPreviewDoc({
                                name: exp.attachmentName || "Attachment",
                                data: exp.attachmentData!,
                              })
                            }
                            className="inline-flex items-center gap-1 text-[#293381] dark:text-[#36B4FF] hover:underline font-semibold"
                          >
                            <Paperclip className="w-3.5 h-3.5" />
                            <span className="max-w-[120px] truncate">{exp.attachmentName || "View File"}</span>
                          </button>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td className="py-3.5 px-4">
                        <span
                          className={`inline-flex px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                            STATUS_BADGE[exp.status] || STATUS_BADGE.PENDING
                          }`}
                        >
                          {exp.status}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              setLogsModal({
                                title: `${exp.title} — Logs & Comments`,
                                subtitle: `₹${Number(exp.amount || 0).toLocaleString("en-IN")} • ${exp.expenseDate}`,
                                entityId: exp.id,
                              })
                            }
                            title="View Logs & Comments"
                            aria-label="View Logs & Comments"
                            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-[#36B4FF] hover:text-[#293381] dark:hover:text-[#36B4FF] transition"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                          {exp.status === "PENDING" && (
                            <button
                              type="button"
                              onClick={() => handleCancel(exp.id)}
                              title="Cancel Request"
                              aria-label="Cancel Request"
                              className="p-1.5 rounded-lg border border-rose-200 dark:border-rose-800/60 text-rose-600 dark:text-rose-400 hover:bg-rose-50 transition"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </HorizontalScrollTable>
      </div>

      {/* Submit Advance / Reimbursement Modal */}
      {showModal && (
        <div
          onClick={() => setShowModal(false)}
          className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-[2px]"
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleSubmit}
            className="w-full max-w-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden"
          >
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h3 className="text-base font-bold text-[#293381] dark:text-white">
                Add Expense
              </h3>
              <button type="button" onClick={() => setShowModal(false)} className="text-slate-400">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-3.5 text-xs">
              <div>
                <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Date *
                </label>
                <input
                  type="date"
                  required
                  value={form.expenseDate}
                  onChange={(e) => setForm({ ...form, expenseDate: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
                {isPreviousDate ? (
                  <p className="text-[11px] font-medium text-amber-600 dark:text-amber-400 mt-1">
                    You are submitting a previous date expense request
                  </p>
                ) : form.expenseDate > todayStr ? (
                  <p className="text-[11px] font-medium text-blue-600 dark:text-blue-400 mt-1">
                    You are submitting a future date expense request
                  </p>
                ) : null}
              </div>

              {isTodayOrPast && (
                <div>
                  <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                    Paid By *
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {(["SELF", "COMPANY"] as const).map((payer) => (
                      <button
                        key={payer}
                        type="button"
                        onClick={() => setForm({ ...form, paidBy: payer })}
                        className={`py-2 px-3 rounded-lg border font-semibold transition ${
                          form.paidBy === payer
                            ? "bg-[#293381] text-white border-[#293381]"
                            : "bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700"
                        }`}
                      >
                        {payer === "SELF" ? "Self" : "Company"}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Title *
                  </label>
                  <input
                    required
                    value={form.title}
                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                    placeholder="e.g. Client Visit Cab, Flight Ticket"
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Category *
                  </label>
                  <select
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                  >
                    <option value="Travel">Travel</option>
                    <option value="Meals">Meals</option>
                    <option value="Lodging">Lodging</option>
                    <option value="Software">Software</option>
                    <option value="Hardware">Hardware</option>
                    <option value="Client Meeting">Client Meeting</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Amount (INR) *
                  </label>
                  <input
                    type="number"
                    min="1"
                    step="0.01"
                    required
                    value={form.amount}
                    onChange={(e) => setForm({ ...form, amount: e.target.value })}
                    placeholder="e.g. 1500"
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Merchant / Vendor
                  </label>
                  <input
                    value={form.vendor}
                    onChange={(e) => setForm({ ...form, vendor: e.target.value })}
                    placeholder="e.g. Uber, Indigo, Amazon"
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Details *
                </label>
                <input
                  type="text"
                  required
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  placeholder="Provide business purpose or expense details..."
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </div>

              {isTodayOrPast && form.paidBy === "SELF" && (
                <div>
                  <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Upload Payment Proof (Screenshot / PDF, max 3 MB)
                  </label>
                  <label className="flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 cursor-pointer hover:border-[#36B4FF] text-slate-600 dark:text-slate-300">
                    <Upload className="w-4 h-4" />
                    <span>{form.attachmentName || "Click to upload payment proof"}</span>
                    <input
                      type="file"
                      accept="image/*,.pdf"
                      onChange={handleFileChange}
                      className="hidden"
                    />
                  </label>
                </div>
              )}
            </div>

            <div className="px-6 py-3.5 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#293381] text-white text-xs font-semibold disabled:opacity-60"
              >
                {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Submit for Approval
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Attachment Preview Modal */}
      {previewDoc && (
        <div
          onClick={() => setPreviewDoc(null)}
          className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-[2px]"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden"
          >
            <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <span className="text-xs font-bold text-[#293381] dark:text-white flex items-center gap-2">
                <FileText className="w-4 h-4" />
                {previewDoc.name}
              </span>
              <button onClick={() => setPreviewDoc(null)} className="text-slate-400">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-4 max-h-[75vh] overflow-auto flex items-center justify-center bg-slate-50 dark:bg-slate-950">
              {previewDoc.data.startsWith("data:image/") ? (
                <img src={previewDoc.data} alt={previewDoc.name} className="max-w-full max-h-[65vh] rounded-lg" />
              ) : (
                <a
                  href={previewDoc.data}
                  download={previewDoc.name}
                  className="px-4 py-2 rounded-xl bg-[#293381] text-white text-xs font-semibold"
                >
                  Download {previewDoc.name}
                </a>
              )}
            </div>
          </div>
        </div>
      )}
      {/* Activity Logs & Comments Modal */}
      {logsModal && (
        <ActivityLogsModal
          isOpen
          onClose={() => setLogsModal(null)}
          title={logsModal.title}
          subtitle={logsModal.subtitle}
          entityType="EXPENSE"
          entityId={logsModal.entityId}
        />
      )}
    </div>
  );
}
