"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Boxes,
  Eye,
  Plus,
  Search,
  Trash2,
  X,
  History,
  PackagePlus,
  Loader2,
  AlertTriangle,
  CheckCircle2,
  RefreshCw,
  Pencil,
  RotateCcw,
  Table as TableIcon,
  Send,
} from "lucide-react";
import { HorizontalScrollTable } from "@/components/HorizontalScrollTable";
import BulkAddAssetDrawer from "@/components/BulkAddAssetDrawer";
import { InfoTooltip } from "@/components/InfoTooltip";

interface AssetSummaryRow {
  assetType: string;
  assetCategory?: "HARDWARE" | "SOFTWARE";
  totalStock: number;
  totalAssigned: number;
  totalFree: number;
  totalDamaged: number;
}

type AssetTagType = "MODEL_NO" | "SERIAL_NO" | "IMEI_NO" | "OTHERS";

interface AssetTagRow {
  type: AssetTagType;
  customLabel?: string;
  value: string;
}

interface AssetUnit {
  id: string;
  assetType: string;
  assetTag: string;
  modelNo: string;
  tagsJson?: string;
  brand: string;
  purchasedOn: string;
  vendor: string;
  status: "FREE" | "ASSIGNED" | "DAMAGED" | "DELETED";
  assignedEmployeeId?: string | null;
  assignedEmployeeName?: string | null;
  assignedAt?: number | null;
  createdAt: number;
}

function parseUnitTags(unit: AssetUnit): AssetTagRow[] {
  if (unit.tagsJson) {
    try {
      const parsed = JSON.parse(unit.tagsJson);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    } catch { }
  }
  return unit.modelNo ? [{ type: "MODEL_NO", value: unit.modelNo }] : [];
}

function hasUniqueDeviceTag(tags: AssetTagRow[]): boolean {
  return tags.some((t) => t.type === "SERIAL_NO" || t.type === "IMEI_NO");
}

function getTagLabel(tag: AssetTagRow): string {
  if (tag.type === "MODEL_NO") return "Model No";
  if (tag.type === "SERIAL_NO") return "Serial No";
  if (tag.type === "IMEI_NO") return "IMEI No";
  return tag.customLabel?.trim() || "Others";
}

interface AssetLog {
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

const ACTION_BADGE_MAP: Record<string, string> = {
  PROCURED: "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-800",
  RESTOCKED: "bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/40 dark:text-indigo-300 dark:border-indigo-800",
  ASSIGNED: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800",
  RETURNED: "bg-cyan-50 text-cyan-700 border-cyan-200 dark:bg-cyan-950/40 dark:text-cyan-300 dark:border-cyan-800",
  CHANGED: "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800",
  DAMAGED: "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800",
  REPAIRED: "bg-teal-50 text-teal-700 border-teal-200 dark:bg-teal-950/40 dark:text-teal-300 dark:border-teal-800",
  DELETED: "bg-slate-100 text-slate-700 border-slate-300 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700",
  COMMENT: "bg-violet-50 text-violet-700 border-violet-200 dark:bg-violet-950/40 dark:text-violet-300 dark:border-violet-800",
};

const STATUS_BADGE_MAP: Record<string, { label: string; cls: string }> = {
  ASSIGNED: {
    label: "Assigned",
    cls: "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-800",
  },
  FREE: {
    label: "Free",
    cls: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800",
  },
  DAMAGED: {
    label: "Damaged",
    cls: "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800",
  },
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

export default function ItAssetInventoryPage() {
  const [summary, setSummary] = useState<AssetSummaryRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<"ALL" | "HARDWARE" | "SOFTWARE">("ALL");
  const [toast, setToast] = useState<{ type: "success" | "error"; text: string } | null>(null);

  // 50% Right Drawer for selected Asset Type units
  const [selectedAssetType, setSelectedAssetType] = useState<string | null>(null);
  const [drawerUnits, setDrawerUnits] = useState<AssetUnit[]>([]);
  const [drawerLoading, setDrawerLoading] = useState(false);

  // Logs Drawer/Modal (for either an Asset Type or a specific Asset Unit)
  const [logsContext, setLogsContext] = useState<{
    title: string;
    subtitle: string;
    assetType: string;
    assetId?: string;
    assetTag?: string;
    modelNo?: string;
    logs: AssetLog[];
  } | null>(null);
  const [logsLoading, setLogsLoading] = useState(false);
  const [logComment, setLogComment] = useState("");
  const [postingComment, setPostingComment] = useState(false);
  const logsScrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!logsLoading && logsContext) {
      requestAnimationFrame(() => {
        if (logsScrollRef.current) {
          logsScrollRef.current.scrollTop = logsScrollRef.current.scrollHeight;
        }
      });
    }
  }, [logsContext, logsLoading]);

  // Add / Restock Modal
  const [showAddModal, setShowAddModal] = useState(false);
  const [showBulkDrawer, setShowBulkDrawer] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formState, setFormState] = useState({
    assetCategory: "HARDWARE" as "HARDWARE" | "SOFTWARE",
    assetType: "",
    tags: [{ type: "MODEL_NO" as AssetTagType, customLabel: "", value: "" }] as AssetTagRow[],
    brand: "",
    purchasedOn: new Date().toISOString().slice(0, 10),
    vendor: "",
    quantity: "1",
    status: "FREE",
    isRestock: false,
  });

  // Delete confirmation inside drawer
  const [unitToDelete, setUnitToDelete] = useState<AssetUnit | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Edit unit modal
  const [unitToEdit, setUnitToEdit] = useState<AssetUnit | null>(null);
  const [editForm, setEditForm] = useState({
    tags: [{ type: "MODEL_NO" as AssetTagType, customLabel: "", value: "" }] as AssetTagRow[],
    brand: "",
    purchasedOn: "",
    vendor: "",
    quantity: "1",
  });
  const [savingEdit, setSavingEdit] = useState(false);

  const showToast = (type: "success" | "error", text: string) => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 4000);
  };

  const getActiveOrgId = () =>
    typeof window !== "undefined"
      ? window.localStorage.getItem("payroll_selected_company_id") || ""
      : "";

  const fetchSummary = useCallback(async () => {
    setLoading(true);
    try {
      const orgId = getActiveOrgId();
      const qs = orgId ? `?organizationId=${encodeURIComponent(orgId)}` : "";
      const res = await fetch(`/payroll/api/it/inventory${qs}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load inventory");
      setSummary(data.summary || []);
    } catch (err: any) {
      showToast("error", err?.message || "Failed to load inventory");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchSummary();
  }, [fetchSummary]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (unitToDelete) setUnitToDelete(null);
      else if (unitToEdit) setUnitToEdit(null);
      else if (showAddModal) setShowAddModal(false);
      else if (logsContext) setLogsContext(null);
      else if (selectedAssetType) setSelectedAssetType(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [unitToDelete, unitToEdit, showAddModal, logsContext, selectedAssetType]);

  const openAssetTypeDrawer = async (assetType: string) => {
    setSelectedAssetType(assetType);
    setDrawerLoading(true);
    try {
      const orgId = getActiveOrgId();
      const params = new URLSearchParams({ assetType });
      if (orgId) params.set("organizationId", orgId);
      const res = await fetch(`/payroll/api/it/inventory?${params.toString()}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load units");
      setDrawerUnits(data.units || []);
    } catch (err: any) {
      showToast("error", err?.message || "Failed to load units");
    } finally {
      setDrawerLoading(false);
    }
  };

  const openTypeLogs = async (assetType: string) => {
    setLogsLoading(true);
    setLogComment("");
    setLogsContext({
      title: `${assetType} — Stock & Movement Logs`,
      subtitle: "Procurement, assignments, restocks, damages & removals",
      assetType,
      logs: [],
    });
    try {
      const orgId = getActiveOrgId();
      const params = new URLSearchParams({ assetType });
      if (orgId) params.set("organizationId", orgId);
      const res = await fetch(`/payroll/api/it/inventory?${params.toString()}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load logs");
      setLogsContext({
        title: `${assetType} — Stock & Movement Logs`,
        subtitle: "Procurement, assignments, restocks, damages & removals",
        assetType,
        logs: data.logs || [],
      });
    } catch (err: any) {
      showToast("error", err?.message || "Failed to load logs");
      setLogsContext(null);
    } finally {
      setLogsLoading(false);
    }
  };

  const openUnitHistory = async (unit: AssetUnit) => {
    setLogsLoading(true);
    setLogComment("");
    setLogsContext({
      title: `${unit.assetTag} (${unit.brand} ${unit.modelNo})`,
      subtitle: `${unit.assetType} unit history — Purchased ${unit.purchasedOn} from ${unit.vendor}`,
      assetType: unit.assetType,
      assetId: unit.id,
      assetTag: unit.assetTag,
      modelNo: unit.modelNo,
      logs: [],
    });
    try {
      const orgId = getActiveOrgId();
      const qs = orgId ? `?organizationId=${encodeURIComponent(orgId)}` : "";
      const res = await fetch(`/payroll/api/it/inventory/${unit.id}${qs}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load unit history");
      setLogsContext({
        title: `${unit.assetTag} (${unit.brand} ${unit.modelNo})`,
        subtitle: `${unit.assetType} unit history — Purchased ${unit.purchasedOn} from ${unit.vendor}`,
        assetType: unit.assetType,
        assetId: unit.id,
        assetTag: unit.assetTag,
        modelNo: unit.modelNo,
        logs: data.logs || [],
      });
    } catch (err: any) {
      showToast("error", err?.message || "Failed to load unit history");
      setLogsContext(null);
    } finally {
      setLogsLoading(false);
    }
  };

  const handleAddLogComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!logsContext || !logComment.trim()) return;
    setPostingComment(true);
    try {
      const orgId = getActiveOrgId();
      const res = await fetch("/payroll/api/it/logs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(orgId ? { organizationId: orgId } : {}),
          assetType: logsContext.assetType,
          assetId: logsContext.assetId,
          assetTag: logsContext.assetTag,
          modelNo: logsContext.modelNo,
          comment: logComment.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to add comment");
      setLogsContext((prev) =>
        prev ? { ...prev, logs: [...prev.logs, data.log] } : prev
      );
      setLogComment("");
    } catch (err: any) {
      showToast("error", err?.message || "Failed to add comment");
    } finally {
      setPostingComment(false);
    }
  };

  const handleAddStock = async (e: React.FormEvent) => {
    e.preventDefault();
    const validTags = formState.tags.filter((t) => t.value.trim().length > 0);
    if (validTags.length === 0) {
      showToast("error", "Please add at least one Tag value.");
      return;
    }
    const isUnique = hasUniqueDeviceTag(validTags);
    const effectiveQty = isUnique ? 1 : Math.max(1, Number(formState.quantity) || 1);

    setSubmitting(true);
    try {
      const orgId = getActiveOrgId();
      const res = await fetch("/payroll/api/it/inventory", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(orgId ? { organizationId: orgId } : {}),
          assetCategory: formState.assetCategory,
          assetType: formState.assetType,
          tags: validTags,
          brand: formState.brand,
          purchasedOn: formState.purchasedOn,
          vendor: formState.vendor,
          quantity: effectiveQty,
          status: formState.status,
          isRestock: formState.isRestock,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to add stock");

      showToast("success", `Added ${data.count} ${formState.assetType} unit(s) to stock.`);
      setShowAddModal(false);
      const addedType = formState.assetType;
      setFormState({
        assetCategory: "HARDWARE",
        assetType: "",
        tags: [{ type: "MODEL_NO", customLabel: "", value: "" }],
        brand: "",
        purchasedOn: new Date().toISOString().slice(0, 10),
        vendor: "",
        quantity: "1",
        status: "FREE",
        isRestock: false,
      });
      await fetchSummary();
      if (selectedAssetType && selectedAssetType.toLowerCase() === addedType.toLowerCase()) {
        await openAssetTypeDrawer(selectedAssetType);
      }
    } catch (err: any) {
      showToast("error", err?.message || "Failed to add stock");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteUnit = async () => {
    if (!unitToDelete) return;
    setDeleting(true);
    try {
      const orgId = getActiveOrgId();
      const qs = orgId ? `?organizationId=${encodeURIComponent(orgId)}` : "";
      const res = await fetch(`/payroll/api/it/inventory/${unitToDelete.id}${qs}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to remove asset");

      showToast("success", `${unitToDelete.assetTag} removed from stock and logged.`);
      const currentType = selectedAssetType;
      setUnitToDelete(null);
      await fetchSummary();
      if (currentType) {
        await openAssetTypeDrawer(currentType);
      }
    } catch (err: any) {
      showToast("error", err?.message || "Failed to remove asset");
    } finally {
      setDeleting(false);
    }
  };

  const handleEditUnit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!unitToEdit) return;
    const validTags = editForm.tags.filter((t) => t.value.trim().length > 0);
    if (validTags.length === 0) {
      showToast("error", "Please keep at least one Tag value.");
      return;
    }
    const isUnique = hasUniqueDeviceTag(validTags);
    const targetQuantity = isUnique ? 1 : Math.max(0, parseInt(editForm.quantity, 10) || 0);

    setSavingEdit(true);
    try {
      const orgId = getActiveOrgId();
      const res = await fetch(`/payroll/api/it/inventory/${unitToEdit.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(orgId ? { organizationId: orgId } : {}),
          tags: validTags,
          brand: editForm.brand,
          purchasedOn: editForm.purchasedOn,
          vendor: editForm.vendor,
          targetQuantity,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to update asset unit");
      showToast("success", `${unitToEdit.assetTag} updated.`);
      setUnitToEdit(null);
      await fetchSummary();
      if (selectedAssetType) {
        await openAssetTypeDrawer(selectedAssetType);
      }
    } catch (err: any) {
      showToast("error", err?.message || "Failed to update asset unit");
    } finally {
      setSavingEdit(false);
    }
  };

  const handleStatusToggle = async (unit: AssetUnit, nextStatus: "FREE" | "DAMAGED") => {
    try {
      const orgId = getActiveOrgId();
      const res = await fetch(`/payroll/api/it/inventory/${unit.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(orgId ? { organizationId: orgId } : {}),
          status: nextStatus,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to update status");
      showToast("success", `${unit.assetTag} marked as ${nextStatus}.`);
      await fetchSummary();
      if (selectedAssetType) {
        await openAssetTypeDrawer(selectedAssetType);
      }
    } catch (err: any) {
      showToast("error", err?.message || "Failed to update status");
    }
  };

  const filteredSummary = useMemo(() => {
    const q = search.trim().toLowerCase();
    return summary.filter((row) => {
      if (categoryFilter !== "ALL" && (row.assetCategory || "HARDWARE") !== categoryFilter) {
        return false;
      }
      if (q && !row.assetType.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [summary, search, categoryFilter]);

  const totals = useMemo(() => {
    return summary.reduce(
      (acc, r) => ({
        stock: acc.stock + r.totalStock,
        assigned: acc.assigned + r.totalAssigned,
        free: acc.free + r.totalFree,
        damaged: acc.damaged + r.totalDamaged,
      }),
      { stock: 0, assigned: 0, free: 0, damaged: 0 }
    );
  }, [summary]);

  const drawerStats = useMemo(() => {
    const total = drawerUnits.length;
    const assigned = drawerUnits.filter((u) => u.status === "ASSIGNED").length;
    const available = Math.max(0, total - assigned);
    return { total, assigned, available };
  }, [drawerUnits]);

  const modelStatsMap = useMemo(() => {
    const map = new Map<string, { total: number; assigned: number; available: number }>();
    for (const u of drawerUnits) {
      const key = u.modelNo.toLowerCase();
      const cur = map.get(key) || { total: 0, assigned: 0, available: 0 };
      cur.total += 1;
      if (u.status === "ASSIGNED") cur.assigned += 1;
      cur.available = Math.max(0, cur.total - cur.assigned);
      map.set(key, cur);
    }
    return map;
  }, [drawerUnits]);

  const groupedDrawerRows = useMemo(() => {
    const groups = new Map<
      string,
      {
        key: string;
        representative: AssetUnit;
        units: AssetUnit[];
        total: number;
        assigned: number;
        damaged: number;
        available: number;
        firstFreeUnit?: AssetUnit;
        firstDamagedUnit?: AssetUnit;
      }
    >();

    for (const u of drawerUnits) {
      const unitTags = parseUnitTags(u);
      const isUnique = hasUniqueDeviceTag(unitTags);
      const key = isUnique
        ? u.id
        : `${u.modelNo.toLowerCase()}||${u.brand.toLowerCase()}||${u.purchasedOn}||${u.vendor.toLowerCase()}||${JSON.stringify(unitTags)}`;
      const existing = groups.get(key) || {
        key,
        representative: u,
        units: [],
        total: 0,
        assigned: 0,
        damaged: 0,
        available: 0,
      };
      existing.units.push(u);
      existing.total += 1;
      if (u.status === "ASSIGNED") existing.assigned += 1;
      if (u.status === "DAMAGED") {
        existing.damaged += 1;
        if (!existing.firstDamagedUnit) existing.firstDamagedUnit = u;
      }
      if (u.status === "FREE" && !existing.firstFreeUnit) {
        existing.firstFreeUnit = u;
      }
      existing.available = Math.max(0, existing.total - existing.assigned);
      groups.set(key, existing);
    }

    return Array.from(groups.values());
  }, [drawerUnits]);

  return (
    <div className="space-y-6">
      {/* Toast */}
      {toast && (
        <div
          className={`fixed top-5 right-5 z-[110] flex items-center gap-2.5 px-4 py-3 rounded-xl shadow-lg border text-xs font-semibold ${toast.type === "success"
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
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#293381]/10 dark:bg-[#36B4FF]/15 flex items-center justify-center text-[#293381] dark:text-[#36B4FF]">
              <Boxes className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-bold text-[#293381] dark:text-white tracking-tight">
                IT Asset Inventory
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Track stock levels, procurement, restocks, unit details, and full audit logs. Click any Asset Type to inspect units.
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={fetchSummary}
            title="Refresh Inventory"
            aria-label="Refresh Inventory"
            className="inline-flex items-center justify-center w-9 h-9 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
          <button
            onClick={() => setShowBulkDrawer(true)}
            title="Add Bulk (Spreadsheet)"
            aria-label="Add Bulk"
            className="inline-flex items-center justify-center w-9 h-9 rounded-xl border border-[#293381] dark:border-[#36B4FF] text-[#293381] dark:text-[#36B4FF] hover:bg-[#293381]/5 transition"
          >
            <TableIcon className="w-4 h-4" />
          </button>
          <button
            onClick={() => {
              setFormState((p) => ({ ...p, isRestock: false }));
              setShowAddModal(true);
            }}
            title="Add / Procure Stock"
            aria-label="Add / Procure Stock"
            className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-[#293381] hover:bg-[#1F2664] text-white shadow-sm transition"
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        {[
          { label: "Total Stock", value: totals.stock, cls: "text-[#293381] dark:text-white" },
          { label: "Total Assigned", value: totals.assigned, cls: "text-blue-600 dark:text-blue-400" },
          { label: "Total Free", value: totals.free, cls: "text-emerald-600 dark:text-emerald-400" },
          { label: "Total Damaged", value: totals.damaged, cls: "text-rose-600 dark:text-rose-400" },
        ].map((card) => (
          <div
            key={card.label}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 shadow-sm"
          >
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">{card.label}</div>
            <div className={`text-2xl font-bold mt-1 ${card.cls}`}>{card.value}</div>
          </div>
        ))}
      </div>

      {/* Search & Category Filter */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative w-full max-w-sm">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search asset type (e.g. Mouse, Laptop)..."
            className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#36B4FF]"
          />
        </div>
        <div className="inline-flex gap-1 bg-slate-100 dark:bg-slate-800/80 p-1 rounded-xl self-start sm:self-auto">
          {(["ALL", "HARDWARE", "SOFTWARE"] as const).map((cat) => (
            <button
              key={cat}
              onClick={() => setCategoryFilter(cat)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${categoryFilter === cat
                ? "bg-white dark:bg-slate-900 text-[#293381] dark:text-[#36B4FF] shadow-sm"
                : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                }`}
            >
              {cat === "ALL" ? "All" : cat === "HARDWARE" ? "Hardware" : "Software"}
            </button>
          ))}
        </div>
      </div>

      {/* Main Summary Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm overflow-hidden">
        <HorizontalScrollTable>
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/80 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <th className="py-3.5 px-4">
                  Asset Type
                  <InfoTooltip text="Click any row to open the Stock Units drawer and view/edit models, quantities, or damaged units." />
                </th>
                <th className="py-3.5 px-4 text-center">
                  Total Stock
                  <InfoTooltip text="Total active units in inventory (Assigned + Free + Damaged)." align="center" />
                </th>
                <th className="py-3.5 px-4 text-center">
                  Total Assigned
                  <InfoTooltip text="Units currently allocated to employees (managed in Asset Management)." align="center" />
                </th>
                <th className="py-3.5 px-4 text-center">
                  Total Free
                  <InfoTooltip text="Available units ready to be assigned to employees." align="center" />
                </th>
                <th className="py-3.5 px-4 text-center">
                  Total Damaged
                  <InfoTooltip text="Units marked damaged and unavailable for assignment." align="center" />
                </th>
                <th className="py-3.5 px-4 text-right">
                  Action
                  <InfoTooltip text="View chronological procurement, assignment, restock, and deletion logs." align="right" />
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-400">
                    <Loader2 className="w-5 h-5 animate-spin mx-auto mb-2 text-[#36B4FF]" />
                    Loading IT asset inventory...
                  </td>
                </tr>
              ) : filteredSummary.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-400">
                    No asset stock found. Click <strong>Add / Procure Stock</strong> to add your first asset.
                  </td>
                </tr>
              ) : (
                filteredSummary.map((row) => (
                  <tr
                    key={row.assetType}
                    onClick={() => openAssetTypeDrawer(row.assetType)}
                    className="hover:bg-blue-50/40 dark:hover:bg-slate-800/50 cursor-pointer transition-colors"
                  >
                    <td className="py-3.5 px-4 font-semibold text-[#293381] dark:text-[#36B4FF]">
                      <div className="flex items-center gap-2">
                        <span className="hover:underline">{row.assetType}</span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${row.assetCategory === "SOFTWARE"
                            ? "bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-950/40 dark:text-purple-300 dark:border-purple-800"
                            : "bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700"
                            }`}
                        >
                          {row.assetCategory === "SOFTWARE" ? "Software" : "Hardware"}
                        </span>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-center font-bold text-slate-800 dark:text-slate-100">
                      {row.totalStock}
                    </td>
                    <td className="py-3.5 px-4 text-center font-semibold text-blue-600 dark:text-blue-400">
                      {row.totalAssigned}
                    </td>
                    <td className="py-3.5 px-4 text-center font-semibold text-emerald-600 dark:text-emerald-400">
                      {row.totalFree}
                    </td>
                    <td className="py-3.5 px-4 text-center font-semibold text-rose-600 dark:text-rose-400">
                      {row.totalDamaged}
                    </td>
                    <td
                      className="py-3.5 px-4 text-right"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        onClick={() => openTypeLogs(row.assetType)}
                        title={`View all logs for ${row.assetType}`}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-200 hover:border-[#36B4FF] hover:text-[#293381] dark:hover:text-[#36B4FF] transition text-[11px] font-medium"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        Logs
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </HorizontalScrollTable>
      </div>

      {/* 50% Width Right Drawer for Selected Asset Type */}
      {selectedAssetType && (
        <div
          onClick={() => setSelectedAssetType(null)}
          className="fixed inset-0 z-[90] flex justify-end bg-slate-900/40 backdrop-blur-[2px]"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full md:w-1/2 h-full bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col"
          >
            {/* Drawer Header */}
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-[#293381] dark:text-white">
                  {selectedAssetType} — Stock Units
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Individual inventory items, status, unit history, and stock removal
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => {
                    setFormState((p) => ({
                      ...p,
                      assetType: selectedAssetType,
                      isRestock: true,
                    }));
                    setShowAddModal(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#293381] hover:bg-[#1F2664] text-white text-xs font-semibold transition"
                >
                  <PackagePlus className="w-3.5 h-3.5" />
                  Restock
                </button>
                <button
                  onClick={() => setSelectedAssetType(null)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Drawer Body */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
              {!drawerLoading && drawerUnits.length > 0 && (
                <div className="grid grid-cols-3 gap-3">
                  <div className="px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Total Qty
                    </div>
                    <div className="text-lg font-bold text-[#293381] dark:text-white">
                      {drawerStats.total}
                    </div>
                  </div>
                  <div className="px-3.5 py-2.5 rounded-xl border border-blue-200/70 dark:border-blue-900/50 bg-blue-50/50 dark:bg-blue-950/20">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-blue-500">
                      Assigned
                    </div>
                    <div className="text-lg font-bold text-blue-600 dark:text-blue-400">
                      {drawerStats.assigned}
                    </div>
                  </div>
                  <div className="px-3.5 py-2.5 rounded-xl border border-emerald-200/70 dark:border-emerald-900/50 bg-emerald-50/50 dark:bg-emerald-950/20">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-600">
                      Available
                    </div>
                    <div className="text-lg font-bold text-emerald-600 dark:text-emerald-400">
                      {drawerStats.available}
                    </div>
                  </div>
                </div>
              )}

              {drawerLoading ? (
                <div className="py-16 text-center text-slate-400 text-xs">
                  <Loader2 className="w-5 h-5 animate-spin mx-auto mb-2 text-[#36B4FF]" />
                  Loading {selectedAssetType} units...
                </div>
              ) : drawerUnits.length === 0 ? (
                <div className="py-16 text-center text-slate-400 text-xs">
                  No active units found for {selectedAssetType}.
                </div>
              ) : (
                <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                  <HorizontalScrollTable>
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                          <th className="py-3 px-3">Tags / Model No</th>
                          <th className="py-3 px-3">Brand</th>
                          <th className="py-3 px-3">Purchased On</th>
                          <th className="py-3 px-3">Vendor</th>
                          <th className="py-3 px-3 text-center">Qty (T / A / Avl)</th>
                          <th className="py-3 px-3">Status</th>
                          <th className="py-3 px-3 text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                        {groupedDrawerRows.map((grp) => {
                          const unit = grp.representative;
                          const targetFreeOrFirst = grp.firstFreeUnit || unit;
                          return (
                            <tr key={grp.key} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                              <td className="py-3 px-3">
                                <div className="flex flex-wrap gap-1 max-w-[200px]">
                                  {parseUnitTags(unit).map((tag, idx) => (
                                    <span
                                      key={idx}
                                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700"
                                    >
                                      <span className="text-slate-400 font-semibold">{getTagLabel(tag)}:</span>
                                      <span className="font-semibold">{tag.value}</span>
                                    </span>
                                  ))}
                                </div>
                              </td>
                              <td className="py-3 px-3 text-slate-700 dark:text-slate-300">{unit.brand}</td>
                              <td className="py-3 px-3 text-slate-600 dark:text-slate-400 whitespace-nowrap">
                                {unit.purchasedOn}
                              </td>
                              <td className="py-3 px-3 text-slate-600 dark:text-slate-400">{unit.vendor}</td>
                              <td className="py-3 px-3 text-center whitespace-nowrap">
                                <span className="inline-flex items-center gap-1 text-[11px] font-semibold">
                                  <span className="text-slate-800 dark:text-slate-100">{grp.total}</span>
                                  <span className="text-slate-300">/</span>
                                  <span className="text-blue-600 dark:text-blue-400">{grp.assigned}</span>
                                  <span className="text-slate-300">/</span>
                                  <span className="text-emerald-600 dark:text-emerald-400">{grp.available}</span>
                                </span>
                              </td>
                              <td className="py-3 px-3">
                                <div className="flex flex-wrap gap-1">
                                  {grp.available - grp.damaged > 0 && (
                                    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold border bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800">
                                      {grp.available - grp.damaged} Free
                                    </span>
                                  )}
                                  {grp.assigned > 0 && (
                                    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold border bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-800">
                                      {grp.assigned} Assigned
                                    </span>
                                  )}
                                  {grp.damaged > 0 && (
                                    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold border bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800">
                                      {grp.damaged} Damaged
                                    </span>
                                  )}
                                </div>
                              </td>
                              <td className="py-3 px-3 text-right">
                                <div className="inline-flex items-center justify-end gap-1.5">
                                  {grp.firstFreeUnit && (
                                    <button
                                      onClick={() => handleStatusToggle(grp.firstFreeUnit!, "DAMAGED")}
                                      title="Mark 1 unit as Damaged"
                                      aria-label="Mark as Damaged"
                                      className="p-1.5 rounded-lg border border-rose-200 dark:border-rose-800/60 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition"
                                    >
                                      <AlertTriangle className="w-3.5 h-3.5" />
                                    </button>
                                  )}
                                  {grp.firstDamagedUnit && (
                                    <button
                                      onClick={() => handleStatusToggle(grp.firstDamagedUnit!, "FREE")}
                                      title="Restore 1 Damaged unit to Free"
                                      aria-label="Mark Repaired / Free"
                                      className="p-1.5 rounded-lg border border-emerald-200 dark:border-emerald-800/60 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/30 transition"
                                    >
                                      <RotateCcw className="w-3.5 h-3.5" />
                                    </button>
                                  )}
                                  <button
                                    onClick={() => {
                                      setUnitToEdit(unit);
                                      setEditForm({
                                        tags: parseUnitTags(unit),
                                        brand: unit.brand,
                                        purchasedOn: unit.purchasedOn,
                                        vendor: unit.vendor,
                                        quantity: String(grp.total),
                                      });
                                    }}
                                    title="Edit Model & Quantity"
                                    aria-label="Edit Asset Unit"
                                    className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-[#36B4FF] hover:text-[#293381] dark:hover:text-[#36B4FF] transition"
                                  >
                                    <Pencil className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    onClick={() => openTypeLogs(unit.assetType)}
                                    title="View History Logs"
                                    aria-label="View Unit History"
                                    className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-[#36B4FF] hover:text-[#293381] dark:hover:text-[#36B4FF] transition"
                                  >
                                    <Eye className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    onClick={() => setUnitToDelete(targetFreeOrFirst)}
                                    title="Remove 1 unit from stock"
                                    aria-label="Remove from stock"
                                    className="p-1.5 rounded-lg border border-rose-200 dark:border-rose-800/60 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition"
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
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Logs Modal */}
      {logsContext && (
        <div
          onClick={() => setLogsContext(null)}
          className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-[2px]"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl max-h-[85vh] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl flex flex-col overflow-hidden"
          >
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <History className="w-5 h-5 text-[#293381] dark:text-[#36B4FF]" />
                <div>
                  <h3 className="text-sm sm:text-base font-bold text-[#293381] dark:text-white">
                    {logsContext.title}
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {logsContext.subtitle}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setLogsContext(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div ref={logsScrollRef} className="flex-1 overflow-y-auto p-6 space-y-3">
              {logsLoading ? (
                <div className="py-12 text-center text-xs text-slate-400">
                  <Loader2 className="w-5 h-5 animate-spin mx-auto mb-2 text-[#36B4FF]" />
                  Loading logs...
                </div>
              ) : logsContext.logs.length === 0 ? (
                <div className="py-12 text-center text-xs text-slate-400">
                  No logs recorded yet.
                </div>
              ) : (
                logsContext.logs.map((log) => (
                  <div
                    key={log.id}
                    className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-2">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${ACTION_BADGE_MAP[log.action] || ACTION_BADGE_MAP.PROCURED
                            }`}
                        >
                          {log.action}
                        </span>
                        {log.assetTag && (
                          <span className="text-[11px] font-mono font-semibold text-slate-600 dark:text-slate-300">
                            {log.assetTag}
                          </span>
                        )}
                      </div>
                      <span className="text-[11px] text-slate-400">{formatDateTime(log.createdAt)}</span>
                    </div>
                    <p className="text-xs text-slate-700 dark:text-slate-200">{log.details}</p>
                    <div className="text-[10px] text-slate-400">
                      Performed by <span className="font-semibold text-slate-600 dark:text-slate-300">{log.performedBy}</span>
                      {log.employeeName ? ` • Employee: ${log.employeeName}` : ""}
                    </div>
                  </div>
                ))
              )}
            </div>

            <form
              onSubmit={handleAddLogComment}
              className="px-6 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/30 flex items-center gap-2"
            >
              <input
                type="text"
                value={logComment}
                onChange={(e) => setLogComment(e.target.value)}
                placeholder="Write a comment or note..."
                className="flex-1 px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#36B4FF]"
              />
              <button
                type="submit"
                disabled={postingComment || !logComment.trim()}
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

      {/* Add / Restock Stock Modal */}
      {showAddModal && (
        <div
          onClick={() => setShowAddModal(false)}
          className="fixed inset-0 z-[105] flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-[2px]"
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleAddStock}
            className="w-full max-w-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden"
          >
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h3 className="text-base font-bold text-[#293381] dark:text-white">
                {formState.isRestock ? `Restock ${formState.assetType}` : "Procure / Add Asset Stock"}
              </h3>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                  Category *
                  <InfoTooltip text="Choose Hardware for physical devices (Mouse, Laptop) or Software for licenses/subscriptions." />
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {(["HARDWARE", "SOFTWARE"] as const).map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setFormState({ ...formState, assetCategory: cat })}
                      className={`py-2 px-3 rounded-lg border text-xs font-semibold transition ${formState.assetCategory === cat
                        ? "bg-[#293381] text-white border-[#293381]"
                        : "bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-[#36B4FF]"
                        }`}
                    >
                      {cat === "HARDWARE" ? "Hardware" : "Software"}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Asset Type *
                  </label>
                  <input
                    required
                    value={formState.assetType}
                    onChange={(e) => setFormState({ ...formState, assetType: e.target.value })}
                    placeholder="e.g. Mouse, Laptop, Phone"
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Brand *
                  </label>
                  <input
                    required
                    value={formState.brand}
                    onChange={(e) => setFormState({ ...formState, brand: e.target.value })}
                    placeholder="e.g. Logitech, Apple, Dell"
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Vendor *
                  </label>
                  <input
                    required
                    value={formState.vendor}
                    onChange={(e) => setFormState({ ...formState, vendor: e.target.value })}
                    placeholder="e.g. Amazon Business, Croma"
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Purchased On *
                  </label>
                  <input
                    type="date"
                    required
                    value={formState.purchasedOn}
                    onChange={(e) => setFormState({ ...formState, purchasedOn: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-white"
                  />
                </div>
              </div>

              {/* Tags Section */}
              <div className="space-y-2 pt-1">
                <div className="flex items-center justify-between">
                  <label className="font-semibold text-slate-600 dark:text-slate-300">
                    Tags *
                    <InfoTooltip text="Serial No / IMEI No locks Qty to 1 (unique device). Model No / Others allows multiple quantity." />
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      setFormState((prev) => ({
                        ...prev,
                        tags: [...prev.tags, { type: "SERIAL_NO", customLabel: "", value: "" }],
                        quantity: "1",
                      }))
                    }
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#293381] dark:text-[#36B4FF] hover:underline"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add Tag
                  </button>
                </div>

                <div className="space-y-2 max-h-40 overflow-y-auto pr-1">
                  {formState.tags.map((tag, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <select
                        value={tag.type}
                        onChange={(e) => {
                          const nextType = e.target.value as AssetTagType;
                          setFormState((prev) => {
                            const updated = prev.tags.map((t, i) =>
                              i === idx ? { ...t, type: nextType } : t
                            );
                            const lockQty = hasUniqueDeviceTag(updated);
                            return {
                              ...prev,
                              tags: updated,
                              quantity: lockQty ? "1" : prev.quantity,
                            };
                          });
                        }}
                        className="w-32 px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-white"
                      >
                        <option value="MODEL_NO">Model No</option>
                        <option value="SERIAL_NO">Serial No</option>
                        <option value="IMEI_NO">IMEI No</option>
                        <option value="OTHERS">Others</option>
                      </select>

                      {tag.type === "OTHERS" && (
                        <input
                          required
                          value={tag.customLabel || ""}
                          onChange={(e) =>
                            setFormState((prev) => ({
                              ...prev,
                              tags: prev.tags.map((t, i) =>
                                i === idx ? { ...t, customLabel: e.target.value } : t
                              ),
                            }))
                          }
                          placeholder="Tag name"
                          className="w-28 px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-white"
                        />
                      )}

                      <input
                        required
                        value={tag.value}
                        onChange={(e) =>
                          setFormState((prev) => ({
                            ...prev,
                            tags: prev.tags.map((t, i) =>
                              i === idx ? { ...t, value: e.target.value } : t
                            ),
                          }))
                        }
                        placeholder="Enter tag value..."
                        className="flex-1 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-white"
                      />

                      {formState.tags.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            setFormState((prev) => ({
                              ...prev,
                              tags: prev.tags.filter((_, i) => i !== idx),
                            }))
                          }
                          className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                          title="Remove tag"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Quantity *
                </label>
                <input
                  type="number"
                  min={1}
                  max={hasUniqueDeviceTag(formState.tags) ? 1 : 500}
                  disabled={hasUniqueDeviceTag(formState.tags)}
                  required
                  value={hasUniqueDeviceTag(formState.tags) ? "1" : formState.quantity}
                  onChange={(e) => setFormState({ ...formState, quantity: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-white disabled:opacity-60 disabled:cursor-not-allowed"
                />
                {hasUniqueDeviceTag(formState.tags) ? (
                  <p className="text-[10px] text-amber-600 dark:text-amber-400 mt-1">
                    Quantity is locked to 1 because Serial No / IMEI No uniquely identifies a single device.
                  </p>
                ) : (
                  <p className="text-[10px] text-slate-400 mt-1">
                    Multiple quantity is allowed for Model No / Others tags.
                  </p>
                )}
              </div>
            </div>

            <div className="px-6 py-3.5 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2.5 bg-slate-50/70 dark:bg-slate-800/30">
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#293381] hover:bg-[#1F2664] text-white text-xs font-semibold disabled:opacity-60"
              >
                {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Save to Inventory
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Edit Unit Modal */}
      {unitToEdit && (
        <div
          onClick={() => setUnitToEdit(null)}
          className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-[2px]"
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleEditUnit}
            className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden"
          >
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h3 className="text-base font-bold text-[#293381] dark:text-white">
                Edit {unitToEdit.assetTag}
              </h3>
              <button type="button" onClick={() => setUnitToEdit(null)} className="text-slate-400">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-3.5 text-xs">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="font-semibold text-slate-600 dark:text-slate-300">
                    Tags *
                    <InfoTooltip text="Serial No / IMEI No locks Qty to 1 (unique device). Model No / Others allows multiple quantity." />
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      setEditForm((prev) => ({
                        ...prev,
                        tags: [...prev.tags, { type: "SERIAL_NO", customLabel: "", value: "" }],
                        quantity: "1",
                      }))
                    }
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#293381] dark:text-[#36B4FF] hover:underline"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add Tag
                  </button>
                </div>
                <div className="space-y-2 max-h-36 overflow-y-auto pr-1">
                  {editForm.tags.map((tag, idx) => (
                    <div key={idx} className="flex items-center gap-1.5">
                      <select
                        value={tag.type}
                        onChange={(e) => {
                          const nextType = e.target.value as AssetTagType;
                          setEditForm((prev) => {
                            const updated = prev.tags.map((t, i) =>
                              i === idx ? { ...t, type: nextType } : t
                            );
                            const lockQty = hasUniqueDeviceTag(updated);
                            return {
                              ...prev,
                              tags: updated,
                              quantity: lockQty ? "1" : prev.quantity,
                            };
                          });
                        }}
                        className="w-28 px-2 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                      >
                        <option value="MODEL_NO">Model No</option>
                        <option value="SERIAL_NO">Serial No</option>
                        <option value="IMEI_NO">IMEI No</option>
                        <option value="OTHERS">Others</option>
                      </select>
                      {tag.type === "OTHERS" && (
                        <input
                          required
                          value={tag.customLabel || ""}
                          onChange={(e) =>
                            setEditForm((prev) => ({
                              ...prev,
                              tags: prev.tags.map((t, i) =>
                                i === idx ? { ...t, customLabel: e.target.value } : t
                              ),
                            }))
                          }
                          placeholder="Label"
                          className="w-24 px-2 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                        />
                      )}
                      <input
                        required
                        value={tag.value}
                        onChange={(e) =>
                          setEditForm((prev) => ({
                            ...prev,
                            tags: prev.tags.map((t, i) =>
                              i === idx ? { ...t, value: e.target.value } : t
                            ),
                          }))
                        }
                        className="flex-1 px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                      />
                      {editForm.tags.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            setEditForm((prev) => ({
                              ...prev,
                              tags: prev.tags.filter((_, i) => i !== idx),
                            }))
                          }
                          className="p-1 text-rose-500"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
              <div>
                <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Brand *
                </label>
                <input
                  required
                  value={editForm.brand}
                  onChange={(e) => setEditForm({ ...editForm, brand: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Purchased On *
                </label>
                <input
                  type="date"
                  required
                  value={editForm.purchasedOn}
                  onChange={(e) => setEditForm({ ...editForm, purchasedOn: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Vendor *
                </label>
                <input
                  required
                  value={editForm.vendor}
                  onChange={(e) => setEditForm({ ...editForm, vendor: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </div>
              {(() => {
                const isUnique = hasUniqueDeviceTag(editForm.tags);
                const mStats = modelStatsMap.get(unitToEdit.modelNo.toLowerCase()) || {
                  total: 1,
                  assigned: 0,
                  available: 1,
                };
                const parsedQty = parseInt(editForm.quantity, 10);
                const liveTotal = isUnique ? 1 : Number.isNaN(parsedQty) ? 0 : Math.max(0, parsedQty);
                const liveAvailable = Math.max(0, liveTotal - mStats.assigned);
                return (
                  <div className="pt-1 space-y-2">
                    <div className="flex items-center justify-between text-[11px] bg-slate-50 dark:bg-slate-800/60 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700">
                      <span className="text-slate-500">
                        Total: <strong className="text-slate-800 dark:text-white">{liveTotal}</strong>
                      </span>
                      <span className="text-blue-600 dark:text-blue-400 font-semibold" title="Managed from Asset Management">
                        Assigned: {mStats.assigned}
                      </span>
                      <span className="text-emerald-600 dark:text-emerald-400 font-semibold" title="Calculated as Total - Assigned">
                        Available: {liveAvailable}
                      </span>
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                        Total Inventory Quantity {isUnique ? "(Locked to 1)" : `(min ${mStats.assigned})`} *
                      </label>
                      <input
                        type="number"
                        min={mStats.assigned}
                        max={isUnique ? 1 : 500}
                        disabled={isUnique}
                        required
                        value={isUnique ? "1" : editForm.quantity}
                        onChange={(e) => setEditForm({ ...editForm, quantity: e.target.value })}
                        className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 disabled:opacity-60 disabled:cursor-not-allowed"
                      />
                      <p className="text-[10px] text-slate-400 mt-1">
                        {isUnique
                          ? "Quantity is locked to 1 because Serial No / IMEI No uniquely identifies a single device."
                          : "Assigned is managed from Asset Management. Available is automatically calculated as Total − Assigned."}
                      </p>
                    </div>
                  </div>
                );
              })()}
            </div>
            <div className="px-6 py-3.5 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setUnitToEdit(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingEdit}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#293381] text-white text-xs font-semibold disabled:opacity-60"
              >
                {savingEdit && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Save Changes
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Edit Unit Modal */}
      {unitToEdit && (
        <div
          onClick={() => setUnitToEdit(null)}
          className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-[2px]"
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleEditUnit}
            className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden"
          >
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h3 className="text-base font-bold text-[#293381] dark:text-white">
                Edit {unitToEdit.assetTag}
              </h3>
              <button type="button" onClick={() => setUnitToEdit(null)} className="text-slate-400">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-3.5 text-xs">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="font-semibold text-slate-600 dark:text-slate-300">
                    Tags *
                    <InfoTooltip text="Serial No / IMEI No locks Qty to 1 (unique device). Model No / Others allows multiple quantity." />
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      setEditForm((prev) => ({
                        ...prev,
                        tags: [...prev.tags, { type: "SERIAL_NO", customLabel: "", value: "" }],
                        quantity: "1",
                      }))
                    }
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#293381] dark:text-[#36B4FF] hover:underline"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add Tag
                  </button>
                </div>
                <div className="space-y-2 max-h-36 overflow-y-auto pr-1">
                  {editForm.tags.map((tag, idx) => (
                    <div key={idx} className="flex items-center gap-1.5">
                      <select
                        value={tag.type}
                        onChange={(e) => {
                          const nextType = e.target.value as AssetTagType;
                          setEditForm((prev) => {
                            const updated = prev.tags.map((t, i) =>
                              i === idx ? { ...t, type: nextType } : t
                            );
                            const lockQty = hasUniqueDeviceTag(updated);
                            return {
                              ...prev,
                              tags: updated,
                              quantity: lockQty ? "1" : prev.quantity,
                            };
                          });
                        }}
                        className="w-28 px-2 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                      >
                        <option value="MODEL_NO">Model No</option>
                        <option value="SERIAL_NO">Serial No</option>
                        <option value="IMEI_NO">IMEI No</option>
                        <option value="OTHERS">Others</option>
                      </select>
                      {tag.type === "OTHERS" && (
                        <input
                          required
                          value={tag.customLabel || ""}
                          onChange={(e) =>
                            setEditForm((prev) => ({
                              ...prev,
                              tags: prev.tags.map((t, i) =>
                                i === idx ? { ...t, customLabel: e.target.value } : t
                              ),
                            }))
                          }
                          placeholder="Label"
                          className="w-24 px-2 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                        />
                      )}
                      <input
                        required
                        value={tag.value}
                        onChange={(e) =>
                          setEditForm((prev) => ({
                            ...prev,
                            tags: prev.tags.map((t, i) =>
                              i === idx ? { ...t, value: e.target.value } : t
                            ),
                          }))
                        }
                        className="flex-1 px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                      />
                      {editForm.tags.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            setEditForm((prev) => ({
                              ...prev,
                              tags: prev.tags.filter((_, i) => i !== idx),
                            }))
                          }
                          className="p-1 text-rose-500"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
              <div>
                <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Brand *
                </label>
                <input
                  required
                  value={editForm.brand}
                  onChange={(e) => setEditForm({ ...editForm, brand: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Purchased On *
                </label>
                <input
                  type="date"
                  required
                  value={editForm.purchasedOn}
                  onChange={(e) => setEditForm({ ...editForm, purchasedOn: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Vendor *
                </label>
                <input
                  required
                  value={editForm.vendor}
                  onChange={(e) => setEditForm({ ...editForm, vendor: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </div>
              {(() => {
                const isUnique = hasUniqueDeviceTag(editForm.tags);
                const mStats = modelStatsMap.get(unitToEdit.modelNo.toLowerCase()) || {
                  total: 1,
                  assigned: 0,
                  available: 1,
                };
                const parsedQty = parseInt(editForm.quantity, 10);
                const liveTotal = isUnique ? 1 : Number.isNaN(parsedQty) ? 0 : Math.max(0, parsedQty);
                const liveAvailable = Math.max(0, liveTotal - mStats.assigned);
                return (
                  <div className="pt-1 space-y-2">
                    <div className="flex items-center justify-between text-[11px] bg-slate-50 dark:bg-slate-800/60 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700">
                      <span className="text-slate-500">
                        Total: <strong className="text-slate-800 dark:text-white">{liveTotal}</strong>
                      </span>
                      <span className="text-blue-600 dark:text-blue-400 font-semibold" title="Managed from Asset Management">
                        Assigned: {mStats.assigned}
                      </span>
                      <span className="text-emerald-600 dark:text-emerald-400 font-semibold" title="Calculated as Total - Assigned">
                        Available: {liveAvailable}
                      </span>
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                        Total Inventory Quantity {isUnique ? "(Locked to 1)" : `(min ${mStats.assigned})`} *
                      </label>
                      <input
                        type="number"
                        min={mStats.assigned}
                        max={isUnique ? 1 : 500}
                        disabled={isUnique}
                        required
                        value={isUnique ? "1" : editForm.quantity}
                        onChange={(e) => setEditForm({ ...editForm, quantity: e.target.value })}
                        className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 disabled:opacity-60 disabled:cursor-not-allowed"
                      />
                      <p className="text-[10px] text-slate-400 mt-1">
                        {isUnique
                          ? "Quantity is locked to 1 because Serial No / IMEI No uniquely identifies a single device."
                          : "Assigned is managed from Asset Management. Available is automatically calculated as Total − Assigned."}
                      </p>
                    </div>
                  </div>
                );
              })()}
            </div>
            <div className="px-6 py-3.5 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setUnitToEdit(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingEdit}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#293381] text-white text-xs font-semibold disabled:opacity-60"
              >
                {savingEdit && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Save Changes
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Bulk Add Assets Hands-on Spreadsheet Drawer */}
      <BulkAddAssetDrawer
        isOpen={showBulkDrawer}
        onClose={() => setShowBulkDrawer(false)}
        onSuccess={() => {
          showToast("success", "Bulk asset stock saved.");
          fetchSummary();
        }}
      />

      {/* Confirm Delete Modal */}
      {unitToDelete && (
        <div
          onClick={() => setUnitToDelete(null)}
          className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-[2px]"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-full bg-rose-50 dark:bg-rose-950/40 text-rose-600 flex items-center justify-center flex-shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Remove {unitToDelete.assetTag} from stock?
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  This will remove <strong>{unitToDelete.brand} {unitToDelete.modelNo}</strong> from active stock and create a permanent log entry recording who deleted it and when.
                </p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2">
              <button
                onClick={() => setUnitToDelete(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300"
              >
                Cancel
              </button>
              <button
                onClick={handleDeleteUnit}
                disabled={deleting}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold disabled:opacity-60"
              >
                {deleting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Remove from Stock
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
