"use client";

import React, { useState, useEffect, useCallback } from "react";
import { useAuth } from "@/components/AuthGate";
import { QuickLinksGrid, QuickLinkItem } from "@/components/QuickLinksGrid";
import { CompanyFeed } from "@/components/CompanyFeed";
import Link from "next/link";
import {
  CalendarCheck2,
  CalendarDays,
  CreditCard,
  GraduationCap,
  Inbox,
  Users,
  MapPin,
  Fingerprint,
  CheckCircle2,
  AlertCircle,
  LogIn,
  LogOut,
  Calendar as CalendarIcon,
  ShieldCheck,
  ChevronRight,
  Loader2,
  Clock,
  UserCircle,
  CheckSquare,
  Bell,
  Cake,
} from "lucide-react";

const QUICK_LINKS: QuickLinkItem[] = [
  { name: "Attendance", href: "/dash/attendance", icon: CalendarCheck2 },
  { name: "My Shifts", href: "/dash/shifts", icon: Clock },
  { name: "Payroll", href: "/dash/payroll", icon: CreditCard },
  { name: "Leaves", href: "/dash/leaves", icon: CalendarDays },
  { name: "Training", href: "/dash/training", icon: GraduationCap },
  { name: "Requests", href: "/dash/requests", icon: Inbox },
  { name: "Approvals", href: "/dash/approvals", icon: CheckSquare },
  { name: "My Team", href: "/dash/team", icon: Users },
  { name: "Notifications", href: "/dash/notifications", icon: Bell },
  { name: "My Profile", href: "/dash/profile", icon: UserCircle },
];

export default function EmployeeDashboardPage() {
  const { user } = useAuth();

  // Live Digital Clock & Date
  const [currentTime, setCurrentTime] = useState<Date | null>(null);

  useEffect(() => {
    setCurrentTime(new Date());
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  // Real-time Punch Status & Loading
  const [punchStatus, setPunchStatus] = useState<any>(null);
  const [punchLoading, setPunchLoading] = useState(false);
  const [punchMessage, setPunchMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // Fetch Attendance Status
  const fetchPunchStatus = useCallback(async () => {
    try {
      const res = await fetch("/payroll/api/attendance/status");
      if (res.ok) {
        const data = await res.json();
        setPunchStatus(data.status);
      }
    } catch {
      // Graceful fallback
    }
  }, []);

  useEffect(() => {
    fetchPunchStatus();
  }, [fetchPunchStatus]);

  // Handle Punch In / Punch Out
  const handlePunchAction = async () => {
    try {
      setPunchLoading(true);
      setPunchMessage(null);

      const isPunchingOut = Boolean(punchStatus?.isCheckedIn);
      const endpoint = isPunchingOut
        ? "/payroll/api/attendance/check-out"
        : "/payroll/api/attendance/check-in";

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ source: "WEB" }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "Punch action could not be recorded.");
      }

      setPunchMessage({
        type: "success",
        text: isPunchingOut
          ? "Punch out recorded successfully! Have a great evening."
          : "Punch in recorded successfully! Have a productive day.",
      });

      await fetchPunchStatus();
    } catch (err: any) {
      setPunchMessage({
        type: "error",
        text: err.message || "Failed to process punch action.",
      });
    } finally {
      setPunchLoading(false);
    }
  };

  // Helper formatters
  const formatTime = (iso?: string | null) => {
    if (!iso) return "--:--";
    try {
      return new Date(iso).toLocaleTimeString("en-GB", {
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
        timeZone: "Asia/Kolkata",
      });
    } catch {
      return "--:--";
    }
  };

  const [todayBirthdays, setTodayBirthdays] = useState<
    Array<{ id: string; name: string; displayDate: string; daysUntil: number; jobTitle?: string }>
  >([]);
  const [upcomingBirthdays, setUpcomingBirthdays] = useState<
    Array<{ id: string; name: string; displayDate: string; daysUntil: number; jobTitle?: string }>
  >([]);

  useEffect(() => {
    fetch("/payroll/api/dash/celebrations", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data) {
          setTodayBirthdays(data.today || []);
          setUpcomingBirthdays(data.upcoming || []);
        }
      })
      .catch(() => {});
  }, []);

  return (
    <div className="space-y-4">
      {/* Row 1: 25% Welcome Banner | 75% Quick Metrics */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <div className="lg:col-span-3 w-full">
          {/* Welcome Banner */}
          <div className="h-full flex flex-col justify-center bg-gradient-to-r from-[#293381]/5 via-white to-[#36B4FF]/10 border border-slate-200 dark:border-slate-800 rounded-2xl px-4 py-3 shadow-card">
            <div>
              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Welcome,
              </p>
              <h1 className="text-lg sm:text-xl font-bold text-[#293381] dark:text-white tracking-tight">
                {user?.name}
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Employee Code:{" "}
                <span className="font-mono text-[#293381] dark:text-[#36B4FF] font-semibold">
                  {user?.employeeId || "EMP"}
                </span>
              </p>
              <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400 mt-0.5">
                Scope:{" "}
                <span className="font-bold text-[#293381] dark:text-[#36B4FF]">
                  {user?.widestScope || "SELF"}
                </span>
              </p>
            </div>
          </div>
        </div>

        {/* Quick Metrics: 3 tiles spanning 75% */}
        <div className="lg:col-span-9 w-full grid grid-cols-3 gap-2.5 sm:gap-4">
          {[
            {
              mobileTitle: "Attendance",
              title: "Monthly Attendance",
              value: "100%",
              note: "0 Late Marks",
              icon: CalendarCheck2,
              color: "text-[#36B4FF]",
            },
            {
              mobileTitle: "Leaves",
              title: "Leave Balance",
              value: "18 Days",
              note: "12 Privilege, 6 Casual",
              icon: CalendarDays,
              color: "text-[#293381]",
            },
            {
              mobileTitle: "Payslip",
              title: "Latest Payslip",
              value: "Oct 2026",
              note: "Disbursed On Time",
              icon: CreditCard,
              color: "text-[#36B4FF]",
            },
          ].map((m) => (
            <div
              key={m.title}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-3.5 py-3 shadow-card flex flex-col justify-between space-y-1"
            >
              <div className="flex items-center justify-between">
                <span className="text-[11px] sm:text-xs font-semibold text-slate-500">
                  <span className="sm:hidden">{m.mobileTitle}</span>
                  <span className="hidden sm:inline">{m.title}</span>
                </span>
                <div className="w-6 h-6 sm:w-8 sm:h-8 rounded-lg bg-slate-50 dark:bg-slate-800 flex items-center justify-center flex-shrink-0">
                  <m.icon className={`w-3.5 h-3.5 sm:w-4 sm:h-4 ${m.color}`} />
                </div>
              </div>
              <div className="text-base sm:text-2xl font-bold text-[#293381] dark:text-white">{m.value}</div>
              <div className="text-[9px] sm:text-[11px] text-slate-400 truncate">{m.note}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Row 2: 25% Punch Now | 50% Team Feed | 25% Quick Links */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* LEFT COLUMN: 25% (lg:col-span-3) -> Punch Now Widget */}
        <div className="lg:col-span-3 space-y-3 w-full">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
              <h2 className="text-sm font-bold uppercase tracking-wider text-[#293381] dark:text-slate-300">
                Punch Now
              </h2>
            </div>
            <span
              className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${
                punchStatus?.isCheckedIn
                  ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800"
                  : punchStatus?.isCheckedOut
                  ? "bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-400 border-blue-200 dark:border-blue-800"
                  : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700"
              }`}
            >
              {punchStatus?.isCheckedIn
                ? "Punched In"
                : punchStatus?.isCheckedOut
                ? "Completed"
                : "Not Punched"}
            </span>
          </div>

          {/* Widget Card: Elevated with prominent drop shadow and accent border */}
          <div className="bg-white dark:bg-slate-900 border-2 border-slate-200/90 dark:border-slate-700/80 rounded-2xl p-5 shadow-2xl shadow-[#293381]/15 dark:shadow-black/70 ring-1 ring-slate-900/5 space-y-4 relative overflow-hidden transition-all duration-200 hover:shadow-[0_20px_50px_rgba(41,51,129,0.22)]">
            {/* Top accent highlight bar */}
            <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-[#293381] via-[#36B4FF] to-[#293381]" />

            {/* Top decorative gradient glow */}
            <div className="absolute top-0 right-0 w-36 h-36 bg-[#36B4FF]/15 rounded-full blur-2xl -mr-10 -mt-10 pointer-events-none" />

            {/* Live Clock Display */}
            <div className="pt-1">
              <div className="text-2xl sm:text-3xl font-mono font-bold text-[#293381] dark:text-white tracking-tight">
                {currentTime
                  ? currentTime.toLocaleTimeString([], {
                      hour: "2-digit",
                      minute: "2-digit",
                      second: "2-digit",
                    })
                  : "--:--:--"}
              </div>
              <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 mt-1 font-medium">
                <CalendarIcon className="w-3.5 h-3.5 text-slate-400" />
                <span>
                  {currentTime
                    ? currentTime.toLocaleDateString(undefined, {
                        weekday: "short",
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                      })
                    : "--"}
                </span>
              </div>
            </div>

            {/* Location Display */}
            <div className="p-3 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-200 dark:border-slate-700/60 space-y-1">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200">
                <MapPin className="w-3.5 h-3.5 text-rose-500 flex-shrink-0" />
                <span>Delhi HQ — Main Campus</span>
              </div>
              <div className="flex items-center justify-between text-[10px] text-slate-500 dark:text-slate-400 pl-5">
                <span>Office Wi-Fi • Geofence OK</span>
                <span className="text-emerald-600 dark:text-emerald-400 font-medium">Verified</span>
              </div>
            </div>

            {/* Punch In / Out Timestamp Info */}
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="p-2 bg-slate-50 dark:bg-slate-800/40 rounded-lg border border-slate-100 dark:border-slate-800">
                <span className="text-[10px] text-slate-400 uppercase font-semibold block">In</span>
                <span className="font-mono font-bold text-[#293381] dark:text-white">
                  {formatTime(punchStatus?.checkInTimeUtc)}
                </span>
              </div>
              <div className="p-2 bg-slate-50 dark:bg-slate-800/40 rounded-lg border border-slate-100 dark:border-slate-800">
                <span className="text-[10px] text-slate-400 uppercase font-semibold block">Out</span>
                <span className="font-mono font-bold text-[#293381] dark:text-white">
                  {formatTime(punchStatus?.checkOutTimeUtc)}
                </span>
              </div>
            </div>

            {/* Notification alert if any */}
            {punchMessage && (
              <div
                className={`p-2.5 rounded-lg text-xs flex items-start gap-2 ${
                  punchMessage.type === "success"
                    ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800"
                    : "bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-300 border border-rose-200 dark:border-rose-800"
                }`}
              >
                {punchMessage.type === "success" ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 flex-shrink-0 mt-0.5" />
                ) : (
                  <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 flex-shrink-0 mt-0.5" />
                )}
                <span>{punchMessage.text}</span>
              </div>
            )}

            {/* Punch Now Action Button */}
            <div>
              {punchStatus?.isCheckedIn ? (
                <button
                  type="button"
                  onClick={handlePunchAction}
                  disabled={punchLoading}
                  className="w-full py-2.5 px-3 bg-amber-600 hover:bg-amber-700 active:scale-[0.98] text-white font-semibold text-xs rounded-xl shadow-md hover:shadow-lg transition flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  {punchLoading ? (
                    <Loader2 className="w-4 h-4 animate-spin text-white" />
                  ) : (
                    <LogOut className="w-4 h-4 text-white" />
                  )}
                  <span>{punchLoading ? "Recording..." : "Punch Out"}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handlePunchAction}
                  disabled={punchLoading || punchStatus?.isCheckedOut}
                  className="w-full py-2.5 px-3 bg-[#293381] hover:bg-[#1F2664] active:scale-[0.98] text-white font-semibold text-xs rounded-xl shadow-md hover:shadow-lg transition flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  {punchLoading ? (
                    <Loader2 className="w-4 h-4 animate-spin text-[#36B4FF]" />
                  ) : (
                    <Fingerprint className="w-4 h-4 text-[#36B4FF]" />
                  )}
                  <span>
                    {punchLoading
                      ? "Recording..."
                      : punchStatus?.isCheckedOut
                      ? "Day Completed"
                      : "Punch In Now"}
                  </span>
                </button>
              )}
            </div>

            {/* Footer Quick Link to full timesheet */}
            <div className="pt-1 text-center">
              <Link
                href="/dash/attendance"
                className="text-[11px] font-semibold text-[#293381] dark:text-[#36B4FF] hover:underline inline-flex items-center gap-1"
              >
                <span>View Full Attendance Timesheet</span>
                <ChevronRight className="w-3 h-3" />
              </Link>
            </div>
          </div>

          {/* Celebration Section below Punch Now */}
          <div className="pt-2 space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Cake className="w-4 h-4 text-amber-500" />
                <h2 className="text-sm font-bold uppercase tracking-wider text-[#293381] dark:text-slate-300">
                  Celebrations
                </h2>
              </div>
              <Link
                href="/dash/celebrations"
                className="text-[11px] font-semibold text-[#293381] dark:text-[#36B4FF] hover:underline"
              >
                View All
              </Link>
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-card space-y-3.5">
              <div className="flex items-center gap-1.5 text-xs font-bold text-[#293381] dark:text-white">
                <span>🎂</span>
                <span>Birthday</span>
              </div>

              {/* Today */}
              <div className="space-y-1.5">
                <p className="text-[11px] font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                  Today
                </p>
                {todayBirthdays.length === 0 ? (
                  <p className="text-xs text-slate-400">No birthdays today</p>
                ) : (
                  <div className="space-y-1.5">
                    {todayBirthdays.slice(0, 2).map((p) => (
                      <div
                        key={p.id}
                        className="flex items-center justify-between gap-2 text-xs bg-amber-50/60 dark:bg-amber-950/20 border border-amber-200/70 dark:border-amber-800/40 rounded-lg px-2.5 py-1.5"
                      >
                        <span className="font-semibold text-[#293381] dark:text-white truncate">
                          {p.name}
                        </span>
                        <span className="text-[10px] font-semibold text-amber-600 dark:text-amber-400 flex-shrink-0">
                          Today
                        </span>
                      </div>
                    ))}
                    {todayBirthdays.length > 2 && (
                      <Link
                        href="/dash/celebrations?tab=today"
                        className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-[#293381] dark:text-[#36B4FF] hover:underline"
                      >
                        <span>View More</span>
                        <ChevronRight className="w-3 h-3" />
                      </Link>
                    )}
                  </div>
                )}
              </div>

              {/* Upcoming */}
              <div className="space-y-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Upcoming
                </p>
                {upcomingBirthdays.length === 0 ? (
                  <p className="text-xs text-slate-400">No upcoming birthdays</p>
                ) : (
                  <div className="space-y-1.5">
                    {upcomingBirthdays.slice(0, 2).map((p) => (
                      <div
                        key={p.id}
                        className="flex items-center justify-between gap-2 text-xs bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-700/60 rounded-lg px-2.5 py-1.5"
                      >
                        <span className="font-semibold text-slate-700 dark:text-slate-200 truncate">
                          {p.name}
                        </span>
                        <span className="text-[10px] font-semibold text-[#293381] dark:text-[#36B4FF] flex-shrink-0">
                          {p.displayDate}
                        </span>
                      </div>
                    ))}
                    {upcomingBirthdays.length > 2 && (
                      <Link
                        href="/dash/celebrations?tab=upcoming"
                        className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-[#293381] dark:text-[#36B4FF] hover:underline"
                      >
                        <span>View More</span>
                        <ChevronRight className="w-3 h-3" />
                      </Link>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* CENTER COLUMN: 50% (lg:col-span-6) -> Team Feed */}
        <div className="lg:col-span-6 w-full relative min-h-[480px]">
          <div className="lg:absolute lg:inset-0 flex flex-col">
            {/* Team Feed Section */}
            <CompanyFeed
              currentUserId={user?.id || user?.employeeId}
              currentUserName={user?.name}
              isAdmin={
                user?.widestScope === "ORGANIZATION" ||
                user?.roles?.includes("ADMIN") ||
                user?.roles?.includes("SUPER_ADMIN")
              }
            />
          </div>
        </div>

        {/* RIGHT COLUMN: 25% (lg:col-span-3) -> Quick Links (2-column grid) */}
        <div className="lg:col-span-3 w-full">
          <QuickLinksGrid
            title="Quick Links"
            subtitle="Fast navigation to employee self-service modules"
            links={QUICK_LINKS}
            columns={2}
          />
        </div>
      </div>
    </div>
  );
}
