"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  Inbox,
  Loader2,
  PackageCheck,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { HorizontalScrollTable } from "@/components/HorizontalScrollTable";
import ActivityLogsModal from "@/components/ActivityLogsModal";
import { InfoTooltip } from "@/components/InfoTooltip";

const REQUEST_TYPES = [
  "Leave Request",
  "Asset Request",
  "Resignation Request",
  "Department Change Request",
  "Manager Change Request",
  "Performance Evaluation Request",
] as const;

type EmployeeRequestType = (typeof REQUEST_TYPES)[number];

interface RequestRow {
  id: string;
  requestCode: string;
  requestType: string;
  summary: string;
  priority: string;
  status: string;
  createdAt: number;
}

const STATUS_CLS: Record<string, string> = {
  PENDING: "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800",
  APPROVED: "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-800",
  FULFILLED: "bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/40 dark:text-sky-300 dark:border-sky-800",
  RECEIVED: "bg-emerald-600 text-white border-emerald-600 dark:bg-emerald-600 dark:text-white dark:border-emerald-500",
  REJECTED: "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800",
};

function formatDateTime(ts: number) {
  return new Date(ts).toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function EmployeeRequestsPage() {
  const [requests, setRequests] = useState<RequestRow[]>([]);
  const [assetTypes, setAssetTypes] = useState<{ assetType: string }[]>([]);
  const [myAssets, setMyAssets] = useState<
    { id: string; assetType: string; assetTag: string; modelNo: string; brand: string }[]
  >([]);
  const [departments, setDepartments] = useState<{ id: string; name: string }[]>([]);
  const [managers, setManagers] = useState<{ id: string; fullName: string; employeeCode?: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const [showModal, setShowModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [logsModal, setLogsModal] = useState<{
    title: string;
    subtitle: string;
    entityId: string;
  } | null>(null);

  // Form State (First question: Request Type)
  const [requestType, setRequestType] = useState<EmployeeRequestType>("Leave Request");
  const [priority, setPriority] = useState("MEDIUM");
  const [reason, setReason] = useState("");

  // Type-specific fields
  const [leaveType, setLeaveType] = useState("Casual Leave");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");

  const [assetSubType, setAssetSubType] = useState("NEW_ASSET");
  const [assetType, setAssetType] = useState("");
  const [currentAssetId, setCurrentAssetId] = useState("");
  const [currentAssetLabel, setCurrentAssetLabel] = useState("");
  const [isLockedReturn, setIsLockedReturn] = useState(false);

  const [lastWorkingDay, setLastWorkingDay] = useState("");
  const [targetDepartment, setTargetDepartment] = useState("");
  const [targetManager, setTargetManager] = useState("");
  const [effectiveDate, setEffectiveDate] = useState("");
  const [evalPeriod, setEvalPeriod] = useState("");

  const showToast = (type: "success" | "error", text: string) => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 4000);
  };

  const getActiveOrgId = () =>
    typeof window !== "undefined"
      ? window.localStorage.getItem("payroll_selected_company_id") || ""
      : "";

  const fetchRequests = useCallback(async () => {
    setLoading(true);
    try {
      const orgId = getActiveOrgId();
      const qs = orgId ? `?organizationId=${encodeURIComponent(orgId)}` : "";
      const res = await fetch(`/payroll/api/dash/requests${qs}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load requests");
      setRequests(data.requests || []);
      setAssetTypes(data.assetTypes || []);
      setMyAssets(data.myAssets || []);
      setDepartments(data.departments || []);
      setManagers(data.managers || []);
    } catch (err: any) {
      showToast("error", err?.message || "Failed to load requests");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchRequests();
  }, [fetchRequests]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const sp = new URLSearchParams(window.location.search);
    if (sp.get("new") === "1") {
      const reqType = sp.get("type");
      if (reqType && REQUEST_TYPES.includes(reqType as EmployeeRequestType)) {
        setRequestType(reqType as EmployeeRequestType);
      }
      const sub = sp.get("assetSubType");
      if (sub) setAssetSubType(sub);
      const aType = sp.get("assetType");
      if (aType) setAssetType(aType);
      const cId = sp.get("currentAssetId");
      if (cId) {
        setCurrentAssetId(cId);
        setIsLockedReturn(true);
      }
      const cLabel = sp.get("currentAssetLabel");
      if (cLabel) setCurrentAssetLabel(cLabel);
      setShowModal(true);
    }
  }, []);

  useEffect(() => {
    if (!showModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setShowModal(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [showModal]);

  const resetForm = () => {
    setRequestType("Leave Request");
    setPriority("MEDIUM");
    setReason("");
    setLeaveType("Casual Leave");
    setFromDate("");
    setToDate("");
    setAssetSubType("NEW_ASSET");
    setAssetType("");
    setCurrentAssetId("");
    setCurrentAssetLabel("");
    setIsLockedReturn(false);
    setLastWorkingDay("");
    setTargetDepartment("");
    setTargetManager("");
    setEffectiveDate("");
    setEvalPeriod("");
  };

  const buildSummaryAndDetails = () => {
    if (requestType === "Leave Request") {
      return {
        summary: `${leaveType} (${fromDate || "TBD"} to ${toDate || "TBD"}) — ${reason}`,
        details: { leaveType, fromDate, toDate, reason },
      };
    }
    if (requestType === "Asset Request") {
      const label =
        assetSubType === "CHANGE_ASSET"
          ? "Change of Asset"
          : assetSubType === "COLLECTION"
          ? "Collection of Asset"
          : "New Asset";
      return {
        summary: `${label}: ${assetType || "Asset"}${currentAssetLabel ? ` (${currentAssetLabel})` : ""} — ${reason}`,
        details: {
          assetRequestSubType: assetSubType,
          assetType,
          ...(currentAssetId ? { currentAssetId } : {}),
          ...(currentAssetLabel ? { currentAssetLabel } : {}),
          reason,
        },
      };
    }
    if (requestType === "Resignation Request") {
      return {
        summary: `Last Working Day: ${lastWorkingDay || "TBD"} — ${reason}`,
        details: { lastWorkingDay, reason },
      };
    }
    if (requestType === "Department Change Request") {
      return {
        summary: `Move to ${targetDepartment || "Department"} (Effective ${effectiveDate || "TBD"}) — ${reason}`,
        details: { targetDepartment, effectiveDate, reason },
      };
    }
    if (requestType === "Manager Change Request") {
      return {
        summary: `New Manager: ${targetManager || "Manager"} (Effective ${effectiveDate || "TBD"}) — ${reason}`,
        details: { targetManager, effectiveDate, reason },
      };
    }
    return {
      summary: `Cycle: ${evalPeriod || "Current"} — ${reason}`,
      details: { evalPeriod, reason },
    };
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const orgId = getActiveOrgId();
      const { summary, details } = buildSummaryAndDetails();
      const res = await fetch("/payroll/api/dash/requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(orgId ? { organizationId: orgId } : {}),
          requestType,
          priority,
          summary,
          details,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to submit request");

      showToast("success", `${requestType} submitted successfully.`);
      if (requestType === "Asset Request") {
        window.dispatchEvent(new Event("payroll:it-requests-updated"));
      }
      setShowModal(false);
      resetForm();
      await fetchRequests();
    } catch (err: any) {
      showToast("error", err?.message || "Failed to submit request");
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancel = async (id: string) => {
    try {
      const res = await fetch(`/payroll/api/dash/requests?id=${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Failed to cancel request");
      showToast("success", "Request cancelled.");
      await fetchRequests();
    } catch (err: any) {
      showToast("error", err?.message || "Failed to cancel request");
    }
  };

  const handleMarkReceived = async (row: RequestRow) => {
    try {
      const res = await fetch("/payroll/api/dash/requests", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: row.id,
          requestCode: row.requestCode,
          action: "MARK_RECEIVED",
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to mark as received");
      showToast("success", `${row.requestCode} marked as received.`);
      await fetchRequests();
    } catch (err: any) {
      showToast("error", err?.message || "Failed to mark as received");
    }
  };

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

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#293381] dark:text-white tracking-tight flex items-center gap-2">
            <Inbox className="w-6 h-6 text-[#36B4FF]" />
            My Requests
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Submit and track Leave, Asset, Resignation, Department/Manager Change, and Performance Evaluation requests.
          </p>
        </div>
        <button
          onClick={() => {
            resetForm();
            setShowModal(true);
          }}
          className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-xl bg-[#293381] hover:bg-[#1F2664] text-white transition shadow-sm self-start sm:self-auto"
        >
          <Plus className="w-4 h-4 text-white" />
          <span>New Request</span>
        </button>
      </div>

      {/* Recent Requests Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800">
          <h3 className="text-sm font-bold text-[#293381] dark:text-white">Recent Requests</h3>
        </div>
        <HorizontalScrollTable>
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/80 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <th className="py-3 px-4">
                  Request ID
                  <InfoTooltip text="Your tracking ID shared with HR / IT." />
                </th>
                <th className="py-3 px-4">Request Type</th>
                <th className="py-3 px-4">Details</th>
                <th className="py-3 px-4">Priority</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Submitted On</th>
                <th className="py-3 px-4 text-right">
                  Action
                  <InfoTooltip text="View Logs & Comments, Mark Fulfilled requests as Received, or Cancel pending requests." align="right" />
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400">
                    <Loader2 className="w-5 h-5 animate-spin mx-auto mb-2 text-[#36B4FF]" />
                    Loading your requests...
                  </td>
                </tr>
              ) : requests.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400">
                    No open requests. Click <strong>+ New Request</strong> to submit one.
                  </td>
                </tr>
              ) : (
                requests.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40">
                    <td className="py-3.5 px-4 font-mono text-[11px] font-bold text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      {r.requestCode}
                    </td>
                    <td className="py-3.5 px-4 font-semibold text-[#293381] dark:text-[#36B4FF] whitespace-nowrap">
                      {r.requestType}
                    </td>
                    <td className="py-3.5 px-4 text-slate-700 dark:text-slate-200 max-w-md">
                      {r.summary}
                    </td>
                    <td className="py-3.5 px-4 font-semibold text-slate-600 dark:text-slate-300">
                      {r.priority}
                    </td>
                    <td className="py-3.5 px-4">
                      <span
                        className={`inline-flex px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                          STATUS_CLS[r.status] || STATUS_CLS.PENDING
                        }`}
                      >
                        {r.status}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-slate-500 whitespace-nowrap">
                      {formatDateTime(r.createdAt)}
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            setLogsModal({
                              title: `${r.requestCode} — Logs & Comments`,
                              subtitle: `${r.requestType} • ${r.summary}`,
                              entityId: r.requestCode,
                            })
                          }
                          title="View Logs & Comments"
                          aria-label="View Logs & Comments"
                          className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-[#36B4FF] hover:text-[#293381] dark:hover:text-[#36B4FF] transition"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                        {r.status === "FULFILLED" && (
                          <button
                            type="button"
                            onClick={() => handleMarkReceived(r)}
                            title="Mark as Received"
                            aria-label="Mark as Received"
                            className="p-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white transition"
                          >
                            <PackageCheck className="w-3.5 h-3.5" />
                          </button>
                        )}
                        {r.status === "PENDING" && (
                          <button
                            type="button"
                            onClick={() => handleCancel(r.id)}
                            title="Cancel Request"
                            aria-label="Cancel Request"
                            className="p-1.5 rounded-lg border border-rose-200 dark:border-rose-800/60 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </HorizontalScrollTable>
      </div>

      {/* New Request Modal */}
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
                Submit New Request
              </h3>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4 text-xs">
              {/* First Question: Request Type */}
              <div>
                <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Request Type *
                </label>
                <select
                  required
                  disabled={isLockedReturn}
                  value={requestType}
                  onChange={(e) => setRequestType(e.target.value as EmployeeRequestType)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-white disabled:opacity-65 disabled:cursor-not-allowed"
                >
                  {REQUEST_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>

              {/* Dynamic fields based on Request Type */}
              {requestType === "Leave Request" && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      Leave Type *
                    </label>
                    <select
                      value={leaveType}
                      onChange={(e) => setLeaveType(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                    >
                      <option value="Casual Leave">Casual Leave</option>
                      <option value="Sick Leave">Sick Leave</option>
                      <option value="Earned Leave">Earned Leave</option>
                      <option value="Unpaid Leave">Unpaid Leave</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      From Date *
                    </label>
                    <input
                      type="date"
                      required
                      value={fromDate}
                      onChange={(e) => setFromDate(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      To Date *
                    </label>
                    <input
                      type="date"
                      required
                      value={toDate}
                      onChange={(e) => setToDate(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                    />
                  </div>
                </div>
              )}

              {requestType === "Asset Request" && (
                <div className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                        Asset Request Type *
                      </label>
                      <select
                        disabled={isLockedReturn}
                        value={assetSubType}
                        onChange={(e) => setAssetSubType(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 disabled:opacity-65 disabled:cursor-not-allowed"
                      >
                        <option value="NEW_ASSET">New Asset</option>
                        <option value="CHANGE_ASSET">Change of Asset</option>
                        <option value="COLLECTION">Collection of Asset</option>
                      </select>
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                        Asset Type *
                      </label>
                      {assetTypes.length > 0 ? (
                        <select
                          required
                          disabled={isLockedReturn}
                          value={assetType}
                          onChange={(e) => setAssetType(e.target.value)}
                          className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 disabled:opacity-65 disabled:cursor-not-allowed"
                        >
                          <option value="">-- Select asset type --</option>
                          {assetTypes.map((a) => (
                            <option key={a.assetType} value={a.assetType}>
                              {a.assetType}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <input
                          required
                          disabled={isLockedReturn}
                          value={assetType}
                          onChange={(e) => setAssetType(e.target.value)}
                          placeholder="e.g. Laptop, Mouse, Monitor"
                          className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 disabled:opacity-65 disabled:cursor-not-allowed"
                        />
                      )}
                    </div>
                  </div>

                  {(assetSubType === "COLLECTION" || assetSubType === "CHANGE_ASSET") && (
                    <div>
                      <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                        Asset Returning *
                      </label>
                      {isLockedReturn ? (
                        <input
                          type="text"
                          readOnly
                          disabled
                          value={currentAssetLabel || `${assetType}`}
                          className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800/80 text-slate-700 dark:text-slate-200 font-semibold cursor-not-allowed"
                        />
                      ) : (
                        <select
                          required={assetSubType === "COLLECTION"}
                          value={currentAssetId}
                          onChange={(e) => {
                            const chosen = myAssets.find((a) => a.id === e.target.value);
                            setCurrentAssetId(e.target.value);
                            if (chosen) {
                              setCurrentAssetLabel(`${chosen.assetType} (${chosen.assetTag})`);
                              setAssetType(chosen.assetType);
                            } else {
                              setCurrentAssetLabel("");
                            }
                          }}
                          className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                        >
                          <option value="">-- Select asset you are returning --</option>
                          {myAssets.map((a) => (
                            <option key={a.id} value={a.id}>
                              {a.assetType} | {a.brand} {a.modelNo} ({a.assetTag})
                            </option>
                          ))}
                        </select>
                      )}
                    </div>
                  )}
                </div>
              )}

              {requestType === "Resignation Request" && (
                <div>
                  <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Requested Last Working Day *
                  </label>
                  <input
                    type="date"
                    required
                    value={lastWorkingDay}
                    onChange={(e) => setLastWorkingDay(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                </div>
              )}

              {requestType === "Department Change Request" && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      Target Department *
                    </label>
                    {departments.length > 0 ? (
                      <select
                        required
                        value={targetDepartment}
                        onChange={(e) => setTargetDepartment(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                      >
                        <option value="">-- Select department --</option>
                        {departments.map((d) => (
                          <option key={d.id} value={d.name}>
                            {d.name}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <input
                        required
                        value={targetDepartment}
                        onChange={(e) => setTargetDepartment(e.target.value)}
                        placeholder="Enter department"
                        className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                      />
                    )}
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      Effective Date
                    </label>
                    <input
                      type="date"
                      value={effectiveDate}
                      onChange={(e) => setEffectiveDate(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                    />
                  </div>
                </div>
              )}

              {requestType === "Manager Change Request" && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      Requested Manager *
                    </label>
                    {managers.length > 0 ? (
                      <select
                        required
                        value={targetManager}
                        onChange={(e) => setTargetManager(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                      >
                        <option value="">-- Select manager --</option>
                        {managers.map((m) => (
                          <option key={m.id} value={m.fullName}>
                            {m.fullName} {m.employeeCode ? `(${m.employeeCode})` : ""}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <input
                        required
                        value={targetManager}
                        onChange={(e) => setTargetManager(e.target.value)}
                        placeholder="Enter manager name"
                        className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                      />
                    )}
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      Effective Date
                    </label>
                    <input
                      type="date"
                      value={effectiveDate}
                      onChange={(e) => setEffectiveDate(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                    />
                  </div>
                </div>
              )}

              {requestType === "Performance Evaluation Request" && (
                <div>
                  <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Evaluation Period / Cycle *
                  </label>
                  <input
                    required
                    value={evalPeriod}
                    onChange={(e) => setEvalPeriod(e.target.value)}
                    placeholder="e.g. Q4 2026, Annual Appraisal 2026"
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Reason / Details *
                  </label>
                  <input
                    type="text"
                    required
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    placeholder="Provide details for your request..."
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Priority
                  </label>
                  <select
                    value={priority}
                    onChange={(e) => setPriority(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                  >
                    <option value="LOW">Low</option>
                    <option value="MEDIUM">Medium</option>
                    <option value="HIGH">High</option>
                    <option value="URGENT">Urgent</option>
                  </select>
                </div>
              </div>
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
                Submit Request
              </button>
            </div>
          </form>
        </div>
      )}
      {logsModal && (
        <ActivityLogsModal
          isOpen
          onClose={() => setLogsModal(null)}
          title={logsModal.title}
          subtitle={logsModal.subtitle}
          entityType="REQUEST"
          entityId={logsModal.entityId}
        />
      )}
    </div>
  );
}
