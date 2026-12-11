"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { HorizontalScrollTable } from "@/components/HorizontalScrollTable";
import {
  Building2,
  Check,
  ChevronDown,
  ExternalLink,
  Eye,
  FileText,
  Image as ImageIcon,
  Info,
  Loader2,
  MapPin,
  Pencil,
  Plus,
  Search,
  Shield,
  Sliders,
  Trash2,
  Upload,
  Users,
  X,
  Briefcase,
} from "lucide-react";
import AddEmployeeModal from "@/components/AddEmployeeModal";

interface OrganizationItem {
  id: string;
  name: string;
  displayName?: string;
  slug: string;
  logoUrl?: string;
  createdAt: number;
  userCount: number;
  departmentCount: number;
  locationCount: number;
}

interface OrgLogoItem {
  id: string;
  name: string;
  dataUrl: string;
  createdAt: number;
}

interface DrawerData {
  organization: {
    id: string;
    name: string;
    displayName?: string;
    slug: string;
    logoUrl?: string;
    createdAt: number;
  };
  departments: { id: string; name: string; code: string }[];
  allDepartments?: { id: string; name: string; code: string }[];
  locations: {
    id: string;
    name: string;
    shortName?: string;
    address?: string;
    city: string;
    country: string;
    isMain?: number;
  }[];
  allLocations?: {
    id: string;
    name: string;
    shortName?: string;
    address?: string;
    city: string;
    country: string;
    isMain?: number;
  }[];
  canEditLocation?: boolean;
  users: {
    id: string;
    employeeCode: string;
    name: string;
    email: string;
    jobTitle: string;
    status: string;
    joinedDate: string;
    departmentId?: string;
    locationId?: string;
    departmentName: string;
    locationName: string;
  }[];
  roles: {
    key: string;
    name: string;
    description: string;
    defaultScope: string;
    userCount: number;
  }[];
  forms: {
    id: string;
    name: string;
    category: string;
    fields: string[];
    status: string;
    entryCount?: number;
    scoringEnabled?: boolean;
  }[];
}

type DrawerTab = "org_details" | "users" | "roles" | "forms";

function InfoTooltip({ text }: { text: string }) {
  return (
    <span className="relative inline-flex items-center group align-middle">
      <Info className="w-3.5 h-3.5 text-slate-400 hover:text-[#293381] dark:hover:text-[#36B4FF] cursor-help transition" />
      <span
        style={{ backgroundColor: "#0f172a", color: "#ffffff" }}
        className="pointer-events-none invisible opacity-0 group-hover:visible group-hover:opacity-100 transition-opacity duration-150 absolute left-0 top-full mt-1.5 z-50 w-60 px-2.5 py-1.5 rounded-lg text-[11px] font-normal leading-snug shadow-lg border border-slate-700/60 text-left normal-case tracking-normal"
      >
        {text}
      </span>
    </span>
  );
}

export default function AdminSettingsPage() {
  const [organizations, setOrganizations] = useState<OrganizationItem[]>([]);
  const [counts, setCounts] = useState({ departments: 0, locations: 0 });
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  // Add Company Modal State
  const [showAddModal, setShowAddModal] = useState(false);
  const [companyName, setCompanyName] = useState("");
  const [companySlug, setCompanySlug] = useState("");
  const [companyLogoUrl, setCompanyLogoUrl] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Centralized Logo Library State
  const [orgLogos, setOrgLogos] = useState<OrgLogoItem[]>([]);
  const [showLogoLibraryModal, setShowLogoLibraryModal] = useState(false);
  const [uploadingLogos, setUploadingLogos] = useState(false);
  const [logoUploadError, setLogoUploadError] = useState<string | null>(null);

  // Side Drawer State (50% width)
  const [drawerOrgId, setDrawerOrgId] = useState<string | null>(null);
  const [drawerTab, setDrawerTab] = useState<DrawerTab>("org_details");
  const [drawerLoading, setDrawerLoading] = useState(false);
  const [drawerData, setDrawerData] = useState<DrawerData | null>(null);
  const [drawerUserSearch, setDrawerUserSearch] = useState("");
  const [isEditingOrg, setIsEditingOrg] = useState(false);
  const [editOrgName, setEditOrgName] = useState("");
  const [editOrgDisplayName, setEditOrgDisplayName] = useState("");
  const [editOrgSlug, setEditOrgSlug] = useState("");
  const [editOrgLogoUrl, setEditOrgLogoUrl] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);
  const [showAddUserModal, setShowAddUserModal] = useState(false);

  // Add Department & Location inline state
  const [showAddDept, setShowAddDept] = useState(false);
  const [orgDetailsOpen, setOrgDetailsOpen] = useState(true);
  const [departmentsOpen, setDepartmentsOpen] = useState(false);
  const [locationsOpen, setLocationsOpen] = useState(false);
  const [deptAddMode, setDeptAddMode] = useState<"select" | "custom">("select");
  const [deptDropdownOpen, setDeptDropdownOpen] = useState(false);
  const [selectedDeptIds, setSelectedDeptIds] = useState<string[]>([]);
  const [deptSearch, setDeptSearch] = useState("");
  const [customDeptRows, setCustomDeptRows] = useState<Array<{ name: string; code: string }>>([
    { name: "", code: "" },
  ]);
  const [savingDept, setSavingDept] = useState(false);
  const [removingDeptId, setRemovingDeptId] = useState<string | null>(null);
  const [deptError, setDeptError] = useState<string | null>(null);
  const [settingMainLocId, setSettingMainLocId] = useState<string | null>(null);
  const [pendingMainLoc, setPendingMainLoc] = useState<{
    id: string;
    name: string;
    address: string;
  } | null>(null);

  const [showAddLoc, setShowAddLoc] = useState(false);
  const [locAddMode, setLocAddMode] = useState<"select" | "custom">("select");
  const [locDropdownOpen, setLocDropdownOpen] = useState(false);
  const [selectedLocIds, setSelectedLocIds] = useState<string[]>([]);
  const [locSearch, setLocSearch] = useState("");
  const [customLocRows, setCustomLocRows] = useState<
    Array<{ shortName: string; branchName: string; address: string }>
  >([{ shortName: "", branchName: "", address: "" }]);
  const [savingLoc, setSavingLoc] = useState(false);
  const [removingLocId, setRemovingLocId] = useState<string | null>(null);
  const [editingLocId, setEditingLocId] = useState<string | null>(null);
  const [editLocShortName, setEditLocShortName] = useState("");
  const [editLocBranchName, setEditLocBranchName] = useState("");
  const [editLocAddress, setEditLocAddress] = useState("");
  const [savingLocEdit, setSavingLocEdit] = useState(false);
  const [locError, setLocError] = useState<string | null>(null);

  // Create Role Form State
  const [showCreateRole, setShowCreateRole] = useState(false);
  const [roleName, setRoleName] = useState("");
  const [roleKey, setRoleKey] = useState("");
  const [roleScope, setRoleScope] = useState("SELF");
  const [roleDescription, setRoleDescription] = useState("");
  const [creatingRole, setCreatingRole] = useState(false);
  const [roleError, setRoleError] = useState<string | null>(null);

  // Connect Form State
  const [allFormsList, setAllFormsList] = useState<{ id: string; title: string; category: string }[]>([]);
  const [selectedConnectFormId, setSelectedConnectFormId] = useState<string>("");
  const [connectingForm, setConnectingForm] = useState(false);

  const loadLogos = useCallback(async () => {
    try {
      const res = await fetch("/payroll/api/organizations/logos", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setOrgLogos(Array.isArray(data.logos) ? data.logos : []);
      }
    } catch {
      // handled silently
    }
  }, []);

  const loadSettings = useCallback(async () => {
    try {
      const res = await fetch("/payroll/api/organizations", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setOrganizations(Array.isArray(data.organizations) ? data.organizations : []);
        if (data.counts) {
          setCounts(data.counts);
        }
      }
    } catch {
      // handled silently
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSettings();
    void loadLogos();
  }, [loadSettings, loadLogos]);

  const handleUploadLogoFiles = async (
    files: FileList | null,
    onSelectFirst?: (url: string) => void
  ) => {
    if (!files || files.length === 0) return;
    setLogoUploadError(null);
    setUploadingLogos(true);
    try {
      const readAsDataUrl = (file: File) =>
        new Promise<{ name: string; dataUrl: string }>((resolve, reject) => {
          if (file.size > 1_000_000) {
            reject(new Error(`"${file.name}" exceeds 1MB limit.`));
            return;
          }
          const reader = new FileReader();
          reader.onload = () =>
            resolve({
              name: file.name.replace(/\.[^.]+$/, ""),
              dataUrl: String(reader.result || ""),
            });
          reader.onerror = () => reject(new Error(`Failed to read "${file.name}"`));
          reader.readAsDataURL(file);
        });

      const items = await Promise.all(Array.from(files).map(readAsDataUrl));
      const res = await fetch("/payroll/api/organizations/logos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "Failed to upload logo(s)");
      }
      await loadLogos();
      const firstUrl = json.logo?.dataUrl || json.logos?.[0]?.dataUrl;
      if (firstUrl && onSelectFirst) {
        onSelectFirst(firstUrl);
      }
    } catch (err: any) {
      setLogoUploadError(err.message);
    } finally {
      setUploadingLogos(false);
    }
  };

  const openDrawer = async (orgId: string, startEditing = false) => {
    setDrawerOrgId(orgId);
    setDrawerTab("org_details");
    setDrawerUserSearch("");
    setIsEditingOrg(startEditing);
    setOrgDetailsOpen(true);
    setDepartmentsOpen(false);
    setLocationsOpen(false);
    setShowAddDept(false);
    setShowAddLoc(false);
    setPendingMainLoc(null);
    setEditingLocId(null);
    setEditError(null);
    setDrawerLoading(true);
    setDrawerData(null);
    try {
      const [res, allFormsRes] = await Promise.all([
        fetch(`/payroll/api/organizations/${orgId}`, { cache: "no-store" }),
        fetch("/payroll/api/forms", { cache: "no-store" }),
      ]);
      if (res.ok) {
        const json: DrawerData = await res.json();
        setDrawerData(json);
        setEditOrgName(json.organization.name);
        setEditOrgDisplayName(json.organization.displayName || "");
        setEditOrgSlug(json.organization.slug);
        setEditOrgLogoUrl(json.organization.logoUrl || "");
      }
      if (allFormsRes.ok) {
        const fJson = await allFormsRes.json();
        setAllFormsList(Array.isArray(fJson.forms) ? fJson.forms : []);
      }
    } catch {
      // handled silently
    } finally {
      setDrawerLoading(false);
    }
  };

  const refreshDrawer = async (orgId: string) => {
    try {
      const res = await fetch(`/payroll/api/organizations/${orgId}`, { cache: "no-store" });
      if (res.ok) {
        const json: DrawerData = await res.json();
        setDrawerData(json);
      }
    } catch {
      // handled silently
    }
  };

  const handleCreateRole = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreatingRole(true);
    setRoleError(null);
    try {
      const res = await fetch("/payroll/api/roles", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: roleName.trim(),
          key: roleKey.trim() || undefined,
          defaultScope: roleScope,
          description: roleDescription.trim(),
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "Failed to create role");
      }
      setRoleName("");
      setRoleKey("");
      setRoleScope("SELF");
      setRoleDescription("");
      setShowCreateRole(false);
      if (drawerOrgId) {
        await refreshDrawer(drawerOrgId);
      }
    } catch (err: any) {
      setRoleError(err.message);
    } finally {
      setCreatingRole(false);
    }
  };

  const handleConnectForm = async (formId: string) => {
    if (!drawerOrgId || !formId) return;
    setSelectedConnectFormId(formId);
    setConnectingForm(true);
    try {
      const res = await fetch(`/payroll/api/forms/${formId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ connectOrgId: drawerOrgId }),
      });
      if (res.ok) {
        setSelectedConnectFormId("");
        await refreshDrawer(drawerOrgId);
      }
    } finally {
      setConnectingForm(false);
    }
  };

  const handleSaveEditOrg = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!drawerOrgId) return;
    setSavingEdit(true);
    setEditError(null);
    try {
      const res = await fetch(`/payroll/api/organizations/${drawerOrgId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: editOrgName.trim(),
          displayName: editOrgDisplayName.trim(),
          slug: editOrgSlug.trim(),
          logoUrl: editOrgLogoUrl,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "Failed to update organization");
      }
      if (drawerData && json.organization) {
        setDrawerData({
          ...drawerData,
          organization: json.organization,
        });
      }
      setIsEditingOrg(false);
      await loadSettings();
      window.dispatchEvent(new CustomEvent("payroll:organizations-updated"));
    } catch (err: any) {
      setEditError(err.message);
    } finally {
      setSavingEdit(false);
    }
  };

  const filteredOrganizations = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return organizations;
    return organizations.filter(
      (o) =>
        o.name.toLowerCase().includes(q) ||
        o.slug.toLowerCase().includes(q) ||
        o.id.toLowerCase().includes(q)
    );
  }, [organizations, searchQuery]);

  const filteredDrawerUsers = useMemo(() => {
    if (!drawerData?.users) return [];
    const q = drawerUserSearch.trim().toLowerCase();
    if (!q) return drawerData.users;
    return drawerData.users.filter(
      (u) =>
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.employeeCode.toLowerCase().includes(q) ||
        u.jobTitle.toLowerCase().includes(q)
    );
  }, [drawerData, drawerUserSearch]);

  const allSelected =
    filteredOrganizations.length > 0 &&
    filteredOrganizations.every((o) => selectedIds.includes(o.id));

  const toggleAll = () => {
    if (allSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filteredOrganizations.map((o) => o.id));
    }
  };

  const toggleOne = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleAddCompany = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = companyName.trim();
    if (!trimmed) return;

    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/payroll/api/organizations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: trimmed,
          slug: companySlug.trim() || undefined,
          logoUrl: companyLogoUrl,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to add organization");
      }
      setCompanyName("");
      setCompanySlug("");
      setCompanyLogoUrl("");
      setShowAddModal(false);
      await loadSettings();
      window.dispatchEvent(new CustomEvent("payroll:organizations-updated"));
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const formatCreatedOn = (ts: number) => {
    if (!ts) return "--";
    try {
      return new Date(ts).toLocaleString("en-US", {
        month: "short",
        day: "2-digit",
        year: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
      });
    } catch {
      return "--";
    }
  };

  const renderLogoPicker = (selectedUrl: string, onSelect: (url: string) => void) => (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 uppercase">
          Company Logo (Visible on Letterhead &amp; Documents)
        </label>
        <div className="flex items-center gap-2">
          {selectedUrl && (
            <button
              type="button"
              onClick={() => onSelect("")}
              className="text-[11px] font-semibold text-rose-600 hover:underline"
            >
              Clear
            </button>
          )}
          <label className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#EBF7FF] hover:bg-[#D6EEFF] text-[#293381] dark:bg-[#36B4FF]/15 dark:text-[#36B4FF] border border-[#36B4FF]/30 text-[11px] font-semibold cursor-pointer transition">
            <Upload className="w-3 h-3" />
            {uploadingLogos ? "Uploading..." : "Upload Logo"}
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                void handleUploadLogoFiles(e.target.files, (url) => onSelect(url));
                e.target.value = "";
              }}
            />
          </label>
        </div>
      </div>

      {logoUploadError && (
        <div className="text-[11px] text-rose-600 dark:text-rose-400">
          {logoUploadError}
        </div>
      )}

      {orgLogos.length === 0 ? (
        <div className="p-3 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 text-center text-[11px] text-slate-400">
          No logos uploaded yet. Upload a logo above or via the centralized Logo Library.
        </div>
      ) : (
        <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 max-h-36 overflow-y-auto p-1">
          {orgLogos.map((logo) => {
            const isSelected = selectedUrl === logo.dataUrl;
            return (
              <button
                key={logo.id}
                type="button"
                onClick={() => onSelect(logo.dataUrl)}
                title={logo.name}
                className={`p-2 rounded-lg border flex flex-col items-center justify-center gap-1 transition ${
                  isSelected
                    ? "border-[#293381] bg-[#EBF7FF]/60 dark:border-[#36B4FF] dark:bg-[#36B4FF]/15 ring-2 ring-[#36B4FF]/30"
                    : "border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-slate-300"
                }`}
              >
                <img
                  src={logo.dataUrl}
                  alt={logo.name}
                  className="h-8 w-auto max-w-full object-contain"
                />
                <span className="text-[10px] text-slate-500 truncate w-full text-center">
                  {logo.name}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );

  return (
    <div className="space-y-5">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#293381] dark:text-white tracking-tight flex items-center gap-2">
            <Sliders className="w-6 h-6 text-[#36B4FF]" />
            Organization Settings
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Manage registered companies, legal entities, departments, and locations.
          </p>
        </div>

        <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400 flex-wrap">
          <button
            type="button"
            onClick={() => {
              setLogoUploadError(null);
              setShowLogoLibraryModal(true);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#EBF7FF] hover:bg-[#D6EEFF] text-[#293381] dark:bg-[#36B4FF]/15 dark:text-[#36B4FF] border border-[#36B4FF]/30 font-semibold transition"
            title="Upload and manage all company logos in one place"
          >
            <ImageIcon className="w-3.5 h-3.5" />
            Logo Library ({orgLogos.length})
          </button>
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 font-medium">
            <Briefcase className="w-3.5 h-3.5 text-[#36B4FF]" />
            {counts.departments} Departments
          </span>
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 font-medium">
            <MapPin className="w-3.5 h-3.5 text-[#36B4FF]" />
            {counts.locations} Locations
          </span>
        </div>
      </div>

      {/* Unified Search & Action Bar */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-2.5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 flex-1">
          <Search className="w-4 h-4 text-slate-400 shrink-0" />
          <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold bg-[#EBF7FF] text-[#293381] dark:bg-[#36B4FF]/15 dark:text-[#36B4FF] border border-[#36B4FF]/30 shrink-0">
            All Organizations
          </span>
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search organizations by name or slug..."
            className="w-full bg-transparent text-sm text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none"
          />
        </div>

        <div className="flex items-center gap-3 self-end sm:self-auto">
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400 whitespace-nowrap">
            <strong className="text-slate-800 dark:text-slate-200">{filteredOrganizations.length}</strong>{" "}
            {filteredOrganizations.length === 1 ? "organization" : "organizations"}
          </span>
          <button
            type="button"
            onClick={() => {
              setError(null);
              setShowAddModal(true);
            }}
            title="Add Organization"
            aria-label="Add Organization"
            className="w-8 h-8 rounded-full bg-[#1E293B] hover:bg-[#293381] dark:bg-[#36B4FF] dark:hover:bg-[#269EE8] text-white dark:text-[#0F172A] flex items-center justify-center transition shadow-sm"
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Organizations Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-sm overflow-hidden">
        <HorizontalScrollTable className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#1E293B] dark:bg-slate-950 text-[11px] font-bold uppercase tracking-wider">
                <th className="py-3 px-4 w-10 text-slate-100">
                  <input
                    type="checkbox"
                    checked={allSelected}
                    onChange={toggleAll}
                    aria-label="Select all organizations"
                    className="rounded border-slate-500 text-[#36B4FF] focus:ring-[#36B4FF] cursor-pointer"
                  />
                </th>
                <th className="py-3 px-4 text-slate-100">Organization Name</th>
                <th className="py-3 px-4 text-slate-100">Slug / Code</th>
                <th className="py-3 px-4 text-slate-100">Departments</th>
                <th className="py-3 px-4 text-slate-100">Locations</th>
                <th className="py-3 px-4 text-slate-100">Users</th>
                <th className="py-3 px-4 text-slate-100">Created On</th>
                <th className="py-3 px-4 text-slate-100">Status</th>
                <th className="py-3 px-4 text-right text-slate-100">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {loading ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-slate-400">
                    <div className="inline-flex items-center gap-2">
                      <Loader2 className="w-4 h-4 animate-spin text-[#36B4FF]" />
                      Loading organizations...
                    </div>
                  </td>
                </tr>
              ) : filteredOrganizations.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-slate-400">
                    No organizations match your search.
                  </td>
                </tr>
              ) : (
                filteredOrganizations.map((org) => (
                  <tr
                    key={org.id}
                    className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <td className="py-3.5 px-4">
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(org.id)}
                        onChange={() => toggleOne(org.id)}
                        aria-label={`Select ${org.name}`}
                        className="rounded border-slate-300 dark:border-slate-600 text-[#293381] focus:ring-[#36B4FF] cursor-pointer"
                      />
                    </td>
                    <td className="py-3.5 px-4">
                      <button
                        type="button"
                        onClick={() => void openDrawer(org.id)}
                        className="flex items-center gap-2.5 text-left group"
                      >
                        <div className="w-7 h-7 rounded-full bg-[#EBF7FF] dark:bg-[#36B4FF]/15 text-[#293381] dark:text-[#36B4FF] flex items-center justify-center shrink-0 border border-[#36B4FF]/30">
                          <Building2 className="w-3.5 h-3.5" />
                        </div>
                        <span className="font-semibold text-[#2563EB] dark:text-[#36B4FF] group-hover:underline">
                          {org.name}
                        </span>
                      </button>
                    </td>
                    <td className="py-3.5 px-4 font-mono text-slate-600 dark:text-slate-300">
                      {org.slug}
                    </td>
                    <td className="py-3.5 px-4 text-slate-600 dark:text-slate-300">
                      {org.departmentCount} {org.departmentCount === 1 ? "Dept" : "Depts"}
                    </td>
                    <td className="py-3.5 px-4 text-slate-600 dark:text-slate-300">
                      {org.locationCount} {org.locationCount === 1 ? "Location" : "Locations"}
                    </td>
                    <td className="py-3.5 px-4 text-slate-600 dark:text-slate-300">
                      <span className="inline-flex items-center gap-1.5">
                        <Users className="w-3.5 h-3.5 text-slate-400" />
                        {org.userCount} {org.userCount === 1 ? "User" : "Users"}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      {formatCreatedOn(org.createdAt)}
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="inline-flex px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 text-[10px] font-bold">
                        ACTIVE
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => void openDrawer(org.id, false)}
                          title={`View ${org.name}`}
                          aria-label={`View ${org.name}`}
                          className="inline-flex items-center justify-center p-1.5 rounded-lg text-slate-500 hover:text-[#293381] hover:bg-[#EBF7FF] dark:text-slate-400 dark:hover:text-[#36B4FF] dark:hover:bg-slate-800 transition"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void openDrawer(org.id, true)}
                          title={`Edit ${org.name}`}
                          aria-label={`Edit ${org.name}`}
                          className="inline-flex items-center justify-center p-1.5 rounded-lg text-slate-500 hover:text-[#293381] hover:bg-[#EBF7FF] dark:text-slate-400 dark:hover:text-[#36B4FF] dark:hover:bg-slate-800 transition"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </HorizontalScrollTable>
      </div>

      {/* 50% Width Side Drawer */}
      {drawerOrgId && (
        <div className="fixed inset-0 z-50 flex justify-end">
          {/* Backdrop */}
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-xs transition-opacity"
            onClick={() => setDrawerOrgId(null)}
          />

          {/* Drawer Panel (50% width on md+) */}
          <div className="relative z-10 w-full md:w-1/2 h-full bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col animate-in slide-in-from-right duration-200">
            {/* Drawer Header */}
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50/70 dark:bg-slate-900">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-[#293381] text-white flex items-center justify-center shrink-0">
                  <Building2 className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h2 className="text-base font-bold text-[#293381] dark:text-white truncate">
                    {drawerData?.organization.name || "Organization Details"}
                  </h2>
                  <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate">
                    {drawerData?.organization.slug || drawerOrgId}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                {drawerData && drawerTab === "org_details" && !isEditingOrg && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditOrgName(drawerData.organization.name);
                      setEditOrgDisplayName(drawerData.organization.displayName || "");
                      setEditOrgSlug(drawerData.organization.slug);
                      setEditError(null);
                      setIsEditingOrg(true);
                    }}
                    title="Edit Organization"
                    aria-label="Edit Organization"
                    className="p-1.5 rounded-lg text-slate-500 hover:text-[#293381] hover:bg-[#EBF7FF] dark:text-slate-400 dark:hover:text-[#36B4FF] dark:hover:bg-slate-800 transition"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setDrawerOrgId(null)}
                  aria-label="Close side drawer"
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 dark:hover:text-white dark:hover:bg-slate-800 transition"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Drawer Tabs */}
            <div className="px-6 border-b border-slate-200 dark:border-slate-800 flex items-center gap-6 bg-white dark:bg-slate-900 overflow-x-auto">
              {[
                { id: "org_details", label: "Org Details", icon: Building2 },
                { id: "users", label: "Users", icon: Users },
                { id: "roles", label: "Roles", icon: Shield },
                { id: "forms", label: "Forms", icon: FileText },
              ].map((t) => {
                const Icon = t.icon;
                const active = drawerTab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setDrawerTab(t.id as DrawerTab)}
                    className={`py-3 text-xs font-semibold border-b-2 transition flex items-center gap-1.5 whitespace-nowrap ${active
                      ? "border-[#293381] text-[#293381] dark:border-[#36B4FF] dark:text-[#36B4FF]"
                      : "border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-300"
                      }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    {t.label}
                  </button>
                );
              })}
            </div>

            {/* Drawer Body */}
            <div className="flex-1 overflow-y-auto p-6 space-y-5">
              {drawerLoading ? (
                <div className="py-16 flex flex-col items-center justify-center text-xs text-slate-400 gap-2">
                  <Loader2 className="w-5 h-5 animate-spin text-[#36B4FF]" />
                  Loading organization workspace...
                </div>
              ) : !drawerData ? (
                <div className="py-12 text-center text-xs text-slate-400">
                  Unable to load organization details.
                </div>
              ) : (
                <>
                  {/* Tab 1: Org Details (3 Collapsible Sections) */}
                  {drawerTab === "org_details" && (() => {
                    const deptEmpCounts = new Map<string, number>();
                    const locEmpCounts = new Map<string, number>();
                    for (const u of drawerData.users) {
                      if (u.departmentId) {
                        deptEmpCounts.set(u.departmentId, (deptEmpCounts.get(u.departmentId) || 0) + 1);
                      }
                      if (u.locationId) {
                        locEmpCounts.set(u.locationId, (locEmpCounts.get(u.locationId) || 0) + 1);
                      }
                    }
                    const totalDeptEmps = Array.from(deptEmpCounts.values()).reduce((a, b) => a + b, 0);
                    const totalLocEmps = Array.from(locEmpCounts.values()).reduce((a, b) => a + b, 0);

                    return (
                      <div className="space-y-4">
                        {/* Section 1: Org Details */}
                        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/40">
                          <div className={`flex items-center justify-between gap-2 px-4 py-3 bg-slate-50/70 dark:bg-slate-800/40 ${orgDetailsOpen ? "rounded-t-xl border-b border-slate-200 dark:border-slate-800" : "rounded-xl"}`}>
                            <button
                              type="button"
                              onClick={() => setOrgDetailsOpen((prev) => !prev)}
                              className="flex items-center gap-2 text-left"
                              title="Toggle Org Details section"
                            >
                              <ChevronDown
                                className={`w-4 h-4 text-slate-400 transition-transform ${orgDetailsOpen ? "" : "-rotate-90"}`}
                              />
                              <span className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200">
                                Org Details
                              </span>
                              <InfoTooltip text="Core organization identity, Display Name shown in the top-bar Org Toggle, slug, and metadata." />
                            </button>
                          </div>

                          {orgDetailsOpen && (
                            <div className="p-4">
                              {isEditingOrg ? (
                                <form
                                  onSubmit={handleSaveEditOrg}
                                  className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-[#36B4FF]/40 space-y-4"
                                >
                                  <div className="flex items-center justify-between">
                                    <span className="text-xs font-bold text-[#293381] dark:text-[#36B4FF] uppercase tracking-wider">
                                      Edit Organization Details
                                    </span>
                                  </div>

                                  {editError && (
                                    <div className="text-xs text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 rounded-lg px-3 py-2">
                                      {editError}
                                    </div>
                                  )}

                                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                                    <div>
                                      <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 uppercase mb-1">
                                        Organization Name *
                                      </label>
                                      <input
                                        type="text"
                                        required
                                        value={editOrgName}
                                        onChange={(e) => setEditOrgName(e.target.value)}
                                        className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#36B4FF]"
                                      />
                                    </div>
                                    <div>
                                      <label className="flex items-center gap-1 text-[11px] font-semibold text-slate-600 dark:text-slate-300 uppercase mb-1">
                                        Display Name (Org Toggle)
                                        <InfoTooltip text="Short name displayed in the top navbar organization switcher." />
                                      </label>
                                      <input
                                        type="text"
                                        value={editOrgDisplayName}
                                        onChange={(e) => setEditOrgDisplayName(e.target.value)}
                                        placeholder="e.g. MCHPL"
                                        className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#36B4FF]"
                                      />
                                    </div>
                                    <div>
                                      <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 uppercase mb-1">
                                        Slug / Identifier *
                                      </label>
                                      <input
                                        type="text"
                                        required
                                        value={editOrgSlug}
                                        onChange={(e) => setEditOrgSlug(e.target.value)}
                                        className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-sm font-mono text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#36B4FF]"
                                      />
                                    </div>
                                  </div>

                                  {renderLogoPicker(editOrgLogoUrl, setEditOrgLogoUrl)}

                                  <div className="flex items-center justify-end gap-2">
                                    <button
                                      type="button"
                                      onClick={() => setIsEditingOrg(false)}
                                      className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                                    >
                                      Cancel
                                    </button>
                                    <button
                                      type="submit"
                                      disabled={savingEdit}
                                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#293381] hover:bg-[#1F2664] text-white text-xs font-semibold transition disabled:opacity-50"
                                    >
                                      {savingEdit ? (
                                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                      ) : (
                                        <Check className="w-3.5 h-3.5" />
                                      )}
                                      Save Changes
                                    </button>
                                  </div>
                                </form>
                              ) : (
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                  <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800">
                                    <span className="text-[11px] font-semibold text-slate-500 uppercase">Organization Name</span>
                                    <div className="text-sm font-bold text-slate-900 dark:text-white mt-1">
                                      {drawerData.organization.name}
                                    </div>
                                  </div>
                                  <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800">
                                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 uppercase">
                                      Display Name (Org Toggle)
                                      <InfoTooltip text="Shown in the top navbar Org Toggle instead of the full legal name." />
                                    </span>
                                    <div className="text-sm font-bold text-[#293381] dark:text-[#36B4FF] mt-1">
                                      {drawerData.organization.displayName?.trim() || (
                                        <span className="text-xs font-normal text-slate-400">
                                          Not set (uses Organization Name)
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                  <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800">
                                    <span className="text-[11px] font-semibold text-slate-500 uppercase">Slug / Identifier</span>
                                    <div className="text-sm font-mono font-semibold text-slate-900 dark:text-white mt-1">
                                      {drawerData.organization.slug}
                                    </div>
                                  </div>
                                  <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800">
                                    <span className="text-[11px] font-semibold text-slate-500 uppercase">Entity ID</span>
                                    <div className="text-xs font-mono text-slate-700 dark:text-slate-300 mt-1">
                                      {drawerData.organization.id}
                                    </div>
                                  </div>
                                  <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800">
                                    <span className="text-[11px] font-semibold text-slate-500 uppercase">Created On</span>
                                    <div className="text-xs font-medium text-slate-700 dark:text-slate-300 mt-1">
                                      {formatCreatedOn(drawerData.organization.createdAt)}
                                    </div>
                                  </div>
                                  <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800">
                                    <span className="text-[11px] font-semibold text-slate-500 uppercase">Company Logo</span>
                                    <div className="mt-1.5 flex items-center gap-2">
                                      {drawerData.organization.logoUrl ? (
                                        <img
                                          src={drawerData.organization.logoUrl}
                                          alt={drawerData.organization.name}
                                          className="h-8 w-auto max-w-[140px] object-contain"
                                        />
                                      ) : (
                                        <span className="text-xs text-slate-400">
                                          Default MantraCare Logo
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                </div>
                              )}
                            </div>
                          )}
                        </div>

                        {/* Section 2: Departments (Always Collapsed by Default) */}
                        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/40">
                          <div className={`flex items-center justify-between gap-2 px-4 py-3 bg-slate-50/70 dark:bg-slate-800/40 ${departmentsOpen ? "rounded-t-xl border-b border-slate-200/70 dark:border-slate-800" : "rounded-xl"}`}>
                            <button
                              type="button"
                              onClick={() => setDepartmentsOpen((prev) => !prev)}
                              className="flex items-center gap-2 text-left min-w-0"
                              title="Click to expand or collapse Departments"
                            >
                              <ChevronDown
                                className={`w-4 h-4 text-slate-400 shrink-0 transition-transform ${departmentsOpen ? "" : "-rotate-90"}`}
                              />
                              <div className="min-w-0">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200">
                                    Departments
                                  </h3>
                                  <span
                                    className="px-2 py-0.5 rounded-full bg-slate-200/70 dark:bg-slate-700/70 text-[11px] font-semibold text-slate-700 dark:text-slate-200"
                                    title="Total departments linked / Total employees assigned across departments"
                                  >
                                    {drawerData.departments.length} Dept{drawerData.departments.length === 1 ? "" : "s"} / {totalDeptEmps} Emp
                                  </span>
                                  <InfoTooltip text="Departments are shared across all organizations. Expand to select from the list, create multiple, or see employees in each department." />
                                </div>
                              </div>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setDepartmentsOpen(true);
                                setShowAddDept((prev) => !prev);
                                setDeptError(null);
                                setDeptDropdownOpen(false);
                                setSelectedDeptIds([]);
                                setDeptSearch("");
                                setCustomDeptRows([{ name: "", code: "" }]);
                              }}
                              title="Add or select shared departments for this organization"
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#EBF7FF] hover:bg-[#D6EEFF] text-[#293381] dark:bg-[#36B4FF]/15 dark:text-[#36B4FF] border border-[#36B4FF]/30 text-[11px] font-semibold transition shrink-0"
                            >
                              <Plus className="w-3 h-3" />
                              Add Department
                            </button>
                          </div>

                          {departmentsOpen && (
                            <div className="p-4 space-y-3">

                              {showAddDept && (() => {
                                const allDepts = drawerData.allDepartments || drawerData.departments;
                                const assignedIds = new Set(drawerData.departments.map((d) => d.id));
                                const availableDepts = allDepts.filter(
                                  (d) =>
                                    !assignedIds.has(d.id) &&
                                    (!deptSearch.trim() ||
                                      d.name.toLowerCase().includes(deptSearch.trim().toLowerCase()) ||
                                      d.code.toLowerCase().includes(deptSearch.trim().toLowerCase()))
                                );

                                return (
                                  <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-[#36B4FF]/40 space-y-3">
                                    {/* 2 Options Tabs */}
                                    <div className="grid grid-cols-2 gap-2">
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setDeptAddMode("select");
                                          setDeptError(null);
                                        }}
                                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold border text-center transition ${deptAddMode === "select"
                                          ? "bg-[#293381] text-white border-[#293381] dark:bg-[#36B4FF] dark:text-slate-950"
                                          : "bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700"
                                          }`}
                                      >
                                        Select from List
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setDeptAddMode("custom");
                                          setDeptError(null);
                                        }}
                                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold border text-center transition ${deptAddMode === "custom"
                                          ? "bg-[#293381] text-white border-[#293381] dark:bg-[#36B4FF] dark:text-slate-950"
                                          : "bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700"
                                          }`}
                                      >
                                        Add Your Own (Multiple)
                                      </button>
                                    </div>

                                    {deptError && (
                                      <div className="text-xs text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 rounded-lg px-3 py-1.5">
                                        {deptError}
                                      </div>
                                    )}

                                    {deptAddMode === "select" ? (
                                      <div className="space-y-2.5">
                                        <div className="relative">
                                          <button
                                            type="button"
                                            onClick={() => setDeptDropdownOpen((prev) => !prev)}
                                            className="w-full flex items-center justify-between px-3 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-xs text-left hover:border-[#36B4FF] transition"
                                          >
                                            <span className={selectedDeptIds.length > 0 ? "font-medium text-slate-800 dark:text-slate-100 truncate" : "text-slate-400"}>
                                              {selectedDeptIds.length === 0
                                                ? "Select departments from list..."
                                                : `${selectedDeptIds.length} department${selectedDeptIds.length > 1 ? "s" : ""} selected`}
                                            </span>
                                            <ChevronDown
                                              className={`w-4 h-4 text-slate-400 shrink-0 transition-transform ${deptDropdownOpen ? "rotate-180" : ""}`}
                                            />
                                          </button>

                                          {deptDropdownOpen && (
                                            <div className="absolute z-20 left-0 right-0 mt-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg shadow-lg overflow-hidden">
                                              <div className="p-2 border-b border-slate-200 dark:border-slate-800">
                                                <input
                                                  type="text"
                                                  value={deptSearch}
                                                  onChange={(e) => setDeptSearch(e.target.value)}
                                                  placeholder="Search shared departments..."
                                                  className="w-full px-2.5 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-md text-xs"
                                                />
                                              </div>
                                              <div className="max-h-48 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                                                {availableDepts.length === 0 ? (
                                                  <div className="p-3 text-center text-[11px] text-slate-400">
                                                    All shared departments are already added, or switch to &ldquo;Add Your Own&rdquo;.
                                                  </div>
                                                ) : (
                                                  availableDepts.map((d) => {
                                                    const checked = selectedDeptIds.includes(d.id);
                                                    return (
                                                      <label
                                                        key={d.id}
                                                        className="flex items-center justify-between px-3 py-2 text-xs cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800"
                                                      >
                                                        <span className="flex items-center gap-2 font-medium text-slate-800 dark:text-slate-200">
                                                          <input
                                                            type="checkbox"
                                                            checked={checked}
                                                            onChange={(e) => {
                                                              setSelectedDeptIds((prev) =>
                                                                e.target.checked
                                                                  ? [...prev, d.id]
                                                                  : prev.filter((id) => id !== d.id)
                                                              );
                                                            }}
                                                            className="accent-[#293381]"
                                                          />
                                                          {d.name}
                                                        </span>
                                                        <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-500">
                                                          {d.code}
                                                        </span>
                                                      </label>
                                                    );
                                                  })
                                                )}
                                              </div>
                                              <div className="flex items-center justify-between px-3 py-1.5 bg-slate-50 dark:bg-slate-800/70 border-t border-slate-200 dark:border-slate-800 text-[11px]">
                                                <button
                                                  type="button"
                                                  onClick={() => setSelectedDeptIds([])}
                                                  className="text-slate-500 hover:text-slate-700 dark:hover:text-slate-300"
                                                >
                                                  Clear
                                                </button>
                                                <button
                                                  type="button"
                                                  onClick={() => setDeptDropdownOpen(false)}
                                                  className="font-semibold text-[#293381] dark:text-[#36B4FF]"
                                                >
                                                  Done
                                                </button>
                                              </div>
                                            </div>
                                          )}
                                        </div>

                                        {selectedDeptIds.length > 0 && (
                                          <div className="flex flex-wrap gap-1.5">
                                            {allDepts
                                              .filter((d) => selectedDeptIds.includes(d.id))
                                              .map((d) => (
                                                <span
                                                  key={d.id}
                                                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[11px] font-medium text-slate-700 dark:text-slate-200"
                                                >
                                                  {d.name}
                                                  <button
                                                    type="button"
                                                    onClick={() =>
                                                      setSelectedDeptIds((prev) => prev.filter((id) => id !== d.id))
                                                    }
                                                    className="text-slate-400 hover:text-rose-500"
                                                  >
                                                    <X className="w-3 h-3" />
                                                  </button>
                                                </span>
                                              ))}
                                          </div>
                                        )}
                                        <div className="flex justify-end gap-2">
                                          <button
                                            type="button"
                                            onClick={() => setShowAddDept(false)}
                                            className="px-3 py-1 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold"
                                          >
                                            Cancel
                                          </button>
                                          <button
                                            type="button"
                                            disabled={savingDept || selectedDeptIds.length === 0}
                                            onClick={async () => {
                                              if (!drawerOrgId || selectedDeptIds.length === 0) return;
                                              setDeptError(null);
                                              setSavingDept(true);
                                              try {
                                                const res = await fetch(
                                                  `/payroll/api/organizations/${drawerOrgId}`,
                                                  {
                                                    method: "POST",
                                                    headers: { "Content-Type": "application/json" },
                                                    body: JSON.stringify({
                                                      type: "link_departments",
                                                      departmentIds: selectedDeptIds,
                                                    }),
                                                  }
                                                );
                                                const json = await res.json().catch(() => ({}));
                                                if (!res.ok) {
                                                  setDeptError(json.error || "Failed to link departments.");
                                                  return;
                                                }
                                                setDrawerData((prev) =>
                                                  prev
                                                    ? {
                                                      ...prev,
                                                      departments: json.departments,
                                                      allDepartments: json.allDepartments,
                                                    }
                                                    : prev
                                                );
                                                setSelectedDeptIds([]);
                                                setShowAddDept(false);
                                              } finally {
                                                setSavingDept(false);
                                              }
                                            }}
                                            className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-[#293381] text-white text-xs font-semibold disabled:opacity-50"
                                          >
                                            {savingDept && <Loader2 className="w-3 h-3 animate-spin" />}
                                            Add Selected ({selectedDeptIds.length})
                                          </button>
                                        </div>
                                      </div>
                                    ) : (
                                      <form
                                        onSubmit={async (e) => {
                                          e.preventDefault();
                                          if (!drawerOrgId) return;
                                          const validItems = customDeptRows
                                            .map((r) => ({ name: r.name.trim(), code: r.code.trim() }))
                                            .filter((r) => r.name.length > 0);
                                          if (validItems.length === 0) {
                                            setDeptError("Enter at least one department name.");
                                            return;
                                          }
                                          setDeptError(null);
                                          setSavingDept(true);
                                          try {
                                            const res = await fetch(
                                              `/payroll/api/organizations/${drawerOrgId}`,
                                              {
                                                method: "POST",
                                                headers: { "Content-Type": "application/json" },
                                                body: JSON.stringify({
                                                  type: "department",
                                                  items: validItems,
                                                }),
                                              }
                                            );
                                            const json = await res.json().catch(() => ({}));
                                            if (!res.ok) {
                                              setDeptError(json.error || "Failed to add departments.");
                                              return;
                                            }
                                            setDrawerData((prev) =>
                                              prev
                                                ? {
                                                  ...prev,
                                                  departments: json.departments,
                                                  allDepartments: json.allDepartments,
                                                }
                                                : prev
                                            );
                                            setCustomDeptRows([{ name: "", code: "" }]);
                                            setShowAddDept(false);
                                          } finally {
                                            setSavingDept(false);
                                          }
                                        }}
                                        className="space-y-2.5"
                                      >
                                        <div className="space-y-2">
                                          {customDeptRows.map((row, idx) => (
                                            <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                                              <input
                                                type="text"
                                                required={idx === 0}
                                                value={row.name}
                                                onPaste={(e) => {
                                                  const text = e.clipboardData.getData("text/plain");
                                                  if (text.includes("\n")) {
                                                    e.preventDefault();
                                                    const lines = text
                                                      .split(/\r?\n/)
                                                      .map((l) => l.trim())
                                                      .filter(Boolean);
                                                    if (lines.length > 0) {
                                                      setCustomDeptRows((prev) => {
                                                        const next = [...prev];
                                                        lines.forEach((line, lIdx) => {
                                                          const [n, c] = line.split(/\t|,/);
                                                          const item = {
                                                            name: (n || "").trim(),
                                                            code: (c || "").trim().toUpperCase(),
                                                          };
                                                          if (idx + lIdx < next.length) {
                                                            next[idx + lIdx] = item;
                                                          } else {
                                                            next.push(item);
                                                          }
                                                        });
                                                        return next;
                                                      });
                                                    }
                                                  }
                                                }}
                                                onChange={(e) => {
                                                  const val = e.target.value;
                                                  setCustomDeptRows((prev) =>
                                                    prev.map((r, i) =>
                                                      i === idx ? { ...r, name: val } : r
                                                    )
                                                  );
                                                }}
                                                placeholder={`Department ${idx + 1} Name *`}
                                                className="col-span-7 px-3 py-1.5 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-xs"
                                              />
                                              <input
                                                type="text"
                                                value={row.code}
                                                onChange={(e) => {
                                                  const val = e.target.value.toUpperCase();
                                                  setCustomDeptRows((prev) =>
                                                    prev.map((r, i) =>
                                                      i === idx ? { ...r, code: val } : r
                                                    )
                                                  );
                                                }}
                                                placeholder="Code (e.g. MKT)"
                                                className="col-span-4 px-3 py-1.5 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-mono uppercase"
                                              />
                                              <button
                                                type="button"
                                                disabled={customDeptRows.length === 1}
                                                onClick={() =>
                                                  setCustomDeptRows((prev) =>
                                                    prev.filter((_, i) => i !== idx)
                                                  )
                                                }
                                                className="col-span-1 p-1 text-slate-400 hover:text-rose-600 disabled:opacity-30 justify-self-center"
                                                title="Remove row"
                                              >
                                                <X className="w-3.5 h-3.5" />
                                              </button>
                                            </div>
                                          ))}
                                        </div>

                                        <div className="flex items-center justify-between pt-1">
                                          <button
                                            type="button"
                                            onClick={() =>
                                              setCustomDeptRows((prev) => [
                                                ...prev,
                                                { name: "", code: "" },
                                              ])
                                            }
                                            className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#293381] dark:text-[#36B4FF] hover:underline"
                                          >
                                            <Plus className="w-3 h-3" /> Add Another Department
                                          </button>
                                          <div className="flex gap-2">
                                            <button
                                              type="button"
                                              onClick={() => setShowAddDept(false)}
                                              className="px-3 py-1 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold"
                                            >
                                              Cancel
                                            </button>
                                            <button
                                              type="submit"
                                              disabled={savingDept}
                                              className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-[#293381] text-white text-xs font-semibold disabled:opacity-50"
                                            >
                                              {savingDept && <Loader2 className="w-3 h-3 animate-spin" />}
                                              Save Departments ({customDeptRows.filter((r) => r.name.trim()).length})
                                            </button>
                                          </div>
                                        </div>
                                      </form>
                                    )}
                                  </div>
                                );
                              })()}

                              {deptError && !showAddDept && (
                                <div className="text-xs text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 rounded-lg px-3 py-1.5">
                                  {deptError}
                                </div>
                              )}

                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                {drawerData.departments.map((d) => {
                                  const empCount = deptEmpCounts.get(d.id) ?? 0;
                                  return (
                                    <div
                                      key={d.id}
                                      className="px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 text-xs"
                                    >
                                      <div className="min-w-0">
                                        <span className="font-semibold text-slate-800 dark:text-slate-200 truncate block">{d.name}</span>
                                        <span
                                          className="text-[10px] text-slate-400"
                                          title={`${empCount} employee(s) assigned to ${d.name}`}
                                        >
                                          {empCount} Employee{empCount === 1 ? "" : "s"}
                                        </span>
                                      </div>
                                      <div className="flex items-center gap-1.5 shrink-0">
                                        <span
                                          className="font-mono text-[10px] px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-500"
                                          title={`Department code: ${d.code}`}
                                        >
                                          {d.code}
                                        </span>
                                        <button
                                          type="button"
                                          disabled={removingDeptId === d.id}
                                          onClick={async () => {
                                            if (!drawerOrgId) return;
                                            setDeptError(null);
                                            setRemovingDeptId(d.id);
                                            try {
                                              const res = await fetch(
                                                `/payroll/api/organizations/${drawerOrgId}`,
                                                {
                                                  method: "DELETE",
                                                  headers: { "Content-Type": "application/json" },
                                                  body: JSON.stringify({
                                                    type: "department",
                                                    departmentId: d.id,
                                                  }),
                                                }
                                              );
                                              const json = await res.json();
                                              if (!res.ok) {
                                                setDeptError(json.error || "Failed to remove department");
                                                return;
                                              }
                                              setDrawerData((prev) =>
                                                prev
                                                  ? {
                                                    ...prev,
                                                    departments: json.departments,
                                                    allDepartments: json.allDepartments,
                                                  }
                                                  : prev
                                              );
                                            } finally {
                                              setRemovingDeptId(null);
                                            }
                                          }}
                                          className="p-1 rounded text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 disabled:opacity-40 transition"
                                          title="Remove department from this organization"
                                        >
                                          {removingDeptId === d.id ? (
                                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                          ) : (
                                            <X className="w-3.5 h-3.5" />
                                          )}
                                        </button>
                                      </div>
                                    </div>
                                  );
                                })}
                                {drawerData.departments.length === 0 && (
                                  <p className="text-xs text-slate-400">No departments configured.</p>
                                )}
                              </div>
                            </div>
                          )}
                        </div>

                        {/* Section 3: Locations (Always Collapsed by Default) */}
                        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/40">
                          <div className={`flex items-center justify-between gap-2 px-4 py-3 bg-slate-50/70 dark:bg-slate-800/40 ${locationsOpen ? "rounded-t-xl border-b border-slate-200/70 dark:border-slate-800" : "rounded-xl"}`}>
                            <button
                              type="button"
                              onClick={() => setLocationsOpen((prev) => !prev)}
                              className="flex items-center gap-2 text-left min-w-0"
                              title="Click to expand or collapse Locations"
                            >
                              <ChevronDown
                                className={`w-4 h-4 text-slate-400 shrink-0 transition-transform ${locationsOpen ? "" : "-rotate-90"}`}
                              />
                              <div className="flex items-center gap-2 flex-wrap">
                                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200">
                                  Locations
                                </h3>
                                <span
                                  className="px-2 py-0.5 rounded-full bg-slate-200/70 dark:bg-slate-700/70 text-[11px] font-semibold text-slate-700 dark:text-slate-200"
                                  title="Total locations in this organization / Total employees assigned across locations"
                                >
                                  {drawerData.locations.length} Loc{drawerData.locations.length === 1 ? "" : "s"} / {totalLocEmps} Emp
                                </span>
                                <InfoTooltip text="Locations are unique to each organization (not shared). Expand to copy from existing locations, add multiple branches, or see employees in each location." />
                              </div>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setLocationsOpen(true);
                                setShowAddLoc((prev) => !prev);
                                setLocError(null);
                                setLocDropdownOpen(false);
                                setSelectedLocIds([]);
                                setLocSearch("");
                                setCustomLocRows([{ shortName: "", branchName: "", address: "" }]);
                              }}
                              title="Add or copy branch locations for this organization"
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#EBF7FF] hover:bg-[#D6EEFF] text-[#293381] dark:bg-[#36B4FF]/15 dark:text-[#36B4FF] border border-[#36B4FF]/30 text-[11px] font-semibold transition shrink-0"
                            >
                              <Plus className="w-3 h-3" />
                              Add Location
                            </button>
                          </div>

                          {locationsOpen && (
                            <div className="p-4 space-y-3">

                              {showAddLoc && (() => {
                                const allLocs = drawerData.allLocations || drawerData.locations;
                                const assignedShort = new Set(
                                  drawerData.locations
                                    .map((l) => (l.shortName || "").trim().toLowerCase())
                                    .filter(Boolean)
                                );
                                const assignedName = new Set(
                                  drawerData.locations.map((l) => l.name.trim().toLowerCase())
                                );
                                const availableLocs = allLocs.filter((l) => {
                                  const sKey = (l.shortName || "").trim().toLowerCase();
                                  const nKey = l.name.trim().toLowerCase();
                                  const alreadyInOrg =
                                    (sKey && assignedShort.has(sKey)) || assignedName.has(nKey);
                                  if (alreadyInOrg) return false;
                                  const q = locSearch.trim().toLowerCase();
                                  if (!q) return true;
                                  return (
                                    l.name.toLowerCase().includes(q) ||
                                    (l.shortName || "").toLowerCase().includes(q) ||
                                    (l.address || l.city || "").toLowerCase().includes(q)
                                  );
                                });

                                return (
                                  <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-[#36B4FF]/40 space-y-3">
                                    <div className="grid grid-cols-2 gap-2">
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setLocAddMode("select");
                                          setLocError(null);
                                        }}
                                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold border text-center transition ${locAddMode === "select"
                                          ? "bg-[#293381] text-white border-[#293381] dark:bg-[#36B4FF] dark:text-slate-950"
                                          : "bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700"
                                          }`}
                                      >
                                        Select from List
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setLocAddMode("custom");
                                          setLocError(null);
                                        }}
                                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold border text-center transition ${locAddMode === "custom"
                                          ? "bg-[#293381] text-white border-[#293381] dark:bg-[#36B4FF] dark:text-slate-950"
                                          : "bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700"
                                          }`}
                                      >
                                        Add Your Own (Multiple)
                                      </button>
                                    </div>

                                    {locError && (
                                      <div className="text-xs text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 rounded-lg px-3 py-1.5">
                                        {locError}
                                      </div>
                                    )}

                                    {locAddMode === "select" ? (
                                      <div className="space-y-2.5">
                                        <div className="relative">
                                          <button
                                            type="button"
                                            onClick={() => setLocDropdownOpen((prev) => !prev)}
                                            className="w-full flex items-center justify-between px-3 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-xs text-left hover:border-[#36B4FF] transition"
                                          >
                                            <span className={selectedLocIds.length > 0 ? "font-medium text-slate-800 dark:text-slate-100 truncate" : "text-slate-400"}>
                                              {selectedLocIds.length === 0
                                                ? "Select locations from list..."
                                                : `${selectedLocIds.length} location${selectedLocIds.length > 1 ? "s" : ""} selected`}
                                            </span>
                                            <ChevronDown
                                              className={`w-4 h-4 text-slate-400 shrink-0 transition-transform ${locDropdownOpen ? "rotate-180" : ""}`}
                                            />
                                          </button>

                                          {locDropdownOpen && (
                                            <div className="absolute z-20 left-0 right-0 mt-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg shadow-lg overflow-hidden">
                                              <div className="p-2 border-b border-slate-200 dark:border-slate-800">
                                                <input
                                                  type="text"
                                                  value={locSearch}
                                                  onChange={(e) => setLocSearch(e.target.value)}
                                                  placeholder="Search locations..."
                                                  className="w-full px-2.5 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-md text-xs"
                                                />
                                              </div>
                                              <div className="max-h-48 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                                                {availableLocs.length === 0 ? (
                                                  <div className="p-3 text-center text-[11px] text-slate-400">
                                                    No other locations available, or switch to &ldquo;Add Your Own&rdquo;.
                                                  </div>
                                                ) : (
                                                  availableLocs.map((l) => {
                                                    const checked = selectedLocIds.includes(l.id);
                                                    return (
                                                      <label
                                                        key={l.id}
                                                        className="flex items-start justify-between gap-2 px-3 py-2 text-xs cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800"
                                                      >
                                                        <span className="flex items-start gap-2">
                                                          <input
                                                            type="checkbox"
                                                            checked={checked}
                                                            onChange={(e) => {
                                                              setSelectedLocIds((prev) =>
                                                                e.target.checked
                                                                  ? [...prev, l.id]
                                                                  : prev.filter((id) => id !== l.id)
                                                              );
                                                            }}
                                                            className="accent-[#293381] mt-0.5"
                                                          />
                                                          <span>
                                                            <span className="block font-medium text-slate-800 dark:text-slate-200">
                                                              {l.name}
                                                            </span>
                                                            <span className="block text-[10px] text-slate-400">
                                                              {l.address || `${l.city}, ${l.country}`}
                                                            </span>
                                                          </span>
                                                        </span>
                                                        {l.shortName && (
                                                          <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-500 shrink-0">
                                                            {l.shortName}
                                                          </span>
                                                        )}
                                                      </label>
                                                    );
                                                  })
                                                )}
                                              </div>
                                              <div className="flex items-center justify-between px-3 py-1.5 bg-slate-50 dark:bg-slate-800/70 border-t border-slate-200 dark:border-slate-800 text-[11px]">
                                                <button
                                                  type="button"
                                                  onClick={() => setSelectedLocIds([])}
                                                  className="text-slate-500 hover:text-slate-700 dark:hover:text-slate-300"
                                                >
                                                  Clear
                                                </button>
                                                <button
                                                  type="button"
                                                  onClick={() => setLocDropdownOpen(false)}
                                                  className="font-semibold text-[#293381] dark:text-[#36B4FF]"
                                                >
                                                  Done
                                                </button>
                                              </div>
                                            </div>
                                          )}
                                        </div>

                                        {selectedLocIds.length > 0 && (
                                          <div className="flex flex-wrap gap-1.5">
                                            {allLocs
                                              .filter((l) => selectedLocIds.includes(l.id))
                                              .map((l) => (
                                                <span
                                                  key={l.id}
                                                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[11px] font-medium text-slate-700 dark:text-slate-200"
                                                >
                                                  {l.name}
                                                  <button
                                                    type="button"
                                                    onClick={() =>
                                                      setSelectedLocIds((prev) => prev.filter((id) => id !== l.id))
                                                    }
                                                    className="text-slate-400 hover:text-rose-500"
                                                  >
                                                    <X className="w-3 h-3" />
                                                  </button>
                                                </span>
                                              ))}
                                          </div>
                                        )}

                                        <div className="flex justify-end gap-2">
                                          <button
                                            type="button"
                                            onClick={() => {
                                              setLocDropdownOpen(false);
                                              setShowAddLoc(false);
                                            }}
                                            className="px-3 py-1 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold"
                                          >
                                            Cancel
                                          </button>
                                          <button
                                            type="button"
                                            disabled={savingLoc || selectedLocIds.length === 0}
                                            onClick={async () => {
                                              if (!drawerOrgId || selectedLocIds.length === 0) return;
                                              setLocError(null);
                                              setSavingLoc(true);
                                              try {
                                                const res = await fetch(
                                                  `/payroll/api/organizations/${drawerOrgId}`,
                                                  {
                                                    method: "POST",
                                                    headers: { "Content-Type": "application/json" },
                                                    body: JSON.stringify({
                                                      type: "link_locations",
                                                      locationIds: selectedLocIds,
                                                    }),
                                                  }
                                                );
                                                const json = await res.json().catch(() => ({}));
                                                if (!res.ok) {
                                                  setLocError(json.error || "Failed to add locations.");
                                                  return;
                                                }
                                                setDrawerData((prev) =>
                                                  prev
                                                    ? {
                                                      ...prev,
                                                      locations: json.locations,
                                                      allLocations: json.allLocations,
                                                    }
                                                    : prev
                                                );
                                                setSelectedLocIds([]);
                                                setLocDropdownOpen(false);
                                                setShowAddLoc(false);
                                              } finally {
                                                setSavingLoc(false);
                                              }
                                            }}
                                            className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-[#293381] text-white text-xs font-semibold disabled:opacity-50"
                                          >
                                            {savingLoc && <Loader2 className="w-3 h-3 animate-spin" />}
                                            Add Selected ({selectedLocIds.length})
                                          </button>
                                        </div>
                                      </div>
                                    ) : (
                                      <form
                                        onSubmit={async (e) => {
                                          e.preventDefault();
                                          if (!drawerOrgId) return;
                                          const items = customLocRows
                                            .map((r) => ({
                                              shortName: r.shortName.trim().toUpperCase(),
                                              branchName: r.branchName.trim(),
                                              address: r.address.trim(),
                                            }))
                                            .filter((r) => r.shortName || r.branchName || r.address);
                                          if (items.length === 0) {
                                            setLocError("Enter at least one location.");
                                            return;
                                          }
                                          setLocError(null);
                                          setSavingLoc(true);
                                          try {
                                            const res = await fetch(
                                              `/payroll/api/organizations/${drawerOrgId}`,
                                              {
                                                method: "POST",
                                                headers: { "Content-Type": "application/json" },
                                                body: JSON.stringify({
                                                  type: "location",
                                                  items,
                                                }),
                                              }
                                            );
                                            const json = await res.json().catch(() => ({}));
                                            if (!res.ok) {
                                              setLocError(json.error || "Failed to add locations.");
                                              return;
                                            }
                                            setDrawerData((prev) =>
                                              prev
                                                ? {
                                                  ...prev,
                                                  locations: json.locations,
                                                  allLocations: json.allLocations,
                                                }
                                                : prev
                                            );
                                            setCustomLocRows([{ shortName: "", branchName: "", address: "" }]);
                                            setShowAddLoc(false);
                                          } finally {
                                            setSavingLoc(false);
                                          }
                                        }}
                                        className="space-y-3"
                                      >
                                        <div className="space-y-2.5">
                                          {customLocRows.map((row, idx) => (
                                            <div
                                              key={idx}
                                              className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 space-y-2"
                                            >
                                              <div className="flex items-center justify-between gap-2">
                                                <span className="text-[10px] font-bold uppercase text-slate-400">
                                                  Location {idx + 1}
                                                </span>
                                                <button
                                                  type="button"
                                                  disabled={customLocRows.length === 1}
                                                  onClick={() =>
                                                    setCustomLocRows((prev) =>
                                                      prev.filter((_, i) => i !== idx)
                                                    )
                                                  }
                                                  className="p-0.5 text-slate-400 hover:text-rose-600 disabled:opacity-30"
                                                  title="Remove row"
                                                >
                                                  <X className="w-3.5 h-3.5" />
                                                </button>
                                              </div>
                                              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                                                <input
                                                  type="text"
                                                  required={idx === 0}
                                                  value={row.shortName}
                                                  onChange={(e) => {
                                                    const val = e.target.value.toUpperCase();
                                                    setCustomLocRows((prev) =>
                                                      prev.map((r, i) =>
                                                        i === idx ? { ...r, shortName: val } : r
                                                      )
                                                    );
                                                  }}
                                                  placeholder="Short Name (e.g. DEL-HQ) *"
                                                  className="px-2.5 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-md text-xs font-mono uppercase"
                                                />
                                                <input
                                                  type="text"
                                                  required={idx === 0}
                                                  value={row.branchName}
                                                  onChange={(e) => {
                                                    const val = e.target.value;
                                                    setCustomLocRows((prev) =>
                                                      prev.map((r, i) =>
                                                        i === idx ? { ...r, branchName: val } : r
                                                      )
                                                    );
                                                  }}
                                                  placeholder="Branch Name (e.g. Delhi HQ) *"
                                                  className="sm:col-span-2 px-2.5 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-md text-xs"
                                                />
                                              </div>
                                              <input
                                                type="text"
                                                required={idx === 0}
                                                value={row.address}
                                                onChange={(e) => {
                                                  const val = e.target.value;
                                                  setCustomLocRows((prev) =>
                                                    prev.map((r, i) =>
                                                      i === idx ? { ...r, address: val } : r
                                                    )
                                                  );
                                                }}
                                                placeholder="Full branch address *"
                                                className="w-full px-2.5 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-md text-xs"
                                              />
                                            </div>
                                          ))}
                                        </div>
                                        <div className="flex items-center justify-between gap-2">
                                          <button
                                            type="button"
                                            onClick={() =>
                                              setCustomLocRows((prev) => [
                                                ...prev,
                                                { shortName: "", branchName: "", address: "" },
                                              ])
                                            }
                                            className="inline-flex items-center gap-1 text-xs font-semibold text-[#293381] dark:text-[#36B4FF] hover:underline"
                                          >
                                            <Plus className="w-3.5 h-3.5" />
                                            Add Another Location
                                          </button>
                                          <div className="flex gap-2">
                                            <button
                                              type="button"
                                              onClick={() => setShowAddLoc(false)}
                                              className="px-3 py-1 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold"
                                            >
                                              Cancel
                                            </button>
                                            <button
                                              type="submit"
                                              disabled={savingLoc}
                                              className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-[#293381] text-white text-xs font-semibold disabled:opacity-50"
                                            >
                                              {savingLoc && <Loader2 className="w-3 h-3 animate-spin" />}
                                              Save Location{customLocRows.length > 1 ? "s" : ""}
                                            </button>
                                          </div>
                                        </div>
                                      </form>
                                    )}
                                  </div>
                                );
                              })()}

                              {locError && !showAddLoc && (
                                <div className="text-xs text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 rounded-lg px-3 py-1.5">
                                  {locError}
                                </div>
                              )}

                              {pendingMainLoc && (
                                <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-300 dark:border-amber-700/70 space-y-2">
                                  <div className="flex items-start gap-2 text-xs text-amber-900 dark:text-amber-200">
                                    <Info className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                                    <div>
                                      <div className="font-semibold">
                                        Set &ldquo;{pendingMainLoc.name}&rdquo; as Main Location?
                                      </div>
                                      <div className="text-[11px] text-amber-800 dark:text-amber-300 mt-0.5">
                                        This will be the default address for this organization and will be made visible on the Letterhead and other company documents.
                                      </div>
                                    </div>
                                  </div>
                                  <div className="flex justify-end gap-2">
                                    <button
                                      type="button"
                                      onClick={() => setPendingMainLoc(null)}
                                      className="px-2.5 py-1 rounded-md border border-amber-300 dark:border-amber-700 text-[11px] font-semibold text-amber-900 dark:text-amber-200 hover:bg-amber-100/70 dark:hover:bg-amber-900/40"
                                    >
                                      Cancel
                                    </button>
                                    <button
                                      type="button"
                                      disabled={settingMainLocId === pendingMainLoc.id}
                                      onClick={async () => {
                                        if (!drawerOrgId) return;
                                        setLocError(null);
                                        setSettingMainLocId(pendingMainLoc.id);
                                        try {
                                          const res = await fetch(
                                            `/payroll/api/organizations/${drawerOrgId}`,
                                            {
                                              method: "PATCH",
                                              headers: { "Content-Type": "application/json" },
                                              body: JSON.stringify({
                                                type: "set_main_location",
                                                locationId: pendingMainLoc.id,
                                              }),
                                            }
                                          );
                                          const json = await res.json();
                                          if (!res.ok) {
                                            setLocError(json.error || "Failed to set main location");
                                            return;
                                          }
                                          setDrawerData((prev) =>
                                            prev
                                              ? {
                                                ...prev,
                                                locations: json.locations,
                                                allLocations: json.allLocations,
                                              }
                                              : prev
                                          );
                                          setPendingMainLoc(null);
                                        } finally {
                                          setSettingMainLocId(null);
                                        }
                                      }}
                                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-semibold disabled:opacity-50"
                                    >
                                      {settingMainLocId === pendingMainLoc.id && (
                                        <Loader2 className="w-3 h-3 animate-spin" />
                                      )}
                                      Confirm Main Location
                                    </button>
                                  </div>
                                </div>
                              )}

                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                {drawerData.locations.map((l) => {
                                  const empCount = locEmpCounts.get(l.id) ?? 0;
                                  const isMain = Number(l.isMain) === 1;
                                  const displayAddress = l.address ? l.address : `${l.city}, ${l.country}`;
                                  const isEditingThisLoc = editingLocId === l.id;
                                  return (
                                    <div
                                      key={l.id}
                                      className={`px-3.5 py-2.5 rounded-lg border text-xs space-y-1 ${isMain
                                        ? "border-emerald-300 dark:border-emerald-700 bg-emerald-50/40 dark:bg-emerald-950/20"
                                        : "border-slate-200 dark:border-slate-800"
                                        }`}
                                    >
                                      {isEditingThisLoc ? (
                                        <form
                                          onSubmit={async (e) => {
                                            e.preventDefault();
                                            if (!drawerOrgId) return;
                                            setLocError(null);
                                            setSavingLocEdit(true);
                                            try {
                                              const res = await fetch(
                                                `/payroll/api/organizations/${drawerOrgId}`,
                                                {
                                                  method: "PATCH",
                                                  headers: { "Content-Type": "application/json" },
                                                  body: JSON.stringify({
                                                    type: "edit_location",
                                                    locationId: l.id,
                                                    shortName: editLocShortName.trim().toUpperCase(),
                                                    branchName: editLocBranchName.trim(),
                                                    address: editLocAddress.trim(),
                                                  }),
                                                }
                                              );
                                              const json = await res.json().catch(() => ({}));
                                              if (!res.ok) {
                                                setLocError(json.error || "Failed to update location.");
                                                return;
                                              }
                                              setDrawerData((prev) =>
                                                prev
                                                  ? {
                                                    ...prev,
                                                    locations: json.locations,
                                                    allLocations: json.allLocations,
                                                  }
                                                  : prev
                                              );
                                              setEditingLocId(null);
                                            } finally {
                                              setSavingLocEdit(false);
                                            }
                                          }}
                                          className="space-y-2"
                                        >
                                          <div className="grid grid-cols-3 gap-2">
                                            <input
                                              type="text"
                                              required
                                              value={editLocShortName}
                                              onChange={(e) => setEditLocShortName(e.target.value.toUpperCase())}
                                              placeholder="Short Name *"
                                              className="px-2 py-1 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded text-[11px] font-mono uppercase"
                                            />
                                            <input
                                              type="text"
                                              required
                                              value={editLocBranchName}
                                              onChange={(e) => setEditLocBranchName(e.target.value)}
                                              placeholder="Branch Name *"
                                              className="col-span-2 px-2 py-1 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded text-[11px]"
                                            />
                                          </div>
                                          <input
                                            type="text"
                                            required
                                            value={editLocAddress}
                                            onChange={(e) => setEditLocAddress(e.target.value)}
                                            placeholder="Full branch address *"
                                            className="w-full px-2 py-1 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded text-[11px]"
                                          />
                                          <div className="flex justify-end gap-1.5">
                                            <button
                                              type="button"
                                              onClick={() => setEditingLocId(null)}
                                              className="px-2 py-1 rounded border border-slate-300 dark:border-slate-700 text-[11px] font-semibold"
                                            >
                                              Cancel
                                            </button>
                                            <button
                                              type="submit"
                                              disabled={savingLocEdit}
                                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#293381] text-white text-[11px] font-semibold disabled:opacity-50"
                                            >
                                              {savingLocEdit && <Loader2 className="w-3 h-3 animate-spin" />}
                                              Save
                                            </button>
                                          </div>
                                        </form>
                                      ) : (
                                        <>
                                          <div className="flex items-center justify-between gap-2">
                                            <span className="font-semibold text-slate-800 dark:text-slate-200 truncate">
                                              {l.name}
                                            </span>
                                            <div className="flex items-center gap-1.5 shrink-0">
                                              <span
                                                className="text-[10px] px-1.5 py-0.5 rounded bg-blue-50 dark:bg-blue-950/40 text-[#293381] dark:text-[#36B4FF] font-semibold"
                                                title={`${empCount} employee(s) assigned to ${l.name}`}
                                              >
                                                {empCount} Emp
                                              </span>
                                              {l.shortName && (
                                                <span
                                                  className="font-mono text-[10px] px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-500"
                                                  title={`Location short name: ${l.shortName}`}
                                                >
                                                  {l.shortName}
                                                </span>
                                              )}
                                              <button
                                                type="button"
                                                disabled={isMain}
                                                onClick={() =>
                                                  setPendingMainLoc({
                                                    id: l.id,
                                                    name: l.name,
                                                    address: displayAddress,
                                                  })
                                                }
                                                className={`p-1 rounded transition ${isMain
                                                  ? "bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300 cursor-default"
                                                  : "text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/30"
                                                  }`}
                                                title={
                                                  isMain
                                                    ? "Main Location (Default address for Letterhead & company documents)"
                                                    : "Set as Main Location (Default address for Letterhead & company documents)"
                                                }
                                              >
                                                <Check className="w-3.5 h-3.5" />
                                              </button>
                                              {drawerData.canEditLocation && (
                                                <button
                                                  type="button"
                                                  onClick={() => {
                                                    setLocError(null);
                                                    setEditingLocId(l.id);
                                                    setEditLocShortName(l.shortName || "");
                                                    setEditLocBranchName(l.name);
                                                    setEditLocAddress(displayAddress);
                                                  }}
                                                  className="p-1 rounded text-slate-400 hover:text-[#293381] dark:hover:text-[#36B4FF] hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                                                  title="Edit location"
                                                >
                                                  <Pencil className="w-3 h-3" />
                                                </button>
                                              )}
                                              <button
                                                type="button"
                                                disabled={removingLocId === l.id}
                                                onClick={async () => {
                                                  if (!drawerOrgId) return;
                                                  setLocError(null);
                                                  setRemovingLocId(l.id);
                                                  try {
                                                    const res = await fetch(
                                                      `/payroll/api/organizations/${drawerOrgId}`,
                                                      {
                                                        method: "DELETE",
                                                        headers: { "Content-Type": "application/json" },
                                                        body: JSON.stringify({
                                                          type: "location",
                                                          locationId: l.id,
                                                        }),
                                                      }
                                                    );
                                                    const json = await res.json();
                                                    if (!res.ok) {
                                                      setLocError(json.error || "Failed to remove location");
                                                      return;
                                                    }
                                                    setDrawerData((prev) =>
                                                      prev
                                                        ? {
                                                          ...prev,
                                                          locations: json.locations,
                                                          allLocations: json.allLocations,
                                                        }
                                                        : prev
                                                    );
                                                  } finally {
                                                    setRemovingLocId(null);
                                                  }
                                                }}
                                                className="p-1 rounded text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 disabled:opacity-40 transition"
                                                title="Remove location from this organization"
                                              >
                                                {removingLocId === l.id ? (
                                                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                                ) : (
                                                  <X className="w-3.5 h-3.5" />
                                                )}
                                              </button>
                                            </div>
                                          </div>
                                          <div className="text-[11px] text-slate-400">
                                            {displayAddress}
                              </div>
                              {
                                    isMain && (
                                      <div className="pt-0.5">
                                        <span
                                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300 text-[10px] font-semibold"
                                          title="Default address shown on Letterhead and company documents"
                                        >
                                          <Check className="w-3 h-3" />
                                          Main Location (Default / Letterhead)
                                        </span>
                                      </div>
                                    )
                                  }
                            </>
                          )}
                            </div>
                          );
                                })}
                          {drawerData.locations.length === 0 && (
                            <p className="text-xs text-slate-400">No locations configured.</p>
                          )}
                        </div>
                      </div>
                    )
                  }
            </div>
            </div>
            );
                  })()}

            {/* Tab 2: Users */}
            {drawerTab === "users" && (
              <div className="space-y-4">
                <div className="flex items-center gap-2.5">
                  <div className="relative flex-1">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                    <input
                      type="text"
                      value={drawerUserSearch}
                      onChange={(e) => setDrawerUserSearch(e.target.value)}
                      placeholder="Search users by name, email, or employee ID..."
                      className="w-full pl-9 pr-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#36B4FF]"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowAddUserModal(true)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#293381] hover:bg-[#1F2664] text-white text-xs font-semibold transition shadow-sm shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add User
                  </button>
                </div>

                <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                  {filteredDrawerUsers.map((u) => (
                    <div key={u.id} className="p-3.5 flex items-center justify-between gap-3 text-xs">
                      <div className="min-w-0">
                        <div className="font-semibold text-slate-900 dark:text-white truncate">
                          {u.name}{" "}
                          <span className="font-mono text-[10px] text-[#293381] dark:text-[#36B4FF] ml-1">
                            {u.employeeCode}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-500 truncate">
                          {u.email} · {u.jobTitle}
                        </div>
                        <div className="text-[10px] text-slate-400 mt-0.5">
                          {u.departmentName} · {u.locationName}
                        </div>
                      </div>
                      <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 text-[10px] font-bold shrink-0">
                        {u.status}
                      </span>
                    </div>
                  ))}
                  {filteredDrawerUsers.length === 0 && (
                    <div className="p-8 text-center text-xs text-slate-400">
                      No users found in this organization.
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Tab 3: Roles */}
            {drawerTab === "roles" && (
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                    {drawerData.roles.length} Configured Roles
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setRoleError(null);
                      setShowCreateRole((v) => !v);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#293381] hover:bg-[#1F2664] text-white text-xs font-semibold transition shadow-sm"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Create Role
                  </button>
                </div>

                {showCreateRole && (
                  <form
                    onSubmit={handleCreateRole}
                    className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-[#36B4FF]/40 space-y-3"
                  >
                    <div className="text-xs font-bold text-[#293381] dark:text-[#36B4FF] uppercase tracking-wider">
                      New Role Definition
                    </div>

                    {roleError && (
                      <div className="text-xs text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 rounded-lg px-3 py-2">
                        {roleError}
                      </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                          Role Name *
                        </label>
                        <input
                          type="text"
                          required
                          value={roleName}
                          onChange={(e) => setRoleName(e.target.value)}
                          placeholder="e.g. Payroll Auditor"
                          className="w-full px-3 py-1.5 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#36B4FF]"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                          Key (Optional)
                        </label>
                        <input
                          type="text"
                          value={roleKey}
                          onChange={(e) => setRoleKey(e.target.value)}
                          placeholder="PAYROLL_AUDITOR"
                          className="w-full px-3 py-1.5 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-mono uppercase text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#36B4FF]"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                          Default Scope *
                        </label>
                        <select
                          value={roleScope}
                          onChange={(e) => setRoleScope(e.target.value)}
                          className="w-full px-3 py-1.5 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#36B4FF]"
                        >
                          <option value="ORGANIZATION">ORGANIZATION</option>
                          <option value="DEPARTMENT">DEPARTMENT</option>
                          <option value="TEAM">TEAM</option>
                          <option value="DIRECT_REPORTS">DIRECT_REPORTS</option>
                          <option value="SELF">SELF</option>
                        </select>
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                        Description *
                      </label>
                      <input
                        type="text"
                        required
                        value={roleDescription}
                        onChange={(e) => setRoleDescription(e.target.value)}
                        placeholder="Describe permissions and responsibilities for this role..."
                        className="w-full px-3 py-1.5 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#36B4FF]"
                      />
                    </div>

                    <div className="flex items-center justify-end gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => setShowCreateRole(false)}
                        className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={creatingRole}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#293381] hover:bg-[#1F2664] text-white text-xs font-semibold transition disabled:opacity-50"
                      >
                        {creatingRole && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                        Save Role
                      </button>
                    </div>
                  </form>
                )}

                <div className="space-y-3">
                  {drawerData.roles.map((r) => (
                    <div
                      key={r.key}
                      className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 flex items-start justify-between gap-3"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-slate-900 dark:text-white">
                            {r.name}
                          </span>
                          <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-[#EBF7FF] text-[#293381] dark:bg-[#36B4FF]/15 dark:text-[#36B4FF]">
                            {r.defaultScope}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          {r.description}
                        </p>
                      </div>
                      <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        {r.userCount} {r.userCount === 1 ? "User" : "Users"}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Tab 4: Forms */}
            {drawerTab === "forms" && (
              <div className="space-y-5">
                {/* Connect Form Box */}
                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200">
                      <span>Connect Form</span>
                      <span title="Select a form to connect it to this organization">
                        <Info className="w-3.5 h-3.5 text-slate-400" />
                      </span>
                    </div>
                    <Link
                      href="/admin/forms"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#2563EB] dark:text-[#36B4FF] hover:underline"
                    >
                      Open Forms Manager
                      <ExternalLink className="w-3 h-3" />
                    </Link>
                  </div>

                  <select
                    value={selectedConnectFormId}
                    disabled={connectingForm}
                    onChange={(e) => void handleConnectForm(e.target.value)}
                    className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-sm text-slate-700 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#36B4FF] cursor-pointer"
                  >
                    <option value="">Select a form...</option>
                    {allFormsList.map((af) => (
                      <option key={af.id} value={af.id}>
                        {af.title} ({af.category})
                      </option>
                    ))}
                  </select>

                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    To manage or create forms, visit{" "}
                    <Link href="/admin/forms" className="font-semibold text-[#293381] dark:text-[#36B4FF] hover:underline">
                      Forms Manager
                    </Link>{" "}
                    and set the category to <strong>CORPORATE</strong>.
                  </p>
                </div>

                {/* Connected Forms List */}
                <div className="space-y-3">
                  {drawerData.forms.map((f) => (
                    <div
                      key={f.id}
                      className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <div className="text-xs font-bold text-slate-900 dark:text-white">
                            {f.name}
                          </div>
                          <div className="text-[11px] text-slate-400">
                            {f.category} · {f.entryCount ?? 0} {(f.entryCount ?? 0) === 1 ? "Entry" : "Entries"}
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <Link
                            href="/admin/forms"
                            className="text-[11px] font-semibold text-[#2563EB] dark:text-[#36B4FF] hover:underline"
                          >
                            Manage
                          </Link>
                          <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 text-[10px] font-bold">
                            {f.status}
                          </span>
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {f.fields.slice(0, 6).map((field) => (
                          <span
                            key={field}
                            className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-[10px] font-medium"
                          >
                            {field}
                          </span>
                        ))}
                      </div>
                    </div>
                  ))}
                  {drawerData.forms.length === 0 && (
                    <div className="p-6 text-center text-xs text-slate-400 border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
                      No forms connected to this organization yet. Use the dropdown above or open Forms Manager.
                    </div>
                  )}
                </div>
              </div>
            )}
          </>
      )}
        </div>
          </div >
        </div >
      )
}

{/* Centralized Logo Library Modal */}
{showLogoLibraryModal && (
  <div className="fixed inset-0 !mt-0 z-[100] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-2xl shadow-2xl overflow-hidden">
      <div className="flex items-center justify-between p-5 border-b border-slate-200 dark:border-slate-800">
        <div className="flex items-center gap-2">
          <ImageIcon className="w-5 h-5 text-[#36B4FF]" />
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Organization Logo Library
            </h2>
            <p className="text-[11px] text-slate-500">
              Upload all company logos here. Select any logo when creating or editing an organization.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setShowLogoLibraryModal(false)}
          className="p-1 rounded-md text-slate-400 hover:text-slate-600 dark:hover:text-white"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="p-5 space-y-4">
        <div className="flex items-center justify-between gap-3 p-4 rounded-xl border border-dashed border-[#36B4FF]/50 bg-[#EBF7FF]/40 dark:bg-slate-800/40">
          <div className="text-xs text-slate-600 dark:text-slate-300">
            <p className="font-semibold text-[#293381] dark:text-white">
              Upload Company Logos (PNG, JPG, SVG, WebP — max 1MB each)
            </p>
            <p className="text-[11px] text-slate-500 mt-0.5">
              You can select multiple logo files at once.
            </p>
          </div>
          <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#293381] hover:bg-[#1F2664] text-white text-xs font-semibold cursor-pointer transition shrink-0">
            {uploadingLogos ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Upload className="w-3.5 h-3.5" />
            )}
            {uploadingLogos ? "Uploading..." : "Upload Logos"}
            <input
              type="file"
              accept="image/*"
              multiple
              className="hidden"
              onChange={(e) => {
                void handleUploadLogoFiles(e.target.files);
                e.target.value = "";
              }}
            />
          </label>
        </div>

        {logoUploadError && (
          <div className="text-xs text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 rounded-lg px-3 py-2">
            {logoUploadError}
          </div>
        )}

        {orgLogos.length === 0 ? (
          <div className="py-10 text-center text-xs text-slate-400">
            No logos uploaded yet. Upload your organization logos above.
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 max-h-72 overflow-y-auto">
            {orgLogos.map((logo) => (
              <div
                key={logo.id}
                className="relative group p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/50 flex flex-col items-center justify-center gap-2"
              >
                <button
                  type="button"
                  onClick={async () => {
                    const res = await fetch("/payroll/api/organizations/logos", {
                      method: "DELETE",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ id: logo.id }),
                    });
                    if (res.ok) {
                      await loadLogos();
                    }
                  }}
                  title="Delete logo"
                  className="absolute top-1.5 right-1.5 p-1 rounded-md text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 opacity-0 group-hover:opacity-100 transition"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
                <img
                  src={logo.dataUrl}
                  alt={logo.name}
                  className="h-12 w-auto max-w-full object-contain"
                />
                <span className="text-[11px] font-medium text-slate-600 dark:text-slate-300 truncate w-full text-center">
                  {logo.name}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 flex justify-end">
        <button
          type="button"
          onClick={() => setShowLogoLibraryModal(false)}
          className="px-4 py-2 rounded-lg bg-[#293381] text-white text-xs font-semibold"
        >
          Done
        </button>
      </div>
    </div>
  </div>
)}

{/* Add Organization Modal */ }
{
  showAddModal && (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-md shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        <div className="flex items-center justify-between p-5 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <Building2 className="w-5 h-5 text-[#36B4FF]" />
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Add New Organization
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setShowAddModal(false)}
            className="p-1 rounded-md text-slate-400 hover:text-slate-600 dark:hover:text-white"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleAddCompany} className="p-5 space-y-4">
          {error && (
            <div className="text-xs text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 rounded-lg px-3 py-2">
              {error}
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Organization / Company Name *
            </label>
            <input
              type="text"
              required
              value={companyName}
              onChange={(e) => setCompanyName(e.target.value)}
              placeholder="e.g. MantraCare India Pvt. Ltd."
              className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#36B4FF]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Slug / Identifier (Optional)
            </label>
            <input
              type="text"
              value={companySlug}
              onChange={(e) => setCompanySlug(e.target.value)}
              placeholder="Auto-generated if empty"
              className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-sm text-slate-900 dark:text-white font-mono focus:outline-none focus:ring-2 focus:ring-[#36B4FF]"
            />
          </div>

          {renderLogoPicker(companyLogoUrl, setCompanyLogoUrl)}

          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setShowAddModal(false)}
              className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || !companyName.trim()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#293381] hover:bg-[#1F2664] text-white text-xs font-semibold transition disabled:opacity-50"
            >
              {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              Save Organization
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

<AddEmployeeModal
  isOpen={showAddUserModal}
  onClose={() => setShowAddUserModal(false)}
  organizationId={drawerData?.organization.id}
  departments={drawerData?.departments.length ? drawerData.departments : undefined}
  locations={drawerData?.locations.length ? drawerData.locations : undefined}
  onSuccess={() => {
    if (drawerOrgId) {
      void refreshDrawer(drawerOrgId);
    }
    void loadSettings();
  }}
/>
    </div >
  );
}
