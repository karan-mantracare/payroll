"use client";

import { NotificationBell } from "@/components/NotificationBell";

import React, { useEffect, useState } from "react";
import { useAuth } from "./AuthGate";
import { PortalSwitcher } from "./PortalSwitcher";
import { BrandLogo } from "./BrandLogo";
import { LogOut, User, ShieldCheck, Sun, Moon, Menu, X, Building2 } from "lucide-react";

interface CompanyOption {
  id: string;
  name: string;
  slug: string;
}

interface NavbarProps {
  portal: "Admin Portal" | "Employee Portal";
  onToggleMobileMenu?: () => void;
  isMobileMenuOpen?: boolean;
}

export function Navbar({ portal, onToggleMobileMenu, isMobileMenuOpen }: NavbarProps) {
  const { user, logout } = useAuth();
  const [isDark, setIsDark] = useState<boolean>(false);
  const [companies, setCompanies] = useState<CompanyOption[]>([]);
  const [selectedCompanyId, setSelectedCompanyId] = useState<string>("");

  useEffect(() => {
    const isDarkMode = document.documentElement.classList.contains("dark");
    setIsDark(isDarkMode);
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function loadCompanies() {
      try {
        const res = await fetch("/payroll/api/organizations", { cache: "no-store" });
        if (!res.ok) return;
        const data = await res.json();
        if (cancelled) return;
        const list: CompanyOption[] = Array.isArray(data.organizations) ? data.organizations : [];
        setCompanies(list);
        if (list.length > 0) {
          const saved =
            typeof window !== "undefined"
              ? window.localStorage.getItem("payroll_selected_company_id")
              : null;
          const validSaved = saved && list.some((c) => c.id === saved) ? saved : list[0].id;
          setSelectedCompanyId(validSaved);
        }
      } catch {
        // Ignore silent fetch failure
      }
    }

    void loadCompanies();
    const handleRefresh = () => {
      void loadCompanies();
    };
    window.addEventListener("payroll:organizations-updated", handleRefresh);
    return () => {
      cancelled = true;
      window.removeEventListener("payroll:organizations-updated", handleRefresh);
    };
  }, []);

  const handleCompanyChange = (companyId: string) => {
    setSelectedCompanyId(companyId);
    if (typeof window !== "undefined") {
      window.localStorage.setItem("payroll_selected_company_id", companyId);
      window.dispatchEvent(new CustomEvent("payroll:company-changed", { detail: { companyId } }));
    }
  };

  const toggleTheme = () => {
    const nextDark = !isDark;
    setIsDark(nextDark);
    if (nextDark) {
      document.documentElement.classList.add("dark");
    } else {
      document.documentElement.classList.remove("dark");
    }
  };

  return (
    <header className="h-16 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/90 backdrop-blur px-4 sm:px-6 flex items-center justify-between sticky top-0 z-30 transition-colors shadow-sm shrink-0">
      <div className="flex items-center gap-3">
        {/* Mobile: Hamburger Menu + Logo */}
        <div className="flex md:hidden items-center gap-2">
          {onToggleMobileMenu && (
            <button
              onClick={onToggleMobileMenu}
              className="p-1.5 rounded-lg text-[#293381] hover:bg-[#EBF7FF] dark:text-slate-300 dark:hover:bg-slate-800 transition"
              aria-label="Toggle Navigation Menu"
            >
              {isMobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          )}
          <BrandLogo size="md" />
        </div>

        {/* Portal Identifier Badge & Title */}
        <div className="flex items-center gap-2.5">
          <span className="text-xs px-3 py-1 rounded-full font-semibold bg-[#293381] text-white shadow-sm border border-[#293381] dark:bg-[#36B4FF] dark:text-[#293381]">
            {portal}
          </span>
          <span className="text-xs text-slate-400 hidden sm:inline">•</span>
          <p className="text-xs text-slate-500 dark:text-slate-400 font-medium hidden sm:block">
            Enterprise Workforce & Payroll Suite
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2 sm:gap-4">
        {/* Portal Switcher */}
        <PortalSwitcher />

        {/* Company Dropdown (fetched from Org Settings) */}
        {companies.length > 0 && (
          <div className="relative flex items-center">
            <Building2 className="w-3.5 h-3.5 text-[#36B4FF] absolute left-2.5 pointer-events-none" />
            <select
              value={selectedCompanyId}
              onChange={(e) => handleCompanyChange(e.target.value)}
              aria-label="Select Company"
              title="Company (from Org Settings)"
              className="pl-8 pr-6 py-1.5 text-xs font-semibold rounded-lg bg-slate-50 hover:bg-slate-100 dark:bg-slate-800 dark:hover:bg-slate-750 text-[#293381] dark:text-white border border-slate-200 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-[#36B4FF] transition shadow-xs cursor-pointer max-w-[160px] sm:max-w-[220px] truncate"
            >
              {companies.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Theme Toggle (Light / Dark) */}
        <button
          onClick={toggleTheme}
          className="p-1.5 rounded-lg text-[#293381] hover:bg-[#EBF7FF] dark:text-slate-400 dark:hover:text-white dark:hover:bg-slate-800 transition focus:outline-none focus:ring-2 focus:ring-[#36B4FF]"
          title={isDark ? "Switch to Light Mode" : "Switch to Dark Mode"}
          aria-label="Toggle Light/Dark Theme"
        >
          {isDark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-[#293381]" />}
        </button>

        {/* Notifications Bell (Next to Mode Selection) */}
        <NotificationBell portal={portal} />

        {/* User Profile & Role Info */}
        <div className="flex items-center gap-3 pl-2 border-l border-slate-200 dark:border-slate-800">
          <div className="text-right hidden md:block">
            <div className="text-sm font-semibold text-[#293381] dark:text-white flex items-center justify-end gap-1.5">
              {user?.name}
              {user?.isSuperAdmin && (
                <span title="Super Administrator">
                  <ShieldCheck className="w-3.5 h-3.5 text-amber-500" />
                </span>
              )}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center justify-end gap-1">
              <span className="font-mono text-[#293381] dark:text-[#36B4FF] font-medium">
                {user?.employeeId || "EMP"}
              </span>
              <span>•</span>
              <span className="truncate max-w-[130px] font-medium">
                {Array.isArray(user?.roles) ? user.roles.join(", ") : ""}
              </span>
            </div>
          </div>

          <div className="w-8 h-8 rounded-full bg-[#293381] text-white flex items-center justify-center font-bold text-xs shadow-sm">
            {user?.name ? user.name.charAt(0) : <User className="w-4 h-4" />}
          </div>

          {/* Logout Button */}
          <button
            onClick={logout}
            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition focus:outline-none focus:ring-2 focus:ring-rose-400"
            title="Sign Out"
            aria-label="Sign Out"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </header>
  );
}
