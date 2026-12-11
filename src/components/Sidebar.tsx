"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "./AuthGate";
import { useSidebar } from "./SidebarContext";
import { useNotifications } from "./NotificationsContext";
import { BrandLogo } from "./BrandLogo";
import {
  LayoutDashboard,
  Users,
  GitFork,
  CalendarCheck2,
  Clock,
  CalendarDays,
  GraduationCap,
  CreditCard,
  CheckSquare,
  BarChart3,
  Sliders,
  ShieldAlert,
  User,
  Users2,
  Inbox,
  Bell,
  PanelLeftClose,
  PanelLeftOpen,
  X,
  Calculator,
  FileText,
  ChevronDown,
  Monitor,
  ClipboardList,
  Laptop,
  Boxes,
  Receipt,
} from "lucide-react";

interface NavItem {
  name: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  permission?: string;
  badge?: string;
}

interface NavCategory {
  id: string;
  label: string;
  items: NavItem[];
}

const ADMIN_DASHBOARD_ITEM: NavItem = {
  name: "Dashboard",
  href: "/admin",
  icon: LayoutDashboard,
};

const ADMIN_CATEGORIES: NavCategory[] = [
  {
    id: "people_hr",
    label: "People & HR",
    items: [
      { name: "Employee Management", href: "/admin/employees", icon: Users },
      { name: "Employee Lifecycle", href: "/admin/lifecycle", icon: GitFork },
      { name: "Training Management", href: "/admin/training", icon: GraduationCap },
    ],
  },
  {
    id: "time_attendance",
    label: "Time & Attendance",
    items: [
      { name: "Attendance Management", href: "/admin/attendance", icon: CalendarCheck2 },
      { name: "Shift Management", href: "/admin/shifts", icon: Clock },
      { name: "Leave & Holidays", href: "/admin/leaves", icon: CalendarDays },
    ],
  },
  {
    id: "payroll_finance",
    label: "Payroll & Finance",
    items: [
      { name: "Payroll Management", href: "/admin/payroll", icon: CreditCard, badge: "Confidential" },
      { name: "Calculation Rules", href: "/admin/calculation-rules", icon: Calculator },
    ],
  },
  {
    id: "operations_analytics",
    label: "Operations & Analytics",
    items: [
      { name: "Approvals & Requests", href: "/admin/approvals", icon: CheckSquare },
      { name: "Notifications", href: "/admin/notifications", icon: Bell },
      { name: "Reports & Analytics", href: "/admin/reports", icon: BarChart3 },
    ],
  },
  {
    id: "it",
    label: "IT",
    items: [
      { name: "Asset Requests", href: "/admin/it/requests", icon: ClipboardList },
      { name: "Asset Management", href: "/admin/it/management", icon: Laptop },
      { name: "Asset Inventory", href: "/admin/it/inventory", icon: Boxes },
    ],
  },
  {
    id: "org_system",
    label: "Organization & System",
    items: [
      { name: "Org Settings", href: "/admin/settings", icon: Sliders },
      { name: "Forms", href: "/admin/forms", icon: FileText },
      { name: "Access & Admin", href: "/admin/access", icon: ShieldAlert },
    ],
  },
];

const DASH_DASHBOARD_ITEM: NavItem = {
  name: "My Dashboard",
  href: "/dash",
  icon: LayoutDashboard,
};

const DASH_CATEGORIES: NavCategory[] = [
  {
    id: "my_workspace",
    label: "My Workspace",
    items: [
      { name: "My Profile", href: "/dash/profile", icon: User },
      { name: "Onboarding & JML", href: "/dash/onboarding", icon: GitFork },
      { name: "My Training", href: "/dash/training", icon: GraduationCap },
    ],
  },
  {
    id: "time_pay",
    label: "Time & Pay",
    items: [
      { name: "My Attendance", href: "/dash/attendance", icon: CalendarCheck2 },
      { name: "My Shifts", href: "/dash/shifts", icon: Clock },
      { name: "My Leaves", href: "/dash/leaves", icon: CalendarDays },
      { name: "My Payroll", href: "/dash/payroll", icon: CreditCard },
    ],
  },
  {
    id: "requests_alerts",
    label: "Requests & Alerts",
    items: [
      { name: "My Requests", href: "/dash/requests", icon: Inbox },
      { name: "My Expenses", href: "/dash/expenses", icon: Receipt },
      { name: "Assets History", href: "/dash/assets", icon: Laptop },
      { name: "Notifications", href: "/dash/notifications", icon: Bell },
    ],
  },
  {
    id: "manager_tools",
    label: "Manager Tools",
    items: [
      {
        name: "My Team",
        href: "/dash/team",
        icon: Users2,
        permission: "dash.team.view",
        badge: "Manager",
      },
      {
        name: "Team Approvals",
        href: "/dash/approvals",
        icon: CheckSquare,
        permission: "dash.team_approvals.manage",
        badge: "Manager",
      },
    ],
  },
];

interface SidebarProps {
  type: "admin" | "dash";
  isOpen?: boolean;
  onClose?: () => void;
}

export function Sidebar({ type, isOpen, onClose }: SidebarProps) {
  const pathname = usePathname();
  const { hasPermission } = useAuth();
  const { isCollapsed, toggleCollapsed } = useSidebar();
  const { unreadCount } = useNotifications();
  const [pendingItRequests, setPendingItRequests] = useState(0);
  const [pendingApprovals, setPendingApprovals] = useState(0);
  const [openCategories, setOpenCategories] = useState<Record<string, boolean>>({});

  const fetchPendingItRequests = useCallback(async () => {
    if (type !== "admin") return;
    try {
      const orgId =
        typeof window !== "undefined"
          ? window.localStorage.getItem("payroll_selected_company_id") || ""
          : "";
      const params = new URLSearchParams({ countOnly: "1" });
      if (orgId) params.set("organizationId", orgId);

      const [itRes, expRes, profRes] = await Promise.all([
        fetch(`/payroll/api/it/requests?${params.toString()}`),
        fetch(`/payroll/api/expenses?${params.toString()}`),
        fetch(`/payroll/api/profile/change-requests?scope=all`),
      ]);

      if (itRes.ok) {
        const data = await itRes.json();
        setPendingItRequests(Number(data.pendingCount ?? 0));
      }
      let totalApprovals = 0;
      if (expRes.ok) {
        const expData = await expRes.json();
        totalApprovals += Number(expData.pendingCount ?? 0);
      }
      if (profRes.ok) {
        const profData = await profRes.json();
        if (Array.isArray(profData.requests)) {
          totalApprovals += profData.requests.filter((r: any) => r.status === "PENDING").length;
        }
      }
      setPendingApprovals(totalApprovals);
    } catch {}
  }, [type]);

  useEffect(() => {
    fetchPendingItRequests();
    const onUpdated = () => fetchPendingItRequests();
    window.addEventListener("payroll:it-requests-updated", onUpdated);
    window.addEventListener("payroll:approvals-updated", onUpdated);
    return () => {
      window.removeEventListener("payroll:it-requests-updated", onUpdated);
      window.removeEventListener("payroll:approvals-updated", onUpdated);
    };
  }, [fetchPendingItRequests, pathname]);

  const toggleCategory = (catId: string) => {
    setOpenCategories((prev) => ({ ...prev, [catId]: !prev[catId] }));
  };

  const dashboardItem = type === "admin" ? ADMIN_DASHBOARD_ITEM : DASH_DASHBOARD_ITEM;
  const rawCategories = type === "admin" ? ADMIN_CATEGORIES : DASH_CATEGORIES;

  const visibleCategories = rawCategories
    .map((cat) => ({
      ...cat,
      items: cat.items.filter((item) => !item.permission || hasPermission(item.permission)),
    }))
    .filter((cat) => cat.items.length > 0);

  const visibleItems: NavItem[] = [
    dashboardItem,
    ...visibleCategories.flatMap((c) => c.items),
  ];

  const renderExpandedItem = (item: NavItem, closeOnClick = false) => {
    const isActive =
      item.href === "/admin" || item.href === "/dash"
        ? pathname === item.href
        : pathname.startsWith(item.href);

    const Icon = item.icon;
    const isNotificationsItem = item.href.endsWith("/notifications");
    const isItRequestsItem = item.href === "/admin/it/requests";
    const isApprovalsItem = item.href === "/admin/approvals";
    const hasUnreadNotifications = isNotificationsItem && unreadCount > 0;
    const hasPendingItRequests = isItRequestsItem && pendingItRequests > 0;
    const hasPendingApprovals = isApprovalsItem && pendingApprovals > 0;
    const hasAlertBadge = hasUnreadNotifications || hasPendingItRequests || hasPendingApprovals;
    const alertCount = hasUnreadNotifications
      ? unreadCount
      : hasPendingItRequests
      ? pendingItRequests
      : pendingApprovals;
    const badgeText = hasAlertBadge
      ? alertCount > 99
        ? "99+"
        : String(alertCount)
      : item.badge;

    return (
      <Link
        key={item.href}
        href={item.href}
        prefetch={false}
        onClick={closeOnClick ? onClose : undefined}
        data-testid={isNotificationsItem ? "sidebar-notifications-link" : undefined}
        className={`flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold transition-all ${
          isActive
            ? "bg-[#293381] text-white shadow-sm shadow-[#293381]/20"
            : "text-[#293381] dark:text-slate-300 hover:bg-[#EBF7FF] dark:hover:bg-slate-800/80 hover:text-[#293381]"
        }`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <Icon
            className={`w-4 h-4 shrink-0 ${
              isActive ? "text-white" : "text-[#293381] dark:text-slate-300"
            }`}
          />
          <span className="truncate">{item.name}</span>
        </div>
        {badgeText && (
          <span
            data-testid={isNotificationsItem ? "sidebar-notifications-unread-badge" : undefined}
            className={`text-[9px] px-1.5 py-0.5 rounded font-mono font-bold shrink-0 ml-1.5 uppercase ${
              hasAlertBadge
                ? "bg-rose-500 text-white rounded-full min-w-[18px] text-center"
                : isActive
                  ? "bg-white/20 text-white"
                  : "bg-[#36B4FF]/15 text-[#293381] dark:text-[#36B4FF] border border-[#36B4FF]/30"
            }`}
          >
            {badgeText}
          </span>
        )}
      </Link>
    );
  };

  const renderCategorizedNav = (closeOnClick = false) => (
    <div className="space-y-1.5">
      {renderExpandedItem(dashboardItem, closeOnClick)}

      <div className="pt-1 space-y-1">
        {visibleCategories.map((cat) => {
          const isOpenCat = Boolean(openCategories[cat.id]);
          const hasUnreadInCat =
            (unreadCount > 0 && cat.items.some((i) => i.href.endsWith("/notifications"))) ||
            (pendingItRequests > 0 && cat.items.some((i) => i.href === "/admin/it/requests")) ||
            (pendingApprovals > 0 && cat.items.some((i) => i.href === "/admin/approvals"));

          return (
            <div key={cat.id} className="space-y-0.5">
              <button
                type="button"
                onClick={() => toggleCategory(cat.id)}
                className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 hover:bg-slate-100/80 dark:hover:bg-slate-800/60 hover:text-[#293381] dark:hover:text-[#36B4FF] transition"
                aria-expanded={isOpenCat}
              >
                <span className="flex items-center gap-2 truncate">
                  <span className="truncate">{cat.label}</span>
                  {hasUnreadInCat && !isOpenCat && (
                    <span className="w-2 h-2 rounded-full bg-rose-500 shrink-0" />
                  )}
                </span>
                <ChevronDown
                  className={`w-3.5 h-3.5 shrink-0 text-slate-400 transition-transform duration-150 ${
                    isOpenCat ? "rotate-180 text-[#293381] dark:text-[#36B4FF]" : ""
                  }`}
                />
              </button>

              {isOpenCat && (
                <div className="pl-2 space-y-0.5 border-l border-slate-200 dark:border-slate-800 ml-3">
                  {cat.items.map((item) => renderExpandedItem(item, closeOnClick))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );

  // Desktop sidebar content
  const desktopSidebar = (
    <aside
      className={`border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 h-screen max-h-screen flex flex-col transition-all duration-200 ease-in-out select-none shrink-0 ${
        isCollapsed ? "w-[70px] px-2 py-3" : "w-64 px-3 py-3"
      }`}
    >
      {/* Sidebar Header */}
      <div
        className={`flex items-center pb-3 border-b border-slate-100 dark:border-slate-800 shrink-0 ${
          isCollapsed ? "flex-col gap-2 justify-center" : "justify-between px-1"
        }`}
      >
        <Link href={type === "admin" ? "/admin" : "/dash"} className="flex items-center">
          <BrandLogo size="md" compact={isCollapsed} />
        </Link>

        <button
          onClick={toggleCollapsed}
          className="p-1.5 rounded-lg text-[#293381] dark:text-slate-300 hover:bg-[#EBF7FF] dark:hover:bg-slate-800 transition focus:outline-none focus:ring-2 focus:ring-[#36B4FF]"
          aria-label={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
          title={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          {isCollapsed ? (
            <PanelLeftOpen className="w-4 h-4" />
          ) : (
            <PanelLeftClose className="w-4 h-4" />
          )}
        </button>
      </div>

      {/* Module Section Label */}
      {!isCollapsed && (
        <div className="px-2 pt-3 pb-2 text-[10px] font-bold uppercase tracking-wider text-[#293381] dark:text-[#36B4FF] shrink-0">
          {type === "admin"
            ? `Admin Modules (${visibleItems.length})`
            : `Employee Modules (${visibleItems.length})`}
        </div>
      )}

      {/* Navigation List */}
      <nav
        className={`flex-1 min-h-0 overflow-y-auto space-y-1 pt-2 pr-0.5 custom-scrollbar ${
          isCollapsed ? "flex flex-col items-center" : ""
        }`}
      >
        {isCollapsed ? (
          visibleItems.map((item) => {
            const isActive =
              item.href === "/admin" || item.href === "/dash"
                ? pathname === item.href
                : pathname.startsWith(item.href);

            const Icon = item.icon;
            const isNotificationsItem = item.href.endsWith("/notifications");
            const isItRequestsItem = item.href === "/admin/it/requests";
            const isApprovalsItem = item.href === "/admin/approvals";
            const hasUnreadNotifications = isNotificationsItem && unreadCount > 0;
            const hasPendingItRequests = isItRequestsItem && pendingItRequests > 0;
            const hasPendingApprovals = isApprovalsItem && pendingApprovals > 0;
            const hasAlertBadge = hasUnreadNotifications || hasPendingItRequests || hasPendingApprovals;
            const alertCount = hasUnreadNotifications
              ? unreadCount
              : hasPendingItRequests
              ? pendingItRequests
              : pendingApprovals;
            const badgeText = hasAlertBadge
              ? alertCount > 99
                ? "99+"
                : String(alertCount)
              : item.badge;

            return (
              <div key={item.href} className="relative group flex items-center justify-center my-0.5">
                <Link
                  href={item.href}
                  prefetch={false}
                  className={`relative w-10 h-10 rounded-xl flex items-center justify-center transition-all ${
                    isActive
                      ? "bg-[#293381] text-white shadow-sm shadow-[#293381]/25"
                      : "text-[#293381] dark:text-slate-300 hover:bg-[#EBF7FF] dark:hover:bg-slate-800 hover:text-[#293381]"
                  }`}
                  aria-label={item.name}
                >
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      isActive ? "text-white" : "text-[#293381] dark:text-slate-300"
                    }`}
                  />
                  {hasAlertBadge && (
                    <span
                      className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-rose-500 ring-2 ring-white dark:ring-slate-900"
                      aria-hidden="true"
                    />
                  )}
                </Link>

                {/* Floating Tooltip */}
                <div
                  role="tooltip"
                  className="absolute left-full ml-3 px-2.5 py-1.5 bg-[#293381] text-white text-xs font-semibold rounded-lg shadow-xl whitespace-nowrap opacity-0 pointer-events-none group-hover:opacity-100 group-hover:pointer-events-auto transition-opacity duration-150 z-50 flex items-center gap-2 border border-slate-700/30"
                >
                  <span>{item.name}</span>
                  {badgeText && (
                    <span
                      className={`text-[9px] px-1.5 py-0.5 rounded font-mono font-bold ${
                        hasUnreadNotifications
                          ? "bg-rose-500 text-white"
                          : "bg-[#36B4FF] text-[#293381]"
                      }`}
                    >
                      {badgeText}
                    </span>
                  )}
                  <div className="absolute top-1/2 -left-1 -translate-y-1/2 border-4 border-transparent border-r-[#293381]" />
                </div>
              </div>
            );
          })
        ) : (
          renderCategorizedNav(false)
        )}
      </nav>
    </aside>
  );

  // Mobile Drawer (Always fully expanded for mobile touch usability)
  const mobileDrawer = (
    <div className="fixed inset-0 z-50 md:hidden">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/50 backdrop-blur-sm transition-opacity"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Slide-over Panel */}
      <div className="fixed inset-y-0 left-0 w-64 bg-white dark:bg-slate-900 shadow-2xl flex flex-col p-4 border-r border-slate-200 dark:border-slate-800 z-50">
        <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800">
          <BrandLogo size="md" />
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#293381] hover:bg-[#EBF7FF] dark:text-slate-300 dark:hover:bg-slate-800 transition"
            aria-label="Close navigation menu"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-2 pt-3 pb-2 text-[10px] font-bold uppercase tracking-wider text-[#293381] dark:text-[#36B4FF]">
          {type === "admin"
            ? `Admin Modules (${visibleItems.length})`
            : `Employee Modules (${visibleItems.length})`}
        </div>

        <nav className="flex-1 min-h-0 overflow-y-auto space-y-1 pt-2 pr-0.5 custom-scrollbar">
          {renderCategorizedNav(true)}
        </nav>
      </div>
    </div>
  );

  return (
    <>
      <div className="hidden md:block sticky top-0 h-screen shrink-0 z-30">{desktopSidebar}</div>
      {isOpen && mobileDrawer}
    </>
  );
}
