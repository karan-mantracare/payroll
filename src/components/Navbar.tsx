"use client";

import { NotificationBell } from "@/components/NotificationBell";

import React, { useEffect, useRef, useState } from "react";
import { useAuth } from "./AuthGate";
import { PortalSwitcher } from "./PortalSwitcher";
import { BrandLogo } from "./BrandLogo";
import { LogOut, User, ShieldCheck, Sun, Moon, Menu, X, Building2, ChevronDown, Check } from "lucide-react";

interface CompanyOption {
  id: string;
  name: string;
  displayName?: string;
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
  const [companyMenuOpen, setCompanyMenuOpen] = useState(false);
  const companyMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!companyMenuOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (companyMenuRef.current && !companyMenuRef.current.contains(e.target as Node)) {
        setCompanyMenuOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setCompanyMenuOpen(false);
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [companyMenuOpen]);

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
        {companies.length > 0 && (() => {
          const activeCompany =
            companies.find((c) => c.id === selectedCompanyId) || companies[0];
          return (
            <div ref={companyMenuRef} className="relative">
              <button
                type="button"
                onClick={() => setCompanyMenuOpen((prev) => !prev)}
                aria-label="Select Company"
                aria-expanded={companyMenuOpen}
                title={activeCompany?.name || "Company (from Org Settings)"}
                className={`inline-flex items-center gap-2 px-3 py-1.5 text-xs font-semibold rounded-xl border transition shadow-xs cursor-pointer max-w-[190px] sm:max-w-[250px] ${
                  companyMenuOpen
                    ? "bg-[#EBF7FF]/70 dark:bg-slate-800 border-[#36B4FF] text-[#293381] dark:text-white ring-2 ring-[#36B4FF]/25"
                    : "bg-slate-50 hover:bg-white dark:bg-slate-800/90 dark:hover:bg-slate-800 border-slate-200 dark:border-slate-700 text-[#293381] dark:text-white"
                }`}
              >
                <span className="w-5 h-5 rounded-md bg-[#EBF7FF] dark:bg-[#36B4FF]/15 flex items-center justify-center shrink-0">
                  <Building2 className="w-3.5 h-3.5 text-[#36B4FF]" />
                </span>
                <span className="truncate">
                  {activeCompany?.displayName?.trim() || activeCompany?.name}
                </span>
                <ChevronDown
                  className={`w-3.5 h-3.5 text-slate-400 shrink-0 transition-transform duration-150 ${
                    companyMenuOpen ? "rotate-180 text-[#293381] dark:text-[#36B4FF]" : ""
                  }`}
                />
              </button>

              {companyMenuOpen && (
                <div className="absolute right-0 mt-2 w-72 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-xl py-1.5 z-50">
                  <div className="px-3 py-1.5 border-b border-slate-100 dark:border-slate-800 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Organization
                  </div>
                  <div className="max-h-64 overflow-y-auto py-1">
                    {companies.map((c) => {
                      const isActive = c.id === activeCompany?.id;
                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => {
                            handleCompanyChange(c.id);
                            setCompanyMenuOpen(false);
                          }}
                          className={`w-full flex items-center justify-between gap-2.5 px-3 py-2 text-left transition ${
                            isActive
                              ? "bg-[#EBF7FF]/80 dark:bg-[#36B4FF]/15 text-[#293381] dark:text-[#36B4FF]"
                              : "text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span
                              className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                                isActive
                                  ? "bg-[#293381] text-white dark:bg-[#36B4FF] dark:text-slate-950"
                                  : "bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400"
                              }`}
                            >
                              <Building2 className="w-3.5 h-3.5" />
                            </span>
                            <div className="min-w-0">
                              <div className="text-xs font-semibold truncate">
                                {c.displayName?.trim() || c.name}
                              </div>
                              <div className="text-[10px] text-slate-400 truncate">
                                {c.displayName?.trim() ? c.name : c.slug}
                              </div>
                            </div>
                          </div>
                          {isActive && (
                            <Check className="w-4 h-4 text-[#293381] dark:text-[#36B4FF] shrink-0" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          );
        })()}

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
