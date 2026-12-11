"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Laptop,
  Plus,
  Search,
  History,
  ArrowLeftRight,
  RotateCcw,
  X,
  Loader2,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  Send,
} from "lucide-react";
import { HorizontalScrollTable } from "@/components/HorizontalScrollTable";
import { InfoTooltip } from "@/components/InfoTooltip";

interface EmployeeRow {
  id: string;
  employeeCode?: string;
  fullName: string;
  email: string;
  jobTitle?: string;
}

interface AssetUnit {
  id: string;
  assetType: string;
  assetTag: string;
  modelNo: string;
  brand: string;
  assignedEmployeeId?: string | null;
  assignedEmployeeName?: string | null;
  assignedAt?: number | null;
}

interface MovementLog {
  id: string;
  assetId?: string | null;
  assetType: string;
  assetTag?: string | null;
  modelNo?: string | null;
  action: string;
  employeeId?: string | null;
  employeeName?: string | null;
  performedBy: string;
  details: string;
  createdAt: number;
}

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

export default function ItAssetManagementPage() {
  const [employees, setEmployees] = useState<EmployeeRow[]>([]);
  const [assignedAssets, setAssignedAssets] = useState<AssetUnit[]>([]);
  const [freeAssets, setFreeAssets] = useState<AssetUnit[]>([]);
  const [movementLogs, setMovementLogs] = useState<MovementLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [toast, setToast] = useState<{ type: "success" | "error"; text: string } | null>(null);

  // Modals / Drawers
  const [assignModalEmp, setAssignModalEmp] = useState<EmployeeRow | null>(null);
  const [assignAssetId, setAssignAssetId] = useState("");
  const [assignNotes, setAssignNotes] = useState("");

  const [collectAsset, setCollectAsset] = useState<AssetUnit | null>(null);
  const [collectCondition, setCollectCondition] = useState<"FREE" | "DAMAGED">("FREE");
  const [collectNotes, setCollectNotes] = useState("");
  const [collectProductAmount, setCollectProductAmount] = useState("");
  const [collectClaimPercent, setCollectClaimPercent] = useState("100");

  const [changeAsset, setChangeAsset] = useState<AssetUnit | null>(null);
  const [changeNewAssetId, setChangeNewAssetId] = useState("");
  const [changeOldCondition, setChangeOldCondition] = useState<"FREE" | "DAMAGED">("FREE");
  const [changeNotes, setChangeNotes] = useState("");
  const [changeProductAmount, setChangeProductAmount] = useState("");
  const [changeClaimPercent, setChangeClaimPercent] = useState("100");

  const [historyEmployee, setHistoryEmployee] = useState<EmployeeRow | null>(null);
  const [historyComment, setHistoryComment] = useState("");
  const [postingComment, setPostingComment] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const historyScrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (historyEmployee) {
      requestAnimationFrame(() => {
        if (historyScrollRef.current) {
          historyScrollRef.current.scrollTop = historyScrollRef.current.scrollHeight;
        }
      });
    }
  }, [historyEmployee, movementLogs]);

  const showToast = (type: "success" | "error", text: string) => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 4000);
  };

  const getActiveOrgId = () =>
    typeof window !== "undefined"
      ? window.localStorage.getItem("payroll_selected_company_id") || ""
      : "";

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const orgId = getActiveOrgId();
      const qs = orgId ? `?organizationId=${encodeURIComponent(orgId)}` : "";
      const res = await fetch(`/payroll/api/it/management${qs}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load IT management data");
      setEmployees(data.employees || []);
      setAssignedAssets(data.assignedAssets || []);
      setFreeAssets(data.freeAssets || []);
      setMovementLogs(data.movementLogs || []);
    } catch (err: any) {
      showToast("error", err?.message || "Failed to load IT management data");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (assignModalEmp) setAssignModalEmp(null);
      else if (collectAsset) setCollectAsset(null);
      else if (changeAsset) setChangeAsset(null);
      else if (historyEmployee) setHistoryEmployee(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [assignModalEmp, collectAsset, changeAsset, historyEmployee]);

  const assetsByEmployee = useMemo(() => {
    const map = new Map<string, AssetUnit[]>();
    for (const a of assignedAssets) {
      if (!a.assignedEmployeeId) continue;
      const list = map.get(a.assignedEmployeeId) || [];
      list.push(a);
      map.set(a.assignedEmployeeId, list);
    }
    return map;
  }, [assignedAssets]);

  const logsByEmployee = useMemo(() => {
    const map = new Map<string, MovementLog[]>();
    for (const l of movementLogs) {
      if (!l.employeeId) continue;
      const list = map.get(l.employeeId) || [];
      list.push(l);
      map.set(l.employeeId, list);
    }
    return map;
  }, [movementLogs]);

  const filteredEmployees = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return employees;
    return employees.filter(
      (e) =>
        e.fullName.toLowerCase().includes(q) ||
        (e.employeeCode || "").toLowerCase().includes(q) ||
        e.email.toLowerCase().includes(q)
    );
  }, [employees, search]);

  const handleAssign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assignModalEmp || !assignAssetId) return;
    setSubmitting(true);
    try {
      const orgId = getActiveOrgId();
      const res = await fetch("/payroll/api/it/management", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(orgId ? { organizationId: orgId } : {}),
          operation: "ASSIGN",
          assetId: assignAssetId,
          employeeId: assignModalEmp.id,
          employeeName: assignModalEmp.fullName,
          notes: assignNotes,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to assign asset");
      showToast("success", `Asset assigned to ${assignModalEmp.fullName}.`);
      setAssignModalEmp(null);
      setAssignAssetId("");
      setAssignNotes("");
      await fetchData();
    } catch (err: any) {
      showToast("error", err?.message || "Failed to assign asset");
    } finally {
      setSubmitting(false);
    }
  };

  const handleCollect = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!collectAsset) return;
    setSubmitting(true);
    try {
      const orgId = getActiveOrgId();
      const pAmt = Number(collectProductAmount) || 0;
      const cPct = Math.min(100, Math.max(0, Number(collectClaimPercent) || 0));
      const res = await fetch("/payroll/api/it/management", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(orgId ? { organizationId: orgId } : {}),
          operation: "COLLECT",
          assetId: collectAsset.id,
          returnCondition: collectCondition,
          notes: collectNotes,
          ...(collectCondition === "DAMAGED" && pAmt > 0
            ? {
                damageClaim: {
                  productAmount: pAmt,
                  claimPercent: cPct,
                  totalClaimAmount: (pAmt * cPct) / 100,
                },
              }
            : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to collect asset");
      showToast("success", `${collectAsset.assetTag} collected (${collectCondition}).`);
      setCollectAsset(null);
      setCollectNotes("");
      await fetchData();
    } catch (err: any) {
      showToast("error", err?.message || "Failed to collect asset");
    } finally {
      setSubmitting(false);
    }
  };

  const handleChange = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!changeAsset || !changeNewAssetId) return;
    setSubmitting(true);
    try {
      const orgId = getActiveOrgId();
      const pAmt = Number(changeProductAmount) || 0;
      const cPct = Math.min(100, Math.max(0, Number(changeClaimPercent) || 0));
      const res = await fetch("/payroll/api/it/management", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(orgId ? { organizationId: orgId } : {}),
          operation: "CHANGE",
          oldAssetId: changeAsset.id,
          newAssetId: changeNewAssetId,
          oldCondition: changeOldCondition,
          notes: changeNotes,
          ...(changeOldCondition === "DAMAGED" && pAmt > 0
            ? {
                damageClaim: {
                  productAmount: pAmt,
                  claimPercent: cPct,
                  totalClaimAmount: (pAmt * cPct) / 100,
                },
              }
            : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to change asset");
      showToast("success", `Asset replaced successfully.`);
      setChangeAsset(null);
      setChangeNewAssetId("");
      setChangeNotes("");
      await fetchData();
    } catch (err: any) {
      showToast("error", err?.message || "Failed to change asset");
    } finally {
      setSubmitting(false);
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

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-[#293381]/10 dark:bg-[#36B4FF]/15 flex items-center justify-center text-[#293381] dark:text-[#36B4FF]">
            <Laptop className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-[#293381] dark:text-white tracking-tight">
              Asset Management
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Employee-wise asset allocation, replacements, collections, and full movement history.
            </p>
          </div>
        </div>

        <button
          onClick={fetchData}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition self-start sm:self-auto"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Refresh
        </button>
      </div>

      {/* Search */}
      <div className="relative w-full max-w-sm">
        <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search employee name, code, or email..."
          className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#36B4FF]"
        />
      </div>

      {/* Employee-wise Allocation Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm overflow-hidden">
        <HorizontalScrollTable>
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/80 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <th className="py-3.5 px-4">Employee</th>
                <th className="py-3.5 px-4">
                  Allocated Assets
                  <InfoTooltip text="Assets currently held by the employee. Use Replace or Collect icons to move an asset." />
                </th>
                <th className="py-3.5 px-4">
                  Last Asset Movement
                  <InfoTooltip text="Most recent assignment, return, or replacement recorded for this employee." />
                </th>
                <th className="py-3.5 px-4 text-right">
                  Actions
                  <InfoTooltip text="Click Movements to inspect the full asset timeline and add comments." align="right" />
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
              {loading ? (
                <tr>
                  <td colSpan={4} className="py-12 text-center text-slate-400">
                    <Loader2 className="w-5 h-5 animate-spin mx-auto mb-2 text-[#36B4FF]" />
                    Loading employee allocations...
                  </td>
                </tr>
              ) : filteredEmployees.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-12 text-center text-slate-400">
                    No employees with fulfilled asset requests found.
                  </td>
                </tr>
              ) : (
                filteredEmployees.map((emp) => {
                  const held = assetsByEmployee.get(emp.id) || [];
                  const empLogs = logsByEmployee.get(emp.id) || [];
                  const latestLog = empLogs[empLogs.length - 1];
                  return (
                    <tr key={emp.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40 align-top">
                      <td className="py-3.5 px-4 min-w-[200px]">
                        <div className="font-semibold text-[#293381] dark:text-white">{emp.fullName}</div>
                        <div className="text-[11px] text-slate-400">
                          {emp.employeeCode ? `${emp.employeeCode} • ` : ""}
                          {emp.jobTitle || emp.email}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 min-w-[300px]">
                        {held.length === 0 ? (
                          <span className="text-slate-400 italic">No active assets assigned</span>
                        ) : (
                          <div className="space-y-2">
                            {held.map((asset) => (
                              <div
                                key={asset.id}
                                className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700"
                              >
                                <div>
                                  <div className="font-semibold text-slate-800 dark:text-slate-100">
                                    {asset.assetType} — {asset.brand} {asset.modelNo}
                                  </div>
                                  <div className="text-[10px] text-slate-400">
                                    {asset.assetTag} • Assigned {formatDateTime(asset.assignedAt)}
                                  </div>
                                </div>
                                <div className="flex items-center gap-1 flex-shrink-0">
                                  <button
                                    onClick={() => {
                                      setChangeAsset(asset);
                                      setChangeNewAssetId("");
                                      setChangeOldCondition("FREE");
                                    }}
                                    title="Change / Replace Asset"
                                    className="p-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-950/30"
                                  >
                                    <ArrowLeftRight className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    onClick={() => {
                                      setCollectAsset(asset);
                                      setCollectCondition("FREE");
                                    }}
                                    title="Collect / Return Asset"
                                    className="p-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                                  >
                                    <RotateCcw className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </td>
                      <td className="py-3.5 px-4 min-w-[200px]">
                        {latestLog ? (
                          <div>
                            <div className="font-semibold text-slate-700 dark:text-slate-200">
                              {latestLog.action} ({latestLog.assetType})
                            </div>
                            <div className="text-[11px] text-slate-400">
                              {formatDateTime(latestLog.createdAt)}
                            </div>
                          </div>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          <button
                            onClick={() => setHistoryEmployee(emp)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-200 hover:border-[#36B4FF] text-[11px] font-semibold transition"
                          >
                            <History className="w-3.5 h-3.5" />
                            Movements ({empLogs.length})
                          </button>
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

      {/* Assign Asset Modal */}
      {assignModalEmp && (
        <div
          onClick={() => setAssignModalEmp(null)}
          className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-[2px]"
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleAssign}
            className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden"
          >
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h3 className="text-base font-bold text-[#293381] dark:text-white">
                Assign Asset to {assignModalEmp.fullName}
              </h3>
              <button type="button" onClick={() => setAssignModalEmp(null)} className="text-slate-400">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Select Free Asset *
                </label>
                <select
                  required
                  value={assignAssetId}
                  onChange={(e) => setAssignAssetId(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-white"
                >
                  <option value="">-- Choose available asset --</option>
                  {freeAssets.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.assetType} | {a.brand} {a.modelNo} ({a.assetTag})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Notes
                </label>
                <input
                  value={assignNotes}
                  onChange={(e) => setAssignNotes(e.target.value)}
                  placeholder="Optional handover notes"
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-white"
                />
              </div>
            </div>
            <div className="px-6 py-3.5 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setAssignModalEmp(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting || !assignAssetId}
                className="px-4 py-2 rounded-xl bg-[#293381] text-white text-xs font-semibold disabled:opacity-60"
              >
                Assign Asset
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Collect Asset Modal */}
      {collectAsset && (
        <div
          onClick={() => setCollectAsset(null)}
          className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-[2px]"
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleCollect}
            className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden"
          >
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h3 className="text-base font-bold text-[#293381] dark:text-white">
                Collect {collectAsset.assetTag}
              </h3>
              <button type="button" onClick={() => setCollectAsset(null)} className="text-slate-400">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Returned Condition
                </label>
                <select
                  value={collectCondition}
                  onChange={(e) => setCollectCondition(e.target.value as "FREE" | "DAMAGED")}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-white"
                >
                  <option value="FREE">Good Condition (Return to Free Stock)</option>
                  <option value="DAMAGED">Damaged</option>
                </select>
              </div>
              {collectCondition === "DAMAGED" && (
                <div className="p-3 rounded-xl border border-rose-200 dark:border-rose-800/60 bg-rose-50/60 dark:bg-rose-950/20 space-y-2.5">
                  <div className="font-bold text-rose-700 dark:text-rose-300 text-[11px]">
                    Damage Claim
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className="block text-[10px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                        Product Amount (₹)
                      </label>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={collectProductAmount}
                        onChange={(e) => setCollectProductAmount(e.target.value)}
                        placeholder="0"
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                        Claim %
                      </label>
                      <input
                        type="number"
                        min="0"
                        max="100"
                        step="1"
                        value={collectClaimPercent}
                        onChange={(e) => setCollectClaimPercent(e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                        Total to Claim
                      </label>
                      <div className="px-2.5 py-1.5 rounded-lg border border-rose-200 dark:border-rose-800 bg-white dark:bg-slate-900 font-bold text-rose-700 dark:text-rose-300">
                        ₹
                        {(
                          ((Number(collectProductAmount) || 0) *
                            Math.min(100, Math.max(0, Number(collectClaimPercent) || 0))) /
                          100
                        ).toLocaleString("en-IN", { maximumFractionDigits: 2 })}
                      </div>
                    </div>
                  </div>
                </div>
              )}
              <div>
                <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Notes
                </label>
                <input
                  value={collectNotes}
                  onChange={(e) => setCollectNotes(e.target.value)}
                  placeholder="Collection remarks"
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-white"
                />
              </div>
            </div>
            <div className="px-6 py-3.5 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setCollectAsset(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-4 py-2 rounded-xl bg-rose-600 text-white text-xs font-semibold disabled:opacity-60"
              >
                Confirm Collection
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Change Asset Modal */}
      {changeAsset && (
        <div
          onClick={() => setChangeAsset(null)}
          className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-[2px]"
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleChange}
            className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden"
          >
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h3 className="text-base font-bold text-[#293381] dark:text-white">
                Replace {changeAsset.assetTag}
              </h3>
              <button type="button" onClick={() => setChangeAsset(null)} className="text-slate-400">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Replacement Free Asset *
                </label>
                <select
                  required
                  value={changeNewAssetId}
                  onChange={(e) => setChangeNewAssetId(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-white"
                >
                  <option value="">-- Choose replacement asset --</option>
                  {freeAssets.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.assetType} | {a.brand} {a.modelNo} ({a.assetTag})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Old Asset Condition
                </label>
                <select
                  value={changeOldCondition}
                  onChange={(e) => setChangeOldCondition(e.target.value as "FREE" | "DAMAGED")}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-white"
                >
                  <option value="FREE">Good Condition (Free Stock)</option>
                  <option value="DAMAGED">Damaged</option>
                </select>
              </div>
              {changeOldCondition === "DAMAGED" && (
                <div className="p-3 rounded-xl border border-rose-200 dark:border-rose-800/60 bg-rose-50/60 dark:bg-rose-950/20 space-y-2.5">
                  <div className="font-bold text-rose-700 dark:text-rose-300 text-[11px]">
                    Damage Claim
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className="block text-[10px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                        Product Amount (₹)
                      </label>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={changeProductAmount}
                        onChange={(e) => setChangeProductAmount(e.target.value)}
                        placeholder="0"
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                        Claim %
                      </label>
                      <input
                        type="number"
                        min="0"
                        max="100"
                        step="1"
                        value={changeClaimPercent}
                        onChange={(e) => setChangeClaimPercent(e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                        Total to Claim
                      </label>
                      <div className="px-2.5 py-1.5 rounded-lg border border-rose-200 dark:border-rose-800 bg-white dark:bg-slate-900 font-bold text-rose-700 dark:text-rose-300">
                        ₹
                        {(
                          ((Number(changeProductAmount) || 0) *
                            Math.min(100, Math.max(0, Number(changeClaimPercent) || 0))) /
                          100
                        ).toLocaleString("en-IN", { maximumFractionDigits: 2 })}
                      </div>
                    </div>
                  </div>
                </div>
              )}
              <div>
                <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Reason / Notes
                </label>
                <input
                  value={changeNotes}
                  onChange={(e) => setChangeNotes(e.target.value)}
                  placeholder="Optional replacement remarks"
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-white"
                />
              </div>
            </div>
            <div className="px-6 py-3.5 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setChangeAsset(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting || !changeNewAssetId}
                className="px-4 py-2 rounded-xl bg-[#293381] text-white text-xs font-semibold disabled:opacity-60"
              >
                Replace Asset
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Employee Movement History Right Drawer */}
      {historyEmployee && (
        <div
          onClick={() => setHistoryEmployee(null)}
          className="fixed inset-0 z-[100] flex justify-end bg-slate-900/40 backdrop-blur-[2px]"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full md:w-1/2 h-full bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col"
          >
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-[#293381] dark:text-white">
                  {historyEmployee.fullName} — Asset Movement History
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Chronological log of every asset assigned, changed, or collected
                </p>
              </div>
              <button onClick={() => setHistoryEmployee(null)} className="text-slate-400 hover:text-slate-700">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div ref={historyScrollRef} className="flex-1 overflow-y-auto p-6 space-y-3">
              {(logsByEmployee.get(historyEmployee.id) || []).length === 0 ? (
                <div className="py-12 text-center text-xs text-slate-400">
                  No asset movements recorded for this employee yet.
                </div>
              ) : (
                (logsByEmployee.get(historyEmployee.id) || []).map((log) => (
                  <div
                    key={log.id}
                    className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40 space-y-1"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold text-[#293381] dark:text-[#36B4FF]">
                        {log.action} • {log.assetType} {log.assetTag ? `(${log.assetTag})` : ""}
                      </span>
                      <span className="text-[11px] text-slate-400">{formatDateTime(log.createdAt)}</span>
                    </div>
                    <p className="text-xs text-slate-700 dark:text-slate-200">{log.details}</p>
                    <div className="text-[10px] text-slate-400">By {log.performedBy}</div>
                  </div>
                ))
              )}
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!historyEmployee || !historyComment.trim()) return;
                setPostingComment(true);
                try {
                  const orgId = getActiveOrgId();
                  const res = await fetch("/payroll/api/it/logs", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                      ...(orgId ? { organizationId: orgId } : {}),
                      assetType: "Employee Asset",
                      employeeId: historyEmployee.id,
                      employeeName: historyEmployee.fullName,
                      comment: historyComment.trim(),
                    }),
                  });
                  const data = await res.json();
                  if (!res.ok) throw new Error(data.error || "Failed to add comment");
                  setMovementLogs((prev) => [...prev, data.log]);
                  setHistoryComment("");
                } catch (err: any) {
                  showToast("error", err?.message || "Failed to add comment");
                } finally {
                  setPostingComment(false);
                }
              }}
              className="px-6 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/30 flex items-center gap-2"
            >
              <input
                type="text"
                value={historyComment}
                onChange={(e) => setHistoryComment(e.target.value)}
                placeholder="Write a comment..."
                className="flex-1 px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#36B4FF]"
              />
              <button
                type="submit"
                disabled={postingComment || !historyComment.trim()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#293381] hover:bg-[#1F2664] text-white text-xs font-semibold disabled:opacity-50 transition"
              >
                {postingComment ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Send className="w-3.5 h-3.5" />
                )}
                Comment
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
