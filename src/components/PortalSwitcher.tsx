"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "./AuthGate";
import { ArrowLeftRight } from "lucide-react";

export function PortalSwitcher() {
  const { canAccessAdmin, canAccessEmployee } = useAuth();
  const pathname = usePathname();

  // If user only has access to one portal, don't show switcher
  if (!canAccessAdmin || !canAccessEmployee) {
    return null;
  }

  const isAdmin = pathname.startsWith("/admin");
  const targetHref = isAdmin ? "/dash" : "/admin";
  const targetLabel = isAdmin ? "Switch to Employee Portal" : "Switch to Admin Portal";

  return (
    <Link
      href={targetHref}
      prefetch={false}
      className="relative group p-1.5 rounded-lg text-[#293381] hover:bg-[#EBF7FF] dark:text-[#36B4FF] dark:hover:bg-slate-800 transition focus:outline-none focus:ring-2 focus:ring-[#36B4FF] inline-flex items-center justify-center"
      title={targetLabel}
      aria-label={targetLabel}
    >
      <ArrowLeftRight className="w-4 h-4 text-[#36B4FF]" />
      <span
        style={{ backgroundColor: "#0f172a", color: "#ffffff" }}
        className="pointer-events-none invisible opacity-0 group-hover:visible group-hover:opacity-100 transition-opacity duration-150 absolute left-1/2 -translate-x-1/2 top-full mt-2 z-50 whitespace-nowrap px-2.5 py-1 rounded-lg text-[11px] font-medium shadow-lg border border-slate-700/60"
      >
        {targetLabel}
      </span>
    </Link>
  );
}
