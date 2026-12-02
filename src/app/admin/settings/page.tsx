"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Building2, Loader2, Plus, Sliders } from "lucide-react";

interface OrganizationItem {
  id: string;
  name: string;
  slug: string;
  createdAt: number;
}

export default function AdminSettingsPage() {
  const [organizations, setOrganizations] = useState<OrganizationItem[]>([]);
  const [counts, setCounts] = useState({ departments: 3, locations: 3 });
  const [loading, setLoading] = useState(true);
  const [companyName, setCompanyName] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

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
        body: JSON.stringify({ name: trimmed }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to add company");
      }
      setCompanyName("");
      await loadSettings();
      window.dispatchEvent(new CustomEvent("payroll:organizations-updated"));
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#293381] dark:text-white tracking-tight flex items-center gap-2">
          <Sliders className="w-6 h-6 text-[#36B4FF]" />
          Organization Settings
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
          Entity structures, legal corporate details, departments, office locations, and working calendar rules.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {[
          {
            label: "Primary Entity Name",
            value: organizations[0]?.name || "MantraCare Global Technologies",
          },
          {
            label: "Registered Locations",
            value: `${counts.locations} Locations`,
          },
          {
            label: "Active Departments",
            value: `${counts.departments} Departments`,
          },
        ].map((s) => (
          <div
            key={s.label}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-1 shadow-sm"
          >
            <span className="text-xs text-slate-500 dark:text-slate-400">{s.label}</span>
            <div className="text-sm font-semibold text-slate-900 dark:text-white">{s.value}</div>
          </div>
        ))}
      </div>

      {/* Companies / Legal Entities Section */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-[#293381] dark:text-white flex items-center gap-2">
              <Building2 className="w-4 h-4 text-[#36B4FF]" />
              Registered Companies
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Companies configured here populate the Company selector in the top navigation bar.
            </p>
          </div>

          <form onSubmit={handleAddCompany} className="flex items-center gap-2">
            <input
              type="text"
              value={companyName}
              onChange={(e) => setCompanyName(e.target.value)}
              placeholder="Add company name..."
              className="px-3 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#36B4FF]"
            />
            <button
              type="submit"
              disabled={saving || !companyName.trim()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#293381] hover:bg-[#1F2664] text-white text-xs font-semibold transition disabled:opacity-50"
            >
              {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
              Add Company
            </button>
          </form>
        </div>

        {error && (
          <div className="text-xs text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 rounded-lg px-3 py-2">
            {error}
          </div>
        )}

        {loading ? (
          <div className="py-6 text-center text-xs text-slate-400 flex items-center justify-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin" /> Loading companies...
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-100 dark:border-slate-800 rounded-lg">
            {organizations.map((org) => (
              <div
                key={org.id}
                className="px-4 py-3 flex items-center justify-between text-xs"
              >
                <div>
                  <div className="font-semibold text-slate-900 dark:text-white">{org.name}</div>
                  <div className="text-[11px] text-slate-400 font-mono">{org.slug}</div>
                </div>
                <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 text-[10px] font-bold">
                  ACTIVE
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
