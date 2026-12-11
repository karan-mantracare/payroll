"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ClipboardList,
  Plus,
  Search,
  CheckCircle2,
  XCircle,
  X,
  Loader2,
  AlertTriangle,
  RefreshCw,
  Check,
  PackageCheck,
  Eye,
} from "lucide-react";
import { HorizontalScrollTable } from "@/components/HorizontalScrollTable";
import ActivityLogsModal from "@/components/ActivityLogsModal";
import { InfoTooltip } from "@/components/InfoTooltip";

interface AssetRequestRow {
  id: string;
  requestCode: string;
  requestType: "NEW_ASSET" | "CHANGE_ASSET" | "COLLECTION";
  assetType: string;
  modelNo?: string | null;
  employeeId: string;
  employeeName: string;
  currentAssetId?: string | null;
  currentAssetLabel?: string | null;
  reason: string;
  priority: "LOW" | "MEDIUM" | "HIGH" | "URGENT";
  status: "PENDING" | "APPROVED" | "FULFILLED" | "REJECTED";
  requestedBy: string;
  resolvedBy?: string | null;
  resolvedAt?: number | null;
  resolutionNotes?: string | null;
  createdAt: number;
}

const REQUEST_TYPE_LABEL: Record<string, { label: string; cls: string }> = {
  NEW_ASSET: {
    label: "New Asset",
    cls: "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-800",
  },
  CHANGE_ASSET: {
    label: "Change of Asset",
    cls: "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800",
  },
  COLLECTION: {
    label: "Collection of Asset",
    cls: "bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-950/40 dark:text-purple-300 dark:border-purple-800",
  },
};

const STATUS_BADGE: Record<string, string> = {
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

export default function ItAssetRequestsPage() {
  const [requests, setRequests] = useState<AssetRequestRow[]>([]);
  const [employees, setEmployees] = useState<any[]>([]);
  const [assets, setAssets] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const [typeFilter, setTypeFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [search, setSearch] = useState("");
  const [toast, setToast] = useState<{ type: "success" | "error"; text: string } | null>(null);

  // Create Request Modal
  const [showCreate, setShowCreate] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [empSearch, setEmpSearch] = useState("");
  const [empDropdownOpen, setEmpDropdownOpen] = useState(false);
  const [newReq, setNewReq] = useState({
    requestType: "NEW_ASSET",
    assetType: "",
    modelNo: "",
    employeeId: "",
    currentAssetId: "",
    priority: "MEDIUM",
    reason: "",
  });

  // Fulfill Modal
  const [fulfillReq, setFulfillReq] = useState<AssetRequestRow | null>(null);
  const [assignAssetId, setAssignAssetId] = useState("");
  const [returnCondition, setReturnCondition] = useState<"FREE" | "DAMAGED">("FREE");
  const [damageProductAmount, setDamageProductAmount] = useState("");
  const [damageClaimPercent, setDamageClaimPercent] = useState("100");
  const [resolutionNotes, setResolutionNotes] = useState("");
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

  const fetchRequests = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      const orgId = getActiveOrgId();
      if (orgId) params.set("organizationId", orgId);
      if (typeFilter !== "ALL") params.set("requestType", typeFilter);
      if (statusFilter !== "ALL") params.set("status", statusFilter);

      const res = await fetch(`/payroll/api/it/requests?${params.toString()}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load IT asset requests");
      setRequests(data.requests || []);
      setEmployees(data.employees || []);
      setAssets(data.assets || []);
    } catch (err: any) {
      showToast("error", err?.message || "Failed to load IT asset requests");
    } finally {
      setLoading(false);
    }
  }, [typeFilter, statusFilter]);

  useEffect(() => {
    fetchRequests();
  }, [fetchRequests]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (fulfillReq) setFulfillReq(null);
      else if (showCreate) setShowCreate(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [fulfillReq, showCreate]);

  const freeAssets = useMemo(() => assets.filter((a) => a.status === "FREE"), [assets]);

  // Distinct Asset Types from Inventory with total & free stock counts
  const inventoryAssetTypes = useMemo(() => {
    const map = new Map<string, { assetType: string; freeCount: number; totalCount: number }>();
    for (const a of assets) {
      const existing = map.get(a.assetType) || { assetType: a.assetType, freeCount: 0, totalCount: 0 };
      existing.totalCount += 1;
      if (a.status === "FREE") existing.freeCount += 1;
      map.set(a.assetType, existing);
    }
    return Array.from(map.values()).sort((a, b) => a.assetType.localeCompare(b.assetType));
  }, [assets]);

  // Distinct Model Numbers for the selected Asset Type with available (Free) stock
  const modelsForSelectedType = useMemo(() => {
    if (!newReq.assetType) return [];
    const map = new Map<string, { modelNo: string; brand: string; freeCount: number; totalCount: number }>();
    for (const a of assets) {
      if (a.assetType !== newReq.assetType) continue;
      const key = `${a.modelNo}||${a.brand}`;
      const existing = map.get(key) || { modelNo: a.modelNo, brand: a.brand, freeCount: 0, totalCount: 0 };
      existing.totalCount += 1;
      if (a.status === "FREE") existing.freeCount += 1;
      map.set(key, existing);
    }
    return Array.from(map.values()).sort((a, b) => a.modelNo.localeCompare(b.modelNo));
  }, [assets, newReq.assetType]);

  const availableStockForSelection = useMemo(() => {
    if (!newReq.assetType) return 0;
    if (newReq.modelNo) {
      return freeAssets.filter(
        (a) => a.assetType === newReq.assetType && a.modelNo === newReq.modelNo
      ).length;
    }
    return freeAssets.filter((a) => a.assetType === newReq.assetType).length;
  }, [freeAssets, newReq.assetType, newReq.modelNo]);

  const requiresFreeStock =
    newReq.requestType === "NEW_ASSET" || newReq.requestType === "CHANGE_ASSET";

  const selectedModalEmployee = useMemo(
    () => employees.find((e) => e.id === newReq.employeeId),
    [employees, newReq.employeeId]
  );

  const employeeAssignedAssets = useMemo(
    () =>
      assets.filter(
        (a) =>
          a.status === "ASSIGNED" &&
          (a.assignedEmployeeId === newReq.employeeId ||
            (selectedModalEmployee?.fullName &&
              a.assignedEmployeeName === selectedModalEmployee.fullName))
      ),
    [assets, newReq.employeeId, selectedModalEmployee]
  );

  const filteredModalEmployees = useMemo(() => {
    const q = empSearch.trim().toLowerCase();
    if (!q) return employees;
    return employees.filter(
      (e) =>
        String(e.fullName || "").toLowerCase().includes(q) ||
        String(e.employeeCode || "").toLowerCase().includes(q)
    );
  }, [employees, empSearch]);

  const filteredRequests = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return requests;
    return requests.filter(
      (r) =>
        r.employeeName.toLowerCase().includes(q) ||
        r.assetType.toLowerCase().includes(q) ||
        r.reason.toLowerCase().includes(q)
    );
  }, [requests, search]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const emp = employees.find((x) => x.id === newReq.employeeId);
    const curAsset = assets.find((x) => x.id === newReq.currentAssetId);
    if (!emp) return;

    if (requiresFreeStock && availableStockForSelection <= 0) {
      showToast("error", "No free stock available for the selected asset/model. Stock cannot go negative.");
      return;
    }

    setSubmitting(true);
    try {
      const orgId = getActiveOrgId();
      const res = await fetch("/payroll/api/it/requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(orgId ? { organizationId: orgId } : {}),
          requestType: newReq.requestType,
          assetType: newReq.assetType || curAsset?.assetType || "",
          modelNo: newReq.modelNo || null,
          employeeId: emp.id,
          employeeName: emp.fullName,
          currentAssetId: curAsset?.id || null,
          currentAssetLabel: curAsset
            ? `${curAsset.assetType} (${curAsset.assetTag})`
            : null,
          priority: newReq.priority,
          reason: newReq.reason,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to submit request");

      showToast("success", "IT asset request created.");
      window.dispatchEvent(new Event("payroll:it-requests-updated"));
      setShowCreate(false);
      setEmpSearch("");
      setEmpDropdownOpen(false);
      setNewReq({
        requestType: "NEW_ASSET",
        assetType: "",
        modelNo: "",
        employeeId: "",
        currentAssetId: "",
        priority: "MEDIUM",
        reason: "",
      });
      await fetchRequests();
    } catch (err: any) {
      showToast("error", err?.message || "Failed to create request");
    } finally {
      setSubmitting(false);
    }
  };

  const handleStatusUpdate = async (
    id: string,
    status: "APPROVED" | "FULFILLED" | "REJECTED",
    extra?: {
      assignAssetId?: string;
      returnCondition?: string;
      resolutionNotes?: string;
      damageClaim?: { productAmount: number; claimPercent: number; totalClaimAmount: number };
    }
  ) => {
    setSubmitting(true);
    try {
      const orgId = getActiveOrgId();
      const res = await fetch(`/payroll/api/it/requests/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(orgId ? { organizationId: orgId } : {}),
          status,
          ...extra,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to update request");
      showToast("success", `Request marked ${status}.`);
      window.dispatchEvent(new Event("payroll:it-requests-updated"));
      setFulfillReq(null);
      setAssignAssetId("");
      setResolutionNotes("");
      await fetchRequests();
    } catch (err: any) {
      showToast("error", err?.message || "Failed to update request");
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
            <ClipboardList className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-[#293381] dark:text-white tracking-tight">
              IT Asset Requests
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Manage requests for new assets, asset replacements, and asset collections.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={fetchRequests}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-600 dark:text-slate-300"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Refresh
          </button>
          <button
            onClick={() => setShowCreate(true)}
            title="New Asset Request"
            aria-label="New Asset Request"
            className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-[#293381] hover:bg-[#1F2664] text-white shadow-sm transition"
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Type Tabs & Filters */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="inline-flex flex-wrap gap-1.5 bg-slate-100 dark:bg-slate-800/80 p-1 rounded-xl">
          {[
            { id: "ALL", label: "All Requests" },
            { id: "NEW_ASSET", label: "New Assets" },
            { id: "CHANGE_ASSET", label: "Change of Assets" },
            { id: "COLLECTION", label: "Collection of Assets" },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setTypeFilter(tab.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                typeFilter === tab.id
                  ? "bg-white dark:bg-slate-900 text-[#293381] dark:text-[#36B4FF] shadow-sm"
                  : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2.5">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200"
          >
            <option value="ALL">All Statuses</option>
            <option value="PENDING">Pending</option>
            <option value="APPROVED">Approved</option>
            <option value="FULFILLED">Fulfilled</option>
            <option value="REJECTED">Rejected</option>
          </select>

          <div className="relative w-56">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search employee or asset..."
              className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
            />
          </div>
        </div>
      </div>

      {/* Requests Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm overflow-hidden">
        <HorizontalScrollTable>
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/80 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <th className="py-3.5 px-4">
                  Request ID
                  <InfoTooltip text="Unique tracking ID shared between Admin and Employee portals." />
                </th>
                <th className="py-3.5 px-4">Request Type</th>
                <th className="py-3.5 px-4">Employee</th>
                <th className="py-3.5 px-4">Asset Type</th>
                <th className="py-3.5 px-4">Reason</th>
                <th className="py-3.5 px-4">Priority</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4">Requested On</th>
                <th className="py-3.5 px-4 text-right">
                  Actions
                  <InfoTooltip text="View Logs & Comments, Approve, Fulfill (assign or collect & record Damage Claim), or Reject." align="right" />
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
              {loading ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-slate-400">
                    <Loader2 className="w-5 h-5 animate-spin mx-auto mb-2 text-[#36B4FF]" />
                    Loading requests...
                  </td>
                </tr>
              ) : filteredRequests.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-slate-400">
                    No asset requests found.
                  </td>
                </tr>
              ) : (
                filteredRequests.map((req) => {
                  const typeMeta = REQUEST_TYPE_LABEL[req.requestType] || REQUEST_TYPE_LABEL.NEW_ASSET;
                  return (
                    <tr key={req.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40">
                      <td className="py-3.5 px-4 font-mono text-[11px] font-bold text-slate-700 dark:text-slate-300 whitespace-nowrap">
                        {req.requestCode}
                      </td>
                      <td className="py-3.5 px-4">
                        <span
                          className={`inline-flex px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${typeMeta.cls}`}
                        >
                          {typeMeta.label}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 font-semibold text-[#293381] dark:text-white">
                        {req.employeeName}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-medium text-slate-800 dark:text-slate-200">
                          {req.assetType}
                          {req.modelNo ? ` — ${req.modelNo}` : ""}
                        </div>
                        {req.currentAssetLabel && (
                          <div className="text-[10px] text-slate-400">Current: {req.currentAssetLabel}</div>
                        )}
                      </td>
                      <td className="py-3.5 px-4 max-w-[240px] truncate text-slate-600 dark:text-slate-300" title={req.reason}>
                        {req.reason}
                      </td>
                      <td className="py-3.5 px-4 font-semibold text-slate-700 dark:text-slate-300">
                        {req.priority}
                      </td>
                      <td className="py-3.5 px-4">
                        <span
                          className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                            STATUS_BADGE[req.status] || STATUS_BADGE.PENDING
                          }`}
                        >
                          {req.status}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-slate-500 whitespace-nowrap">
                        {formatDateTime(req.createdAt)}
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              setLogsModal({
                                title: `${req.requestCode} — Logs & Comments`,
                                subtitle: `${req.employeeName} • ${req.assetType}`,
                                entityId: req.requestCode,
                              })
                            }
                            title="View Logs & Comments"
                            aria-label="View Logs & Comments"
                            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-[#36B4FF] hover:text-[#293381] dark:hover:text-[#36B4FF] transition"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                          {(req.status === "PENDING" || req.status === "APPROVED") && (
                            <>
                              {req.status === "PENDING" && (
                                <button
                                  onClick={() => handleStatusUpdate(req.id, "APPROVED")}
                                  title="Approve Request"
                                  aria-label="Approve Request"
                                  className="p-1.5 rounded-lg border border-blue-200 dark:border-blue-800/60 text-blue-700 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/30 transition"
                                >
                                  <Check className="w-3.5 h-3.5" />
                                </button>
                              )}
                              <button
                                onClick={() => {
                                  setFulfillReq(req);
                                  setAssignAssetId("");
                                  setReturnCondition("FREE");
                                }}
                                title="Fulfill Request"
                                aria-label="Fulfill Request"
                                className="p-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white transition"
                              >
                                <PackageCheck className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => handleStatusUpdate(req.id, "REJECTED")}
                                title="Reject Request"
                                aria-label="Reject Request"
                                className="p-1.5 rounded-lg border border-rose-200 dark:border-rose-800/60 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition"
                              >
                                <XCircle className="w-3.5 h-3.5" />
                              </button>
                            </>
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

      {/* Create Request Modal */}
      {showCreate && (
        <div
          onClick={() => setShowCreate(false)}
          className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-[2px]"
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleCreate}
            className="w-full max-w-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden"
          >
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h3 className="text-base font-bold text-[#293381] dark:text-white">
                New IT Asset Request
              </h3>
              <button type="button" onClick={() => setShowCreate(false)} className="text-slate-400">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Request Type *
                  </label>
                  <select
                    value={newReq.requestType}
                    onChange={(e) => setNewReq({ ...newReq, requestType: e.target.value, currentAssetId: "" })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                  >
                    <option value="NEW_ASSET">New Asset</option>
                    <option value="CHANGE_ASSET">Change of Asset</option>
                    <option value="COLLECTION">Collection of Asset</option>
                  </select>
                </div>

                <div className="relative">
                  <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Employee *
                  </label>
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      required={!newReq.employeeId}
                      value={empSearch}
                      onFocus={() => setEmpDropdownOpen(true)}
                      onChange={(e) => {
                        setEmpSearch(e.target.value);
                        setEmpDropdownOpen(true);
                        if (newReq.employeeId) {
                          setNewReq({ ...newReq, employeeId: "", currentAssetId: "" });
                        }
                      }}
                      placeholder="Search by Emp ID or Name..."
                      className="w-full pl-8 pr-7 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#36B4FF]"
                    />
                    {(empSearch || newReq.employeeId) && (
                      <button
                        type="button"
                        onClick={() => {
                          setEmpSearch("");
                          setNewReq({ ...newReq, employeeId: "", currentAssetId: "" });
                          setEmpDropdownOpen(true);
                        }}
                        className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                        title="Clear employee"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                  {empDropdownOpen && (
                    <div className="absolute z-30 mt-1 w-full max-h-48 overflow-y-auto rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 shadow-lg divide-y divide-slate-100 dark:divide-slate-700/60">
                      {filteredModalEmployees.length === 0 ? (
                        <div className="px-3 py-2 text-[11px] text-slate-400">
                          No matching employees found.
                        </div>
                      ) : (
                        filteredModalEmployees.map((e) => (
                          <button
                            key={e.id}
                            type="button"
                            onClick={() => {
                              setNewReq({ ...newReq, employeeId: e.id, currentAssetId: "" });
                              setEmpSearch(
                                `${e.fullName}${e.employeeCode ? ` (${e.employeeCode})` : ""}`
                              );
                              setEmpDropdownOpen(false);
                            }}
                            className={`w-full text-left px-3 py-2 text-xs hover:bg-blue-50 dark:hover:bg-slate-700/60 flex items-center justify-between gap-2 ${
                              newReq.employeeId === e.id
                                ? "bg-blue-50/70 dark:bg-slate-700/50 font-semibold text-[#293381] dark:text-[#36B4FF]"
                                : "text-slate-700 dark:text-slate-200"
                            }`}
                          >
                            <span className="truncate">{e.fullName}</span>
                            {e.employeeCode && (
                              <span className="text-[10px] font-mono text-slate-400 flex-shrink-0">
                                {e.employeeCode}
                              </span>
                            )}
                          </button>
                        ))
                      )}
                    </div>
                  )}
                </div>

                {newReq.requestType !== "COLLECTION" && (
                  <div>
                    <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      Asset Type *
                    </label>
                    <select
                      required
                      value={newReq.assetType}
                      onChange={(e) => setNewReq({ ...newReq, assetType: e.target.value, modelNo: "" })}
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                    >
                      <option value="">-- Select asset type --</option>
                      {inventoryAssetTypes.map((item) => (
                        <option key={item.assetType} value={item.assetType}>
                          {item.assetType} ({item.freeCount} Free)
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className={newReq.requestType === "COLLECTION" ? "sm:col-span-2" : ""}>
                  <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Priority
                  </label>
                  <select
                    value={newReq.priority}
                    onChange={(e) => setNewReq({ ...newReq, priority: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                  >
                    <option value="LOW">Low</option>
                    <option value="MEDIUM">Medium</option>
                    <option value="HIGH">High</option>
                    <option value="URGENT">Urgent</option>
                  </select>
                </div>
              </div>

              {newReq.requestType !== "COLLECTION" && newReq.assetType && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 items-end">
                  <div>
                    <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      Model Number *
                    </label>
                    <select
                      required
                      value={newReq.modelNo}
                      onChange={(e) => setNewReq({ ...newReq, modelNo: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                    >
                      <option value="">-- Select model number --</option>
                      {modelsForSelectedType.map((m) => (
                        <option key={`${m.modelNo}-${m.brand}`} value={m.modelNo}>
                          {m.modelNo} — {m.brand} ({m.freeCount} available)
                        </option>
                      ))}
                    </select>
                  </div>

                  <div
                    className={`px-3 py-2 rounded-lg border text-xs font-semibold flex items-center justify-between ${
                      availableStockForSelection > 0
                        ? "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/30 dark:text-emerald-300 dark:border-emerald-800"
                        : "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/30 dark:text-rose-300 dark:border-rose-800"
                    }`}
                  >
                    <span>Available Stock</span>
                    <span className="font-bold">
                      {Math.max(0, availableStockForSelection)} Free
                    </span>
                  </div>
                </div>
              )}

              {requiresFreeStock && newReq.assetType && availableStockForSelection <= 0 && (
                <p className="text-[11px] font-semibold text-rose-600 dark:text-rose-400">
                  No free stock available for this selection. Stock cannot go negative.
                </p>
              )}

              {(newReq.requestType === "CHANGE_ASSET" || newReq.requestType === "COLLECTION") && (
                <div className="space-y-1.5">
                  <label className="block font-semibold text-slate-600 dark:text-slate-300">
                    {newReq.requestType === "COLLECTION"
                      ? "Asset Returning (Owned by Employee) *"
                      : "Current Employee Asset"}
                  </label>
                  <select
                    required={newReq.requestType === "COLLECTION"}
                    value={newReq.currentAssetId}
                    onChange={(e) => {
                      const chosen = employeeAssignedAssets.find((a) => a.id === e.target.value);
                      setNewReq({
                        ...newReq,
                        currentAssetId: e.target.value,
                        ...(newReq.requestType === "COLLECTION" && chosen
                          ? { assetType: chosen.assetType, modelNo: chosen.modelNo }
                          : {}),
                      });
                    }}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                  >
                    <option value="">
                      {!newReq.employeeId
                        ? "-- Select employee first --"
                        : employeeAssignedAssets.length === 0
                        ? "-- No assets currently assigned to this employee --"
                        : "-- Select asset owned by employee --"}
                    </option>
                    {employeeAssignedAssets.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.assetType} | {a.brand} {a.modelNo} ({a.assetTag})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                  Reason / Details *
                </label>
                <div className="flex flex-wrap gap-1.5 mb-2">
                  {["New Onboarding", "New Role Requirement", "New Requirement", "Employee Resigned"].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setNewReq({ ...newReq, reason: preset })}
                      className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border transition ${
                        newReq.reason === preset
                          ? "bg-[#293381] text-white border-[#293381]"
                          : "bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-[#36B4FF]"
                      }`}
                    >
                      {preset}
                    </button>
                  ))}
                </div>
                <input
                  type="text"
                  required
                  value={newReq.reason}
                  onChange={(e) => setNewReq({ ...newReq, reason: e.target.value })}
                  placeholder="Describe the requirement or reason..."
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </div>
            </div>

            <div className="px-6 py-3.5 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting || (requiresFreeStock && availableStockForSelection <= 0)}
                className="px-4 py-2 rounded-xl bg-[#293381] text-white text-xs font-semibold disabled:opacity-60"
              >
                Submit Request
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Fulfill Request Modal */}
      {fulfillReq && (
        <div
          onClick={() => setFulfillReq(null)}
          className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-[2px]"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden"
          >
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h3 className="text-base font-bold text-[#293381] dark:text-white">
                Fulfill {REQUEST_TYPE_LABEL[fulfillReq.requestType]?.label}
              </h3>
              <button onClick={() => setFulfillReq(null)} className="text-slate-400">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4 text-xs">
              <p className="text-slate-600 dark:text-slate-300">
                Employee: <strong>{fulfillReq.employeeName}</strong> • Requested:{" "}
                <strong>{fulfillReq.assetType}</strong>
              </p>

              {(fulfillReq.requestType === "NEW_ASSET" || fulfillReq.requestType === "CHANGE_ASSET") && (
                <div>
                  <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Assign Free Asset from Stock (Optional)
                  </label>
                  <select
                    value={assignAssetId}
                    onChange={(e) => setAssignAssetId(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                  >
                    <option value="">-- Mark fulfilled without assigning --</option>
                    {freeAssets.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.assetType} | {a.brand} {a.modelNo} ({a.assetTag})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {(fulfillReq.requestType === "COLLECTION" || fulfillReq.requestType === "CHANGE_ASSET") &&
                fulfillReq.currentAssetId && (
                  <div className="space-y-3">
                    <div>
                      <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                        Returned Asset Condition ({fulfillReq.currentAssetLabel})
                      </label>
                      <select
                        value={returnCondition}
                        onChange={(e) => setReturnCondition(e.target.value as "FREE" | "DAMAGED")}
                        className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                      >
                        <option value="FREE">Good Condition (Free Stock)</option>
                        <option value="DAMAGED">Damaged</option>
                      </select>
                    </div>

                    {returnCondition === "DAMAGED" && (
                      <div className="p-3 rounded-xl border border-rose-200 dark:border-rose-800/60 bg-rose-50/60 dark:bg-rose-950/20 space-y-2.5">
                        <div className="font-bold text-rose-700 dark:text-rose-300 text-[11px]">
                          Damage Claim Calculation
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
                              value={damageProductAmount}
                              onChange={(e) => setDamageProductAmount(e.target.value)}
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
                              value={damageClaimPercent}
                              onChange={(e) => setDamageClaimPercent(e.target.value)}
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
                                ((Number(damageProductAmount) || 0) *
                                  Math.min(100, Math.max(0, Number(damageClaimPercent) || 0))) /
                                100
                              ).toLocaleString("en-IN", { maximumFractionDigits: 2 })}
                            </div>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                )}

              <div>
                <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Resolution Notes
                </label>
                <input
                  value={resolutionNotes}
                  onChange={(e) => setResolutionNotes(e.target.value)}
                  placeholder="Optional remarks"
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </div>
            </div>

            <div className="px-6 py-3.5 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2">
              <button
                onClick={() => setFulfillReq(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                disabled={submitting}
                onClick={() => {
                  const pAmt = Number(damageProductAmount) || 0;
                  const cPct = Math.min(100, Math.max(0, Number(damageClaimPercent) || 0));
                  const totalClaimAmount = (pAmt * cPct) / 100;
                  handleStatusUpdate(fulfillReq.id, "FULFILLED", {
                    assignAssetId: assignAssetId || undefined,
                    returnCondition,
                    resolutionNotes: resolutionNotes || undefined,
                    ...(returnCondition === "DAMAGED" && pAmt > 0
                      ? {
                          damageClaim: {
                            productAmount: pAmt,
                            claimPercent: cPct,
                            totalClaimAmount,
                          },
                        }
                      : {}),
                  });
                }}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold disabled:opacity-60"
              >
                Complete & Fulfill
              </button>
            </div>
          </div>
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
