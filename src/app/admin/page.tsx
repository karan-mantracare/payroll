"use client";

import React, { useEffect, useState } from "react";
import { useAuth } from "@/components/AuthGate";
import { QuickLinksGrid, QuickLinkItem } from "@/components/QuickLinksGrid";
import {
  Users,
  ShieldCheck,
  Building,
  CreditCard,
  CalendarCheck,
  TrendingUp,
  Clock,
  CalendarDays,
  CheckSquare,
  BarChart3,
  FileText,
  UserCheck,
  GraduationCap,
  KeyRound,
  Laptop,
} from "lucide-react";

const ADMIN_QUICK_LINKS: QuickLinkItem[] = [
  { name: "Employees", href: "/admin/employees", icon: Users },
  { name: "Attendance", href: "/admin/attendance", icon: CalendarCheck },
  { name: "Shifts", href: "/admin/shifts", icon: Clock },
  { name: "Payroll", href: "/admin/payroll", icon: CreditCard },
  { name: "Leave & Holiday", href: "/admin/leaves", icon: CalendarDays },
  { name: "Approvals", href: "/admin/approvals", icon: CheckSquare },
  { name: "Lifecycle", href: "/admin/lifecycle", icon: UserCheck },
  { name: "Training", href: "/admin/training", icon: GraduationCap },
  { name: "Forms", href: "/admin/forms", icon: FileText },
  { name: "Reports", href: "/admin/reports", icon: BarChart3 },
  { name: "Access & Roles", href: "/admin/access", icon: KeyRound },
  { name: "Asset Management", href: "/admin/it/management", icon: Laptop },
];

export default function AdminDashboardPage() {
  const { user } = useAuth();
  const [employeeCount, setEmployeeCount] = useState<number | null>(null);

  useEffect(() => {
    fetch("/payroll/api/employees")
      .then((res) => res.json())
      .then((data) => {
        if (data.total !== undefined) setEmployeeCount(data.total);
        else if (data.count !== undefined) setEmployeeCount(data.count);
      })
      .catch(() => {});
  }, []);

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-[#293381]/5 via-white to-[#36B4FF]/10 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-card">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-[#293381] text-white shadow-sm border border-[#293381] dark:bg-[#36B4FF] dark:text-[#293381] mb-2">
              <ShieldCheck className="w-3.5 h-3.5 text-[#36B4FF] dark:text-[#293381]" /> Enterprise HRMS Environment
            </div>
            <h1 className="text-2xl font-bold text-[#293381] dark:text-white tracking-tight">
              Admin & HRMS Command Center
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              Active identity: <span className="text-[#293381] dark:text-white font-semibold">{user?.name}</span> ({user?.email})
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs font-mono text-slate-500 bg-white dark:bg-slate-900 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm">
            <span>Scope:</span>
            <span className="font-bold text-[#293381] dark:text-[#36B4FF]">{user?.widestScope || "ORGANIZATION"}</span>
          </div>
        </div>
      </div>

      {/* Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { title: "Scoped Employees", value: employeeCount !== null ? employeeCount : "7", change: "Enforced via Turso DAL", icon: Users, color: "text-[#293381]" },
          { title: "Active Departments", value: "3", change: "Engineering, HR, Finance", icon: Building, color: "text-[#36B4FF]" },
          { title: "Today Attendance", value: "98.4%", change: "On Track", icon: CalendarCheck, color: "text-emerald-600" },
          { title: "Workforce Growth", value: "+14.2%", change: "Current Quarter", icon: TrendingUp, color: "text-[#293381]" },
        ].map((m) => (
          <div key={m.title} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-card space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500">{m.title}</span>
              <div className="w-8 h-8 rounded-lg bg-slate-50 dark:bg-slate-800 flex items-center justify-center">
                <m.icon className={`w-4 h-4 ${m.color}`} />
              </div>
            </div>
            <div className="text-2xl font-bold text-[#293381] dark:text-white">{m.value}</div>
            <div className="text-[11px] text-slate-400">{m.change}</div>
          </div>
        ))}
      </div>

      {/* Quick Links Navigation Grid */}
      <QuickLinksGrid
        title="Quick Links"
        subtitle="Fast navigation to administrative modules"
        links={ADMIN_QUICK_LINKS}
        columns={6}
      />
    </div>
  );
}
