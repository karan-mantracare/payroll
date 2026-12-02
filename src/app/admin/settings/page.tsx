"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Building2,
  Check,
  ExternalLink,
  Eye,
  FileText,
  Info,
  Loader2,
  MapPin,
  Pencil,
  Plus,
  Search,
  Shield,
  Sliders,
  Users,
  X,
  Briefcase,
} from "lucide-react";
import AddEmployeeModal from "@/components/AddEmployeeModal";

interface OrganizationItem {
  id: string;
  name: string;
  slug: string;
  createdAt: number;
  userCount: number;
  departmentCount: number;
  locationCount: number;
}

interface DrawerData {
  organization: { id: string; name: string; slug: string; createdAt: number };
  departments: { id: string; name: string; code: string }[];
  locations: { id: string; name: string; city: string; country: string }[];
  users: {
    id: string;
    employeeCode: string;
    name: string;
    email: string;
    jobTitle: string;
    status: string;
    joinedDate: string;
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
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Side Drawer State (50% width)
  const [drawerOrgId, setDrawerOrgId] = useState<string | null>(null);
  const [drawerTab, setDrawerTab] = useState<DrawerTab>("org_details");
  const [drawerLoading, setDrawerLoading] = useState(false);
  const [drawerData, setDrawerData] = useState<DrawerData | null>(null);
  const [drawerUserSearch, setDrawerUserSearch] = useState("");
  const [isEditingOrg, setIsEditingOrg] = useState(false);
  const [editOrgName, setEditOrgName] = useState("");
  const [editOrgSlug, setEditOrgSlug] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);
  const [showAddUserModal, setShowAddUserModal] = useState(false);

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
  }, [loadSettings]);

  const openDrawer = async (orgId: string, startEditing = false) => {
    setDrawerOrgId(orgId);
    setDrawerTab("org_details");
    setDrawerUserSearch("");
    setIsEditingOrg(startEditing);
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
        setEditOrgSlug(json.organization.slug);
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
          slug: editOrgSlug.trim(),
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
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to add organization");
      }
      setCompanyName("");
      setCompanySlug("");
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

        <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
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
        <div className="overflow-x-auto">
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
        </div>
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
                    className={`py-3 text-xs font-semibold border-b-2 transition flex items-center gap-1.5 whitespace-nowrap ${
                      active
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
                  {/* Tab 1: Org Details */}
                  {drawerTab === "org_details" && (
                    <div className="space-y-5">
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

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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
                        </div>
                      )}

                      <div className="space-y-2.5">
                        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                          Departments ({drawerData.departments.length})
                        </h3>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          {drawerData.departments.map((d) => (
                            <div
                              key={d.id}
                              className="px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs"
                            >
                              <span className="font-semibold text-slate-800 dark:text-slate-200">{d.name}</span>
                              <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-500">
                                {d.code}
                              </span>
                            </div>
                          ))}
                          {drawerData.departments.length === 0 && (
                            <p className="text-xs text-slate-400">No departments configured.</p>
                          )}
                        </div>
                      </div>

                      <div className="space-y-2.5">
                        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                          Locations ({drawerData.locations.length})
                        </h3>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          {drawerData.locations.map((l) => (
                            <div
                              key={l.id}
                              className="px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-800 text-xs"
                            >
                              <div className="font-semibold text-slate-800 dark:text-slate-200">{l.name}</div>
                              <div className="text-[11px] text-slate-400">
                                {l.city}, {l.country}
                              </div>
                            </div>
                          ))}
                          {drawerData.locations.length === 0 && (
                            <p className="text-xs text-slate-400">No locations configured.</p>
                          )}
                        </div>
                      </div>
                    </div>
                  )}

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
          </div>
        </div>
      )}

      {/* Add Organization Modal */}
      {showAddModal && (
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
      )}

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
    </div>
  );
}
