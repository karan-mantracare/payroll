"use client";

import React, { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { BrandLoader } from "@/components/BrandLoader";

export function showBrandLoader(message: string, description?: string) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(
    new CustomEvent("payroll:loader-show", { detail: { message, description } })
  );
}

export function hideBrandLoader() {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent("payroll:loader-hide"));
}

function getRouteMessage(href: string, currentPath: string): string {
  const path = href.replace(/^\/payroll/, "");
  if (path === "/dash" && currentPath.startsWith("/admin")) {
    return "Switching to Employee Portal...";
  }
  if (path === "/admin" && currentPath.startsWith("/dash")) {
    return "Switching to Admin Portal...";
  }
  if (path === "/admin" || path === "/dash") return "Loading dashboard...";
  if (path.startsWith("/admin/employees/") && path !== "/admin/employees") {
    return "Fetching employee details...";
  }
  if (path.startsWith("/admin/employees")) return "Loading employee directory...";
  if (path.startsWith("/admin/payroll") || path.startsWith("/dash/payroll")) {
    return "Loading payroll...";
  }
  if (path.startsWith("/admin/attendance") || path.startsWith("/dash/attendance")) {
    return "Loading attendance records...";
  }
  if (path.startsWith("/admin/calculation-rules")) return "Loading calculation rules...";
  if (path.startsWith("/admin/reports")) return "Loading reports...";
  if (path.startsWith("/admin/settings")) return "Loading organization settings...";
  if (path.startsWith("/admin/forms")) return "Loading forms...";
  if (path.startsWith("/admin/leaves") || path.startsWith("/dash/leaves")) {
    return "Loading leave records...";
  }
  if (path.startsWith("/admin/shifts") || path.startsWith("/dash/shifts")) {
    return "Loading shift schedules...";
  }
  if (path.startsWith("/admin/training") || path.startsWith("/dash/training")) {
    return "Loading training modules...";
  }
  if (path.startsWith("/admin/access")) return "Loading access controls...";
  if (path.startsWith("/admin/approvals") || path.startsWith("/dash/approvals")) {
    return "Loading approvals...";
  }
  if (path.startsWith("/dash/profile")) return "Fetching profile details...";
  return "Loading page...";
}

export function GlobalBrandLoader() {
  const pathname = usePathname();
  const [loaderState, setLoaderState] = useState<{
    active: boolean;
    message: string;
    description?: string;
  }>({ active: false, message: "Loading..." });

  const safetyTimerRef = useRef<number | null>(null);
  const orgLoadingRef = useRef(false);

  const clearSafetyTimer = () => {
    if (safetyTimerRef.current) {
      window.clearTimeout(safetyTimerRef.current);
      safetyTimerRef.current = null;
    }
  };

  // Dismiss route navigation loader when pathname updates
  useEffect(() => {
    if (!orgLoadingRef.current) {
      clearSafetyTimer();
      setLoaderState((prev) => (prev.active ? { ...prev, active: false } : prev));
    }
  }, [pathname]);

  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0) return;
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;

      const anchor = (e.target as HTMLElement | null)?.closest("a");
      if (!anchor) return;
      if (anchor.target && anchor.target !== "_self") return;
      if (anchor.hasAttribute("download")) return;

      const rawHref = anchor.getAttribute("href");
      if (!rawHref || rawHref.startsWith("#") || rawHref.startsWith("mailto:") || rawHref.startsWith("tel:")) {
        return;
      }

      try {
        const targetUrl = new URL(rawHref, window.location.origin);
        if (targetUrl.origin !== window.location.origin) return;
        const currentFull = window.location.pathname + window.location.search;
        const nextFull = targetUrl.pathname + targetUrl.search;
        if (currentFull === nextFull) return;

        clearSafetyTimer();
        orgLoadingRef.current = false;
        setLoaderState({
          active: true,
          message: getRouteMessage(targetUrl.pathname, pathname || ""),
          description: "Please wait a moment...",
        });
        safetyTimerRef.current = window.setTimeout(() => {
          setLoaderState((prev) => ({ ...prev, active: false }));
          safetyTimerRef.current = null;
        }, 6000);
      } catch {
        // Ignore malformed URLs
      }
    };

    const handleCompanyChanged = (e: Event) => {
      const detail = (e as CustomEvent<{ companyId?: string; label?: string }>).detail;
      clearSafetyTimer();
      orgLoadingRef.current = false;
      setLoaderState({
        active: true,
        message: "Switching organization...",
        description: detail?.label
          ? `Loading ${detail.label}...`
          : "Please wait a moment...",
      });
      safetyTimerRef.current = window.setTimeout(
        () => {
          orgLoadingRef.current = false;
          setLoaderState((prev) => ({ ...prev, active: false }));
          safetyTimerRef.current = null;
        },
        orgLoadingRef.current ? 10000 : 600
      );
    };

    const handleCompanyLoading = () => {
      orgLoadingRef.current = true;
      clearSafetyTimer();
      safetyTimerRef.current = window.setTimeout(() => {
        orgLoadingRef.current = false;
        setLoaderState((prev) => ({ ...prev, active: false }));
        safetyTimerRef.current = null;
      }, 10000);
    };

    const handleCompanyLoaded = () => {
      orgLoadingRef.current = false;
      clearSafetyTimer();
      setLoaderState((prev) => ({ ...prev, active: false }));
    };

    const handleShow = (e: Event) => {
      const detail = (e as CustomEvent<{ message?: string; description?: string }>).detail;
      clearSafetyTimer();
      setLoaderState({
        active: true,
        message: detail?.message || "Loading...",
        description: detail?.description || "Please wait a moment...",
      });
    };

    const handleHide = () => {
      clearSafetyTimer();
      orgLoadingRef.current = false;
      setLoaderState((prev) => ({ ...prev, active: false }));
    };

    document.addEventListener("click", handleClick, true);
    window.addEventListener("payroll:company-changed", handleCompanyChanged);
    window.addEventListener("payroll:company-loading", handleCompanyLoading);
    window.addEventListener("payroll:company-loaded", handleCompanyLoaded);
    window.addEventListener("payroll:loader-show", handleShow);
    window.addEventListener("payroll:loader-hide", handleHide);

    return () => {
      clearSafetyTimer();
      document.removeEventListener("click", handleClick, true);
      window.removeEventListener("payroll:company-changed", handleCompanyChanged);
      window.removeEventListener("payroll:company-loading", handleCompanyLoading);
      window.removeEventListener("payroll:company-loaded", handleCompanyLoaded);
      window.removeEventListener("payroll:loader-show", handleShow);
      window.removeEventListener("payroll:loader-hide", handleHide);
    };
  }, [pathname]);

  return (
    <BrandLoader
      isLoading={loaderState.active}
      message={loaderState.message}
      description={loaderState.description}
      fullScreen
      blocking
    />
  );
}
