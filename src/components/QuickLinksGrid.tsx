"use client";

import React from "react";
import Link from "next/link";

export interface QuickLinkItem {
  name: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
}

interface QuickLinksGridProps {
  title?: string;
  subtitle?: string;
  links: QuickLinkItem[];
  columns?: 2 | 4 | 5 | 6;
}

export function QuickLinksGrid({
  title = "Quick Links",
  subtitle,
  links,
  columns = 5,
}: QuickLinksGridProps) {
  const gridColsClass =
    columns === 2
      ? "grid-cols-2"
      : columns === 4
      ? "grid-cols-2 sm:grid-cols-4"
      : columns === 6
      ? "grid-cols-2 sm:grid-cols-3 md:grid-cols-6"
      : "grid-cols-2 sm:grid-cols-3 md:grid-cols-5";

  return (
    <section className="bg-white/70 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800 rounded-2xl px-4 py-6 sm:px-8 sm:py-8 shadow-sm">
      <div className="text-center mb-6 sm:mb-7">
        <h2 className="text-base sm:text-lg font-bold text-[#293381] dark:text-white tracking-tight">
          {title}
        </h2>
        {subtitle && (
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {subtitle}
          </p>
        )}
      </div>

      <div className={`grid ${gridColsClass} gap-x-4 gap-y-6 sm:gap-x-6 sm:gap-y-7 max-w-4xl mx-auto`}>
        {links.map((link) => (
          <Link
            key={link.href}
            href={link.href}
            className="group flex flex-col items-center text-center focus:outline-none"
          >
            <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-700/80 shadow-sm flex items-center justify-center transition-all duration-200 group-hover:border-[#36B4FF] group-hover:shadow-md group-hover:-translate-y-0.5 group-focus-visible:ring-2 group-focus-visible:ring-[#36B4FF]">
              <link.icon className="w-6 h-6 sm:w-7 sm:h-7 stroke-[1.75] text-[#293381] dark:text-[#36B4FF] transition-transform duration-200 group-hover:scale-105" />
            </div>
            <span className="mt-2.5 text-xs sm:text-[13px] font-medium text-slate-700 dark:text-slate-200 group-hover:text-[#293381] dark:group-hover:text-[#36B4FF] leading-snug max-w-[110px] transition-colors">
              {link.name}
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}
