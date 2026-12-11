"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { HorizontalScrollTable } from "@/components/HorizontalScrollTable";
import {
  CheckSquare,
  CheckCircle2,
  XCircle,
  Loader2,
  Receipt,
  Paperclip,
  Plus,
  Upload,
  X,
  FileText,
  Eye,
  Banknote,
  Trash2,
} from "lucide-react";
import ActivityLogsModal from "@/components/ActivityLogsModal";
import { InfoTooltip } from "@/components/InfoTooltip";

type ProfileChangeStatus = "PENDING" | "APPROVED" | "REJECTED" | "WITHDRAWN";

interface AdminProfileChangeRequest {
  id: string;
  employeeCode: string;
  employeeName: string;
  fieldLabel: string;
  currentValue: string;
  requestedValue: string;
  reason: string;
  status: ProfileChangeStatus;
  reviewedByName?: string;
  createdAt: number;
}

const STATUS_BADGE: Record<ProfileChangeStatus, string> = {
  PENDING: "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-900/30 dark:text-amber-300 dark:border-amber-800",
  APPROVED: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-300 dark:border-emerald-800",
  REJECTED: "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-900/30 dark:text-rose-300 dark:border-rose-800",
  WITHDRAWN: "bg-slate-100 text-slate-500 border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700",
};

export default function AdminApprovalsPage() {
  const [activeTab, setActiveTab] = useState<"all" | "profile" | "expenses">("all");
  const [requests, setRequests] = useState<AdminProfileChangeRequest[]>([]);
  const [expenses, setExpenses] = useState<any[]>([]);
  const [employees, setEmployees] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<"ALL" | "PENDING">("ALL");
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Preview attachment, Logs Modal & Add Company Expense Modal
  const [previewDoc, setPreviewDoc] = useState<{ name: string; data: string } | null>(null);
  const [logsModal, setLogsModal] = useState<{
    title: string;
    subtitle: string;
    entityType: "EXPENSE" | "PROFILE_CHANGE";
    entityId: string;
  } | null>(null);
  const [showAddCompanyExp, setShowAddCompanyExp] = useState(false);
  const [savingExp, setSavingExp] = useState(false);
  const [companyExp, setCompanyExp] = useState({
    employeeId: "",
    title: "",
    category: "Travel",
    amount: "",
    expenseDate: new Date().toISOString().slice(0, 10),
    vendor: "",
    description: "",
    attachmentName: "",
    attachmentData: "",
  });

  const loadRequests = useCallback(async () => {
    try {
      const orgId =
        typeof window !== "undefined"
          ? window.localStorage.getItem("payroll_selected_company_id") || ""
          : "";
      const expQs = orgId
        ? `?scope=all&organizationId=${encodeURIComponent(orgId)}`
        : "?scope=all";

      const [profRes, expRes] = await Promise.all([
        fetch("/payroll/api/profile/change-requests?scope=all", { cache: "no-store" }),
        fetch(`/payroll/api/expenses${expQs}`, { cache: "no-store" }),
      ]);
      if (profRes.ok) {
        const data = await profRes.json();
        setRequests(Array.isArray(data.requests) ? data.requests : []);
      }
      if (expRes.ok) {
        const expData = await expRes.json();
        setExpenses(Array.isArray(expData.expenses) ? expData.expenses : []);
        setEmployees(Array.isArray(expData.employees) ? expData.employees : []);
      }
    } catch {
      // ignore transient error
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadRequests();
  }, [loadRequests]);

  const handleReview = async (requestId: string, action: "APPROVE" | "REJECT") => {
    setProcessingId(requestId);
    setFeedback(null);
    try {
      const res = await fetch("/payroll/api/profile/change-requests", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ requestId, action }),
      });
      const data = await res.json();
      if (res.ok) {
        setFeedback(`Profile change request ${action === "APPROVE" ? "approved" : "rejected"}.`);
        window.dispatchEvent(new Event("payroll:approvals-updated"));
        await loadRequests();
      } else {
        setFeedback(data.error || "Unable to review request.");
      }
    } catch {
      setFeedback("Network error while updating request.");
    } finally {
      setProcessingId(null);
    }
  };

  const filteredRequests = useMemo(() => {
    if (filter === "PENDING") return requests.filter((r) => r.status === "PENDING");
    return requests;
  }, [requests, filter]);

  const filteredExpenses = useMemo(() => {
    if (filter === "PENDING") return expenses.filter((e) => e.status === "PENDING");
    return expenses;
  }, [expenses, filter]);

  const pendingCount = requests.filter((r) => r.status === "PENDING").length;
  const pendingExpenseCount = expenses.filter((e) => e.status === "PENDING").length;

  const handleExpenseAction = async (
    id: string,
    action: "APPROVE" | "REJECT" | "MARK_PAID" | "RECORD"
  ) => {
    setProcessingId(id);
    setFeedback(null);
    try {
      const res = await fetch("/payroll/api/expenses", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, action }),
      });
      const data = await res.json();
      if (res.ok) {
        const label =
          action === "APPROVE"
            ? "approved"
            : action === "MARK_PAID"
            ? "paid"
            : action === "RECORD"
            ? "recorded"
            : "rejected";
        setFeedback(`Expense marked ${label}.`);
        window.dispatchEvent(new Event("payroll:approvals-updated"));
        await loadRequests();
      } else {
        setFeedback(data.error || "Unable to update expense.");
      }
    } catch {
      setFeedback("Network error while updating expense.");
    } finally {
      setProcessingId(null);
    }
  };

  const handleDeleteExpense = async (id: string) => {
    setProcessingId(id);
    setFeedback(null);
    try {
      const res = await fetch(`/payroll/api/expenses?id=${encodeURIComponent(id)}&scope=admin`, {
        method: "DELETE",
      });
      if (res.ok) {
        setFeedback("Expense deleted.");
        window.dispatchEvent(new Event("payroll:approvals-updated"));
        await loadRequests();
      } else {
        setFeedback("Unable to delete expense.");
      }
    } catch {
      setFeedback("Network error while deleting expense.");
    } finally {
      setProcessingId(null);
    }
  };

  const handleAddCompanyExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    const emp = employees.find((x) => x.id === companyExp.employeeId);
    if (!emp) return;
    setSavingExp(true);
    try {
      const orgId =
        typeof window !== "undefined"
          ? window.localStorage.getItem("payroll_selected_company_id") || ""
          : "";
      const res = await fetch("/payroll/api/expenses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(orgId ? { organizationId: orgId } : {}),
          isAdminRecord: true,
          expenseKind: "COMPANY_EXPENSE",
          employeeId: emp.id,
          employeeName: emp.fullName,
          userId: emp.userId,
          title: companyExp.title,
          category: companyExp.category,
          amount: Number(companyExp.amount),
          expenseDate: companyExp.expenseDate,
          vendor: companyExp.vendor,
          description: companyExp.description,
          attachmentName: companyExp.attachmentName,
          attachmentData: companyExp.attachmentData,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to record company expense");
      setShowAddCompanyExp(false);
      setCompanyExp({
        employeeId: "",
        title: "",
        category: "Travel",
        amount: "",
        expenseDate: new Date().toISOString().slice(0, 10),
        vendor: "",
        description: "",
        attachmentName: "",
        attachmentData: "",
      });
      setFeedback("Company expense recorded for employee.");
      await loadRequests();
    } catch (err: any) {
      setFeedback(err?.message || "Failed to record company expense");
    } finally {
      setSavingExp(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#293381] dark:text-white tracking-tight flex items-center gap-2">
            <CheckSquare className="w-6 h-6 text-[#36B4FF]" />
            Approvals &amp; Requests
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Review profile change requests, advance expense approvals, and reimbursement claims.
          </p>
        </div>

        <div className="inline-flex gap-1 bg-slate-100 dark:bg-slate-800/80 p-1 rounded-xl self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setActiveTab("all")}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
              activeTab === "all"
                ? "bg-white dark:bg-slate-900 text-[#293381] dark:text-[#36B4FF] shadow-sm"
                : "text-slate-600 dark:text-slate-400"
            }`}
          >
            All
            {pendingCount + pendingExpenseCount > 0 && (
              <span className="px-1.5 py-0.2 rounded-full bg-rose-500 text-white text-[10px]">
                {pendingCount + pendingExpenseCount}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("profile")}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
              activeTab === "profile"
                ? "bg-white dark:bg-slate-900 text-[#293381] dark:text-[#36B4FF] shadow-sm"
                : "text-slate-600 dark:text-slate-400"
            }`}
          >
            Profile Changes
            {pendingCount > 0 && (
              <span className="px-1.5 py-0.2 rounded-full bg-amber-500 text-white text-[10px]">
                {pendingCount}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("expenses")}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
              activeTab === "expenses"
                ? "bg-white dark:bg-slate-900 text-[#293381] dark:text-[#36B4FF] shadow-sm"
                : "text-slate-600 dark:text-slate-400"
            }`}
          >
            <Receipt className="w-3.5 h-3.5" />
            Expense Approvals
            {pendingExpenseCount > 0 && (
              <span className="px-1.5 py-0.2 rounded-full bg-rose-500 text-white text-[10px]">
                {pendingExpenseCount}
              </span>
            )}
          </button>
        </div>
      </div>

      {feedback && (
        <div className="px-4 py-2.5 rounded-xl bg-sky-50 border border-sky-200 text-[#293381] text-xs font-semibold">
          {feedback}
        </div>
      )}

      {activeTab === "all" ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
            <h3 className="font-semibold text-slate-900 dark:text-white text-sm">
              All Approvals &amp; Requests ({filteredRequests.length + filteredExpenses.length})
              <InfoTooltip text="Unified queue for Employee Expense Approvals, Reimbursements, Company Paid Expenses, and Profile Changes." />
            </h3>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setFilter("ALL")}
                className={`px-3 py-1 rounded-lg text-xs font-semibold border transition ${
                  filter === "ALL"
                    ? "bg-[#293381] text-white border-[#293381]"
                    : "bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700"
                }`}
              >
                All
              </button>
              <button
                type="button"
                onClick={() => setFilter("PENDING")}
                className={`px-3 py-1 rounded-lg text-xs font-semibold border transition ${
                  filter === "PENDING"
                    ? "bg-amber-600 text-white border-amber-600"
                    : "bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700"
                }`}
              >
                Pending ({pendingCount + pendingExpenseCount})
              </button>
            </div>
          </div>

          {filteredRequests.length + filteredExpenses.length === 0 ? (
            <p className="p-6 text-xs text-slate-500">No approval requests found.</p>
          ) : (
            <HorizontalScrollTable>
              <table className="w-full text-left border-collapse text-xs">
                <thead className="bg-slate-50/80 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="py-3 px-4">Employee</th>
                    <th className="py-3 px-4">Category</th>
                    <th className="py-3 px-4">Details</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">
                      Actions
                      <InfoTooltip text="View Logs & Comments, inspect Proof, Approve, Reject, Mark Paid, Mark Recorded, or Delete." align="right" />
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {filteredExpenses.map((exp) => (
                    <tr key={`exp-${exp.id}`} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40">
                      <td className="py-3 px-4 font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                        {exp.employeeName}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap text-[11px] font-semibold text-[#293381] dark:text-[#36B4FF]">
                        {exp.expenseKind === "COMPANY_EXPENSE"
                          ? "Company Paid Expense"
                          : exp.expenseKind === "ADVANCE_REQUEST"
                          ? "Expense Approval"
                          : "Reimbursement"}
                      </td>
                      <td className="py-3 px-4 max-w-md">
                        <div className="font-semibold text-slate-800 dark:text-slate-100">
                          {exp.title} — ₹{Number(exp.amount || 0).toLocaleString("en-IN")}
                        </div>
                        <div className="text-[11px] text-slate-400 truncate" title={exp.description}>
                          {exp.category} • {exp.expenseDate} — {exp.description}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <span className="px-2 py-0.5 rounded-full border text-[10px] font-bold uppercase bg-slate-50 dark:bg-slate-800">
                          {exp.status}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              setLogsModal({
                                title: `${exp.title} — Logs & Comments`,
                                subtitle: `${exp.employeeName} • ₹${Number(exp.amount || 0).toLocaleString("en-IN")}`,
                                entityType: "EXPENSE",
                                entityId: exp.id,
                              })
                            }
                            title="View Logs & Comments"
                            aria-label="View Logs & Comments"
                            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-[#36B4FF] hover:text-[#293381] dark:hover:text-[#36B4FF] transition"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                          {exp.attachmentData && (
                            <button
                              type="button"
                              onClick={() =>
                                setPreviewDoc({
                                  name: exp.attachmentName || "Attachment",
                                  data: exp.attachmentData,
                                })
                              }
                              title="View Proof"
                              aria-label="View Proof"
                              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-[#293381] dark:text-[#36B4FF] hover:border-[#36B4FF] transition"
                            >
                              <Paperclip className="w-3.5 h-3.5" />
                            </button>
                          )}
                          {exp.status === "PENDING" && exp.expenseKind === "COMPANY_EXPENSE" && (
                            <button
                              type="button"
                              disabled={processingId === exp.id}
                              onClick={() => void handleExpenseAction(exp.id, "RECORD")}
                              title="Mark Recorded"
                              aria-label="Mark Recorded"
                              className="p-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white disabled:opacity-50 transition"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                          {exp.status === "PENDING" && exp.expenseKind !== "COMPANY_EXPENSE" && (
                            <>
                              <button
                                type="button"
                                disabled={processingId === exp.id}
                                onClick={() => void handleExpenseAction(exp.id, "APPROVE")}
                                title="Approve"
                                aria-label="Approve"
                                className="p-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white disabled:opacity-50 transition"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                disabled={processingId === exp.id}
                                onClick={() => void handleExpenseAction(exp.id, "REJECT")}
                                title="Reject"
                                aria-label="Reject"
                                className="p-1.5 rounded-lg border border-rose-200 dark:border-rose-800/60 text-rose-600 dark:text-rose-400 hover:bg-rose-50 disabled:opacity-50 transition"
                              >
                                <XCircle className="w-3.5 h-3.5" />
                              </button>
                            </>
                          )}
                          {exp.status === "APPROVED" && (
                            <button
                              type="button"
                              disabled={processingId === exp.id}
                              onClick={() => void handleExpenseAction(exp.id, "MARK_PAID")}
                              title="Mark Paid"
                              aria-label="Mark Paid"
                              className="p-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white disabled:opacity-50 transition"
                            >
                              <Banknote className="w-3.5 h-3.5" />
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={processingId === exp.id}
                            onClick={() => void handleDeleteExpense(exp.id)}
                            title="Delete Expense"
                            aria-label="Delete Expense"
                            className="p-1.5 rounded-lg border border-rose-200 dark:border-rose-800/60 text-rose-600 dark:text-rose-400 hover:bg-rose-50 disabled:opacity-50 transition"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {filteredRequests.map((req) => (
                    <tr key={`prof-${req.id}`} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40">
                      <td className="py-3 px-4 font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                        <div>{req.employeeName}</div>
                        <div className="text-[10px] text-slate-400 font-mono">{req.employeeCode}</div>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                        Profile Change ({req.fieldLabel})
                      </td>
                      <td className="py-3 px-4 max-w-md">
                        <span className="text-slate-500">{req.currentValue}</span>
                        <span className="mx-1.5 text-slate-400">&rarr;</span>
                        <span className="font-semibold text-[#293381] dark:text-[#36B4FF]">
                          {req.requestedValue}
                        </span>
                        <div className="text-[11px] text-slate-400 truncate">{req.reason}</div>
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`px-2 py-0.5 rounded-full border text-[10px] font-bold uppercase ${STATUS_BADGE[req.status]}`}
                        >
                          {req.status}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              setLogsModal({
                                title: `Profile Change (${req.fieldLabel}) — Logs & Comments`,
                                subtitle: `${req.employeeName} (${req.employeeCode})`,
                                entityType: "PROFILE_CHANGE",
                                entityId: req.id,
                              })
                            }
                            title="View Logs & Comments"
                            aria-label="View Logs & Comments"
                            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-[#36B4FF] hover:text-[#293381] dark:hover:text-[#36B4FF] transition"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                          {req.status === "PENDING" && (
                            <>
                              <button
                                type="button"
                                disabled={processingId === req.id}
                                onClick={() => void handleReview(req.id, "APPROVE")}
                                title="Approve"
                                aria-label="Approve"
                                className="p-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white disabled:opacity-50 transition"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                disabled={processingId === req.id}
                                onClick={() => void handleReview(req.id, "REJECT")}
                                title="Reject"
                                aria-label="Reject"
                                className="p-1.5 rounded-lg border border-rose-200 dark:border-rose-800/60 text-rose-600 dark:text-rose-400 hover:bg-rose-50 disabled:opacity-50 transition"
                              >
                                <XCircle className="w-3.5 h-3.5" />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </HorizontalScrollTable>
          )}
        </div>
      ) : activeTab === "expenses" ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
            <h3 className="font-semibold text-slate-900 dark:text-white text-sm">
              Employee Expense Requests &amp; Company Expenses ({filteredExpenses.length})
            </h3>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setFilter("ALL")}
                className={`px-3 py-1 rounded-lg text-xs font-semibold border transition ${
                  filter === "ALL"
                    ? "bg-[#293381] text-white border-[#293381]"
                    : "bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700"
                }`}
              >
                All
              </button>
              <button
                type="button"
                onClick={() => setFilter("PENDING")}
                className={`px-3 py-1 rounded-lg text-xs font-semibold border transition ${
                  filter === "PENDING"
                    ? "bg-amber-600 text-white border-amber-600"
                    : "bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700"
                }`}
              >
                Pending ({pendingExpenseCount})
              </button>
              <button
                type="button"
                onClick={() => setShowAddCompanyExp(true)}
                className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-[#293381] text-white text-xs font-semibold"
              >
                <Plus className="w-3.5 h-3.5" />
                Record Company Expense
              </button>
            </div>
          </div>

          {filteredExpenses.length === 0 ? (
            <p className="p-6 text-xs text-slate-500">No expense records found.</p>
          ) : (
            <HorizontalScrollTable>
              <table className="w-full text-left border-collapse text-xs">
                <thead className="bg-slate-50/80 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="py-3 px-4">Employee</th>
                    <th className="py-3 px-4">Type</th>
                    <th className="py-3 px-4">Title &amp; Details</th>
                    <th className="py-3 px-4">Amount</th>
                    <th className="py-3 px-4">Attachment</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">
                      Actions
                      <InfoTooltip text="View Logs & Comments, inspect Proof, Approve, Reject, Mark Paid, Mark Recorded, or Delete." align="right" />
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {filteredExpenses.map((exp) => (
                    <tr key={exp.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40">
                      <td className="py-3 px-4 font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                        {exp.employeeName}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap text-[11px] font-semibold text-[#293381] dark:text-[#36B4FF]">
                        {exp.expenseKind === "COMPANY_EXPENSE"
                          ? "Company Paid"
                          : exp.expenseKind === "ADVANCE_REQUEST"
                          ? "Expense Approval"
                          : "Reimbursement"}
                      </td>
                      <td className="py-3 px-4 max-w-xs">
                        <div className="font-semibold text-slate-800 dark:text-slate-100">{exp.title}</div>
                        <div className="text-[11px] text-slate-400 truncate" title={exp.description}>
                          {exp.category} • {exp.expenseDate} — {exp.description}
                        </div>
                      </td>
                      <td className="py-3 px-4 font-bold whitespace-nowrap">
                        ₹{Number(exp.amount || 0).toLocaleString("en-IN")}
                      </td>
                      <td className="py-3 px-4">
                        {exp.attachmentData ? (
                          <button
                            onClick={() =>
                              setPreviewDoc({
                                name: exp.attachmentName || "Attachment",
                                data: exp.attachmentData,
                              })
                            }
                            className="inline-flex items-center gap-1 text-[#293381] dark:text-[#36B4FF] hover:underline font-semibold"
                          >
                            <Paperclip className="w-3.5 h-3.5" />
                            View
                          </button>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <span className="px-2 py-0.5 rounded-full border text-[10px] font-bold uppercase bg-slate-50 dark:bg-slate-800">
                          {exp.status}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              setLogsModal({
                                title: `${exp.title} — Logs & Comments`,
                                subtitle: `${exp.employeeName} • ₹${Number(exp.amount || 0).toLocaleString("en-IN")}`,
                                entityType: "EXPENSE",
                                entityId: exp.id,
                              })
                            }
                            title="View Logs & Comments"
                            aria-label="View Logs & Comments"
                            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-[#36B4FF] hover:text-[#293381] dark:hover:text-[#36B4FF] transition"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                          {exp.status === "PENDING" && exp.expenseKind === "COMPANY_EXPENSE" && (
                            <button
                              type="button"
                              disabled={processingId === exp.id}
                              onClick={() => void handleExpenseAction(exp.id, "RECORD")}
                              title="Mark Recorded"
                              aria-label="Mark Recorded"
                              className="p-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white disabled:opacity-50 transition"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                          {exp.status === "PENDING" && exp.expenseKind !== "COMPANY_EXPENSE" && (
                            <>
                              <button
                                type="button"
                                disabled={processingId === exp.id}
                                onClick={() => void handleExpenseAction(exp.id, "APPROVE")}
                                title="Approve"
                                aria-label="Approve"
                                className="p-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white disabled:opacity-50 transition"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                disabled={processingId === exp.id}
                                onClick={() => void handleExpenseAction(exp.id, "REJECT")}
                                title="Reject"
                                aria-label="Reject"
                                className="p-1.5 rounded-lg border border-rose-200 dark:border-rose-800/60 text-rose-600 dark:text-rose-400 hover:bg-rose-50 disabled:opacity-50 transition"
                              >
                                <XCircle className="w-3.5 h-3.5" />
                              </button>
                            </>
                          )}
                          {exp.status === "APPROVED" && (
                            <button
                              type="button"
                              disabled={processingId === exp.id}
                              onClick={() => void handleExpenseAction(exp.id, "MARK_PAID")}
                              title="Mark Paid"
                              aria-label="Mark Paid"
                              className="p-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white disabled:opacity-50 transition"
                            >
                              <Banknote className="w-3.5 h-3.5" />
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={processingId === exp.id}
                            onClick={() => void handleDeleteExpense(exp.id)}
                            title="Delete Expense"
                            aria-label="Delete Expense"
                            className="p-1.5 rounded-lg border border-rose-200 dark:border-rose-800/60 text-rose-600 dark:text-rose-400 hover:bg-rose-50 disabled:opacity-50 transition"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </HorizontalScrollTable>
          )}
        </div>
      ) : (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-sm overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-[#293381] dark:text-white">
              Employee Profile Change Requests
            </h2>
            <p className="text-[11px] text-slate-500">
              Approve verified employee record updates (automatically syncs supported profile fields) or decline invalid requests.
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs">
            <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
              {pendingCount} Pending
            </span>
            {(["ALL", "PENDING"] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setFilter(tab)}
                className={`px-3 py-1 rounded-lg font-semibold text-[11px] transition ${
                  filter === tab
                    ? "bg-[#293381] text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300"
                }`}
              >
                {tab === "ALL" ? "All" : "Pending"}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="p-8 text-center text-xs text-slate-400 flex items-center justify-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin" /> Loading approval queue...
          </div>
        ) : filteredRequests.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-400">
            No profile change requests awaiting review.
          </div>
        ) : (
          <HorizontalScrollTable className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50/80 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <th className="py-3 px-4">Employee</th>
                  <th className="py-3 px-4">Field</th>
                  <th className="py-3 px-4">Current &rarr; Requested</th>
                  <th className="py-3 px-4">Reason</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Review</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredRequests.map((req) => (
                  <tr key={req.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40">
                    <td className="py-3 px-4 font-semibold text-slate-900 dark:text-white">
                      <div>{req.employeeName}</div>
                      <div className="text-[10px] text-slate-400 font-mono">{req.employeeCode}</div>
                    </td>
                    <td className="py-3 px-4 font-semibold text-slate-700 dark:text-slate-300">
                      {req.fieldLabel}
                    </td>
                    <td className="py-3 px-4">
                      <span className="text-slate-500">{req.currentValue}</span>
                      <span className="mx-1.5 text-slate-400">&rarr;</span>
                      <span className="font-semibold text-[#293381] dark:text-[#36B4FF]">
                        {req.requestedValue}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-slate-600 dark:text-slate-400 max-w-xs truncate" title={req.reason}>
                      {req.reason}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span
                        className={`px-2 py-0.5 rounded-full border text-[10px] font-bold uppercase ${STATUS_BADGE[req.status]}`}
                      >
                        {req.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            setLogsModal({
                              title: `Profile Change (${req.fieldLabel}) — Logs & Comments`,
                              subtitle: `${req.employeeName} (${req.employeeCode})`,
                              entityType: "PROFILE_CHANGE",
                              entityId: req.id,
                            })
                          }
                          title="View Logs & Comments"
                          aria-label="View Logs & Comments"
                          className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-[#36B4FF] hover:text-[#293381] dark:hover:text-[#36B4FF] transition"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                        {req.status === "PENDING" && (
                          <>
                            <button
                              type="button"
                              disabled={processingId === req.id}
                              onClick={() => void handleReview(req.id, "APPROVE")}
                              title="Approve"
                              aria-label="Approve"
                              className="p-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white disabled:opacity-50 transition"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={processingId === req.id}
                              onClick={() => void handleReview(req.id, "REJECT")}
                              title="Reject"
                              aria-label="Reject"
                              className="p-1.5 rounded-lg border border-rose-200 dark:border-rose-800/60 text-rose-600 dark:text-rose-400 hover:bg-rose-50 disabled:opacity-50 transition"
                            >
                              <XCircle className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </HorizontalScrollTable>
        )}
        </div>
      )}

      {/* Record Company Expense Modal */}
      {showAddCompanyExp && (
        <div
          onClick={() => setShowAddCompanyExp(false)}
          className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-[2px]"
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleAddCompanyExpense}
            className="w-full max-w-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden"
          >
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h3 className="text-base font-bold text-[#293381] dark:text-white">
                Record Company Expense for Employee
              </h3>
              <button type="button" onClick={() => setShowAddCompanyExp(false)} className="text-slate-400">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-3.5 text-xs">
              <div>
                <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Employee *
                </label>
                <select
                  required
                  value={companyExp.employeeId}
                  onChange={(e) => setCompanyExp({ ...companyExp, employeeId: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                >
                  <option value="">-- Select employee --</option>
                  {employees.map((emp) => (
                    <option key={emp.id} value={emp.id}>
                      {emp.fullName} {emp.employeeCode ? `(${emp.employeeCode})` : ""}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Title *
                  </label>
                  <input
                    required
                    value={companyExp.title}
                    onChange={(e) => setCompanyExp({ ...companyExp, title: e.target.value })}
                    placeholder="e.g. Flight Booking, Hotel Stay"
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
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
                    value={companyExp.amount}
                    onChange={(e) => setCompanyExp({ ...companyExp, amount: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                </div>
              </div>
              <div>
                <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Details *
                </label>
                <input
                  required
                  value={companyExp.description}
                  onChange={(e) => setCompanyExp({ ...companyExp, description: e.target.value })}
                  placeholder="Expense details..."
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Attachment (Optional)
                </label>
                <label className="flex items-center justify-center gap-2 px-3 py-2 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 cursor-pointer">
                  <Upload className="w-4 h-4" />
                  <span>{companyExp.attachmentName || "Upload invoice / receipt"}</span>
                  <input
                    type="file"
                    accept="image/*,.pdf"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      const reader = new FileReader();
                      reader.onload = () =>
                        setCompanyExp((p) => ({
                          ...p,
                          attachmentName: file.name,
                          attachmentData: String(reader.result || ""),
                        }));
                      reader.readAsDataURL(file);
                    }}
                  />
                </label>
              </div>
            </div>
            <div className="px-6 py-3.5 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowAddCompanyExp(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingExp}
                className="px-4 py-2 rounded-xl bg-[#293381] text-white text-xs font-semibold disabled:opacity-60"
              >
                Save Expense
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
          entityType={logsModal.entityType}
          entityId={logsModal.entityId}
        />
      )}
    </div>
  );
}
