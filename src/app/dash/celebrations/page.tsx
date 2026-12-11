"use client";

import React, { useState, useEffect, useCallback, Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Cake,
  ArrowLeft,
  RefreshCw,
  CalendarDays,
  Sparkles,
  Loader2,
  Search,
} from "lucide-react";

interface BirthdayPerson {
  id: string;
  employeeCode: string;
  name: string;
  jobTitle: string;
  departmentName: string;
  dateOfBirth: string;
  daysUntil: number;
  displayDate: string;
}

function getInitials(name: string): string {
  const parts = String(name || "E").trim().split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return parts[0].slice(0, 2).toUpperCase();
}

function CelebrationsContent() {
  const searchParams = useSearchParams();
  const initialTab = searchParams.get("tab");
  const [tab, setTab] = useState<"all" | "today" | "upcoming">(
    initialTab === "today" || initialTab === "upcoming" ? initialTab : "all"
  );
  const [today, setToday] = useState<BirthdayPerson[]>([]);
  const [upcoming, setUpcoming] = useState<BirthdayPerson[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");

  const fetchCelebrations = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/payroll/api/dash/celebrations", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setToday(data.today || []);
        setUpcoming(data.upcoming || []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchCelebrations();
  }, [fetchCelebrations]);

  const q = search.trim().toLowerCase();
  const filteredToday = today.filter(
    (p) =>
      !q ||
      p.name.toLowerCase().includes(q) ||
      p.employeeCode.toLowerCase().includes(q) ||
      p.departmentName.toLowerCase().includes(q)
  );
  const filteredUpcoming = upcoming.filter(
    (p) =>
      !q ||
      p.name.toLowerCase().includes(q) ||
      p.employeeCode.toLowerCase().includes(q) ||
      p.departmentName.toLowerCase().includes(q)
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <Link
            href="/dash"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-[#293381] dark:hover:text-[#36B4FF] transition"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Dashboard</span>
          </Link>
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 flex items-center justify-center">
              <Cake className="w-5 h-5 text-amber-500" />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-bold text-[#293381] dark:text-white tracking-tight">
                Birthdays &amp; Celebrations
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Celebrate today&apos;s birthdays and see upcoming team birthdays in the next 30 days.
              </p>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={fetchCelebrations}
          disabled={loading}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-[#36B4FF] transition self-start sm:self-auto"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
          <span>Refresh</span>
        </button>
      </div>

      {/* Filter Tabs & Search */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="inline-flex items-center bg-slate-100 dark:bg-slate-800/80 p-1 rounded-xl self-start">
          {[
            { key: "all", label: `All (${today.length + upcoming.length})` },
            { key: "today", label: `Today (${today.length})` },
            { key: "upcoming", label: `Upcoming (${upcoming.length})` },
          ].map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setTab(item.key as any)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition ${
                tab === item.key
                  ? "bg-white dark:bg-slate-900 text-[#293381] dark:text-[#36B4FF] shadow-sm"
                  : "text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name or department..."
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 pl-9 pr-3 py-2 text-xs text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#36B4FF]/50 focus:border-[#36B4FF]"
          />
        </div>
      </div>

      {loading ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-12 flex items-center justify-center gap-2 text-xs text-slate-400">
          <Loader2 className="w-4 h-4 animate-spin text-[#36B4FF]" />
          <span>Loading birthdays...</span>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Today's Birthdays */}
          {(tab === "all" || tab === "today") && (
            <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-card space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-amber-500" />
                  <h2 className="text-sm font-bold text-[#293381] dark:text-white">
                    Today&apos;s Birthdays ({filteredToday.length})
                  </h2>
                </div>
              </div>

              {filteredToday.length === 0 ? (
                <p className="text-xs text-slate-400 py-4 text-center">
                  No birthdays today.
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {filteredToday.map((p) => (
                    <div
                      key={p.id}
                      className="flex items-center justify-between gap-3 p-3.5 rounded-xl border border-amber-200/80 dark:border-amber-800/50 bg-amber-50/40 dark:bg-amber-950/20"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-full bg-amber-500 text-white flex items-center justify-center text-xs font-bold flex-shrink-0">
                          {getInitials(p.name)}
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-[#293381] dark:text-white truncate">
                            {p.name}
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                            {p.jobTitle || p.departmentName || p.employeeCode}
                          </p>
                        </div>
                      </div>
                      <span className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-amber-100 dark:bg-amber-900/60 text-amber-700 dark:text-amber-300 flex-shrink-0">
                        🎂 Today
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* Upcoming Birthdays */}
          {(tab === "all" || tab === "upcoming") && (
            <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-card space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <CalendarDays className="w-4 h-4 text-[#36B4FF]" />
                  <h2 className="text-sm font-bold text-[#293381] dark:text-white">
                    Upcoming Birthdays — Next 30 Days ({filteredUpcoming.length})
                  </h2>
                </div>
              </div>

              {filteredUpcoming.length === 0 ? (
                <p className="text-xs text-slate-400 py-4 text-center">
                  No upcoming birthdays in the next 30 days.
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {filteredUpcoming.map((p) => (
                    <div
                      key={p.id}
                      className="flex items-center justify-between gap-3 p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-full bg-[#293381]/10 dark:bg-[#36B4FF]/20 text-[#293381] dark:text-[#36B4FF] flex items-center justify-center text-xs font-bold flex-shrink-0">
                          {getInitials(p.name)}
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-[#293381] dark:text-white truncate">
                            {p.name}
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                            {p.jobTitle || p.departmentName || p.employeeCode}
                          </p>
                        </div>
                      </div>
                      <div className="text-right flex-shrink-0">
                        <span className="inline-block text-[11px] font-semibold px-2 py-0.5 rounded-full bg-[#36B4FF]/15 text-[#293381] dark:text-[#36B4FF]">
                          {p.displayDate}
                        </span>
                        <p className="text-[10px] text-slate-400 mt-0.5">
                          {p.daysUntil === 1 ? "Tomorrow" : `In ${p.daysUntil} days`}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}
        </div>
      )}
    </div>
  );
}

export default function CelebrationsPage() {
  return (
    <Suspense
      fallback={
        <div className="p-8 flex items-center justify-center text-xs text-slate-400 gap-2">
          <Loader2 className="w-4 h-4 animate-spin text-[#36B4FF]" />
          <span>Loading celebrations...</span>
        </div>
      }
    >
      <CelebrationsContent />
    </Suspense>
  );
}
