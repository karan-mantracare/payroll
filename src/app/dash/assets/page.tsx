"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  CheckCircle2,
  Flag,
  History,
  Laptop,
  Loader2,
  Plus,
  RefreshCw,
  RotateCcw,
  X,
} from "lucide-react";
import { HorizontalScrollTable } from "@/components/HorizontalScrollTable";
import { InfoTooltip } from "@/components/InfoTooltip";

const ACTION_BADGE: Record<string, string> = {
  ASSIGNED: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800",
  RETURNED: "bg-cyan-50 text-cyan-700 border-cyan-200 dark:bg-cyan-950/40 dark:text-cyan-300 dark:border-cyan-800",
  CHANGED: "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800",
  DAMAGED: "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800",
  COMMENT: "bg-violet-50 text-violet-700 border-violet-200 dark:bg-violet-950/40 dark:text-violet-300 dark:border-violet-800",
};

function formatDateTime(ts?: number | null) {
  if (!ts) return "—";
  return new Date(ts).toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function EmployeeAssetsHistoryPage() {
  const [currentAssets, setCurrentAssets] = useState<any[]>([]);
  const [historyLogs, setHistoryLogs] = useState<any[]>([]);
  const [assetRequests, setAssetRequests] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [reportTarget, setReportTarget] = useState<any | null>(null);
  const [reportReason, setReportReason] = useState("");
  const [reporting, setReporting] = useState(false);

  const showToast = (type: "success" | "error", text: string) => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 4000);
  };

  const fetchHistory = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/payroll/api/dash/assets", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setCurrentAssets(data.currentAssets || []);
        setHistoryLogs(data.historyLogs || []);
        setAssetRequests(data.assetRequests || []);
      }
    } catch {}
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchHistory();
  }, [fetchHistory]);

  useEffect(() => {
    if (!reportTarget) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setReportTarget(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [reportTarget]);

  const handleSubmitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reportTarget || !reportReason.trim()) return;
    setReporting(true);
    try {
      const orgId =
        typeof window !== "undefined"
          ? window.localStorage.getItem("payroll_selected_company_id") || ""
          : "";
      const res = await fetch("/payroll/api/dash/assets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(orgId ? { organizationId: orgId } : {}),
          assetType: reportTarget.assetType,
          assetTag: reportTarget.assetTag,
          reason: reportReason.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to submit report");
      showToast("success", "Dispute / report submitted to IT.");
      setReportTarget(null);
      setReportReason("");
      await fetchHistory();
    } catch (err: any) {
      showToast("error", err?.message || "Failed to submit report");
    } finally {
      setReporting(false);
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
            <Laptop className="w-6 h-6 text-[#36B4FF]" />
            Assets History
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            View assets currently assigned to you, collection/return records, and any damage claims.
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          <button
            onClick={fetchHistory}
            title="Refresh Assets History"
            aria-label="Refresh Assets History"
            className="inline-flex items-center justify-center w-9 h-9 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
          <Link
            href="/dash/requests?new=1&type=Asset%20Request"
            title="New Asset Request"
            aria-label="New Asset Request"
            className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-[#293381] hover:bg-[#1F2664] text-white shadow-sm transition"
          >
            <Plus className="w-4 h-4" />
          </Link>
        </div>
      </div>

      {/* Currently Assigned Assets */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm space-y-3">
        <h2 className="text-sm font-bold text-[#293381] dark:text-white flex items-center">
          Currently Assigned to Me ({currentAssets.length})
          <InfoTooltip text="Assets you currently hold. Click the Return icon on a card to submit a return request to IT." />
        </h2>
        {loading ? (
          <div className="py-6 text-center text-xs text-slate-400">
            <Loader2 className="w-5 h-5 animate-spin mx-auto mb-2 text-[#36B4FF]" />
            Loading assigned assets...
          </div>
        ) : currentAssets.length === 0 ? (
          <p className="text-xs text-slate-400">No assets are currently assigned to you.</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {currentAssets.map((a) => (
              <div
                key={a.id}
                className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 flex flex-col justify-between gap-2.5"
              >
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#293381] dark:text-[#36B4FF]">
                      {a.assetType}
                    </span>
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300">
                      {a.assetTag}
                    </span>
                  </div>
                  <div className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                    {a.brand} — {a.modelNo}
                  </div>
                </div>
                <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-200/70 dark:border-slate-700/60">
                  <span className="text-[11px] text-slate-400">
                    Assigned {formatDateTime(a.assignedAt)}
                  </span>
                  <Link
                    href={`/dash/requests?new=1&type=Asset%20Request&assetSubType=COLLECTION&assetType=${encodeURIComponent(
                      a.assetType
                    )}&currentAssetId=${encodeURIComponent(
                      a.id
                    )}&currentAssetLabel=${encodeURIComponent(
                      `${a.assetType} (${a.assetTag})`
                    )}`}
                    title="Return Asset"
                    aria-label="Return Asset"
                    className="inline-flex items-center justify-center p-1.5 rounded-lg border border-rose-200 dark:border-rose-800/60 bg-white dark:bg-slate-900 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Asset Movement & Damage History */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 flex items-center gap-2">
          <History className="w-4 h-4 text-[#36B4FF]" />
          <h2 className="text-sm font-bold text-[#293381] dark:text-white flex items-center">
            Movement &amp; Damage Claim History
            <InfoTooltip text="Shows assignments, returns, and any Damage Claims. Click Report on unreceived items if something was added wrongly." />
          </h2>
        </div>
        <HorizontalScrollTable>
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50/80 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <th className="py-3 px-4">Action</th>
                <th className="py-3 px-4">Asset</th>
                <th className="py-3 px-4">Details &amp; Claims</th>
                <th className="py-3 px-4">Handled By</th>
                <th className="py-3 px-4">Date</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-400">
                    Loading history...
                  </td>
                </tr>
              ) : historyLogs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-400">
                    No asset movement history recorded yet.
                  </td>
                </tr>
              ) : (
                historyLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40">
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                          ACTION_BADGE[log.action] || ACTION_BADGE.ASSIGNED
                        }`}
                      >
                        {log.action}
                      </span>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <div className="font-semibold text-slate-800 dark:text-slate-100">
                        {log.assetType}
                      </div>
                      {log.assetTag && (
                        <div className="text-[10px] font-mono text-slate-400">{log.assetTag}</div>
                      )}
                    </td>
                    <td className="py-3 px-4 text-slate-700 dark:text-slate-200 max-w-md">
                      {log.details}
                    </td>
                    <td className="py-3 px-4 text-slate-500 whitespace-nowrap">
                      {log.performedBy}
                    </td>
                    <td className="py-3 px-4 text-slate-500 whitespace-nowrap">
                      {formatDateTime(log.createdAt)}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      {(() => {
                        const isCurrentlyAssigned = currentAssets.some(
                          (a) => a.assetTag === log.assetTag
                        );
                        const isMarkedReceived = assetRequests.some(
                          (r) =>
                            r.status === "RECEIVED" &&
                            (r.currentAssetLabel?.includes(log.assetTag) ||
                              (log.action === "ASSIGNED" &&
                                r.assetType === log.assetType &&
                                Math.abs(Number(r.createdAt) - Number(log.createdAt)) < 60 * 60 * 1000))
                        );

                        const canReport =
                          (log.action === "DAMAGED" && !isMarkedReceived) ||
                          (log.action === "ASSIGNED" && isCurrentlyAssigned && !isMarkedReceived);

                        if (!canReport) return null;
                        return (
                          <button
                            type="button"
                            onClick={() => {
                              setReportTarget(log);
                              setReportReason("");
                            }}
                            title={
                              log.action === "DAMAGED"
                                ? "Report / Dispute Damage Claim"
                                : "Report Issue with Assigned Asset"
                            }
                            aria-label="Report"
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-amber-200 dark:border-amber-800/60 bg-amber-50/70 dark:bg-amber-950/30 text-amber-700 dark:text-amber-300 hover:bg-amber-100 text-[11px] font-semibold transition"
                          >
                            <Flag className="w-3 h-3" />
                            Report
                          </button>
                        );
                      })()}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </HorizontalScrollTable>
      </div>

      {/* IT Asset Requests Linked to Employee */}
      {assetRequests.length > 0 && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800">
            <h2 className="text-sm font-bold text-[#293381] dark:text-white">
              IT Asset Requests &amp; Collections ({assetRequests.length})
            </h2>
          </div>
          <HorizontalScrollTable>
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50/80 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <th className="py-3 px-4">Request ID</th>
                  <th className="py-3 px-4">Type</th>
                  <th className="py-3 px-4">Asset</th>
                  <th className="py-3 px-4">Notes</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {assetRequests.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40">
                    <td className="py-3 px-4 font-mono font-bold text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      {r.requestCode}
                    </td>
                    <td className="py-3 px-4 font-semibold text-[#293381] dark:text-[#36B4FF] whitespace-nowrap">
                      {r.requestType === "COLLECTION"
                        ? "Collection of Asset"
                        : r.requestType === "CHANGE_ASSET"
                        ? "Change of Asset"
                        : "New Asset"}
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-medium text-slate-800 dark:text-slate-100">{r.assetType}</div>
                      {r.currentAssetLabel && (
                        <div className="text-[10px] text-slate-400">{r.currentAssetLabel}</div>
                      )}
                    </td>
                    <td className="py-3 px-4 text-slate-600 dark:text-slate-300 max-w-sm">
                      {r.resolutionNotes || r.reason}
                    </td>
                    <td className="py-3 px-4">
                      <span className="px-2 py-0.5 rounded-full border text-[10px] font-bold uppercase bg-slate-50 dark:bg-slate-800">
                        {r.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-slate-500 whitespace-nowrap">
                      {formatDateTime(r.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </HorizontalScrollTable>
        </div>
      )}

      {/* Report / Dispute Damage Claim Modal */}
      {reportTarget && (
        <div
          onClick={() => setReportTarget(null)}
          className="fixed inset-0 z-[105] flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-[2px]"
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleSubmitReport}
            className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden"
          >
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h3 className="text-base font-bold text-[#293381] dark:text-white flex items-center gap-2">
                <Flag className="w-4 h-4 text-amber-500" />
                Report / Dispute Claim
              </h3>
              <button type="button" onClick={() => setReportTarget(null)} className="text-slate-400">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-3.5 text-xs">
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300">
                <div className="font-semibold text-slate-800 dark:text-white mb-0.5">
                  {reportTarget.assetType} {reportTarget.assetTag ? `(${reportTarget.assetTag})` : ""}
                </div>
                <div>{reportTarget.details}</div>
              </div>
              <div>
                <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Reason for Reporting *
                </label>
                <input
                  type="text"
                  required
                  value={reportReason}
                  onChange={(e) => setReportReason(e.target.value)}
                  placeholder="e.g. Claim was wrongly added; product was in working condition"
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </div>
            </div>
            <div className="px-6 py-3.5 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReportTarget(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={reporting}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold disabled:opacity-60"
              >
                {reporting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Submit Report
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
