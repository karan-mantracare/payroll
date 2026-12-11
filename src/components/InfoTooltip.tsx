"use client";

import React from "react";
import { HelpCircle } from "lucide-react";

interface InfoTooltipProps {
  text: string;
  align?: "left" | "right" | "center";
}

export function InfoTooltip({ text, align = "left" }: InfoTooltipProps) {
  const posClass =
    align === "right"
      ? "right-0"
      : align === "center"
      ? "left-1/2 -translate-x-1/2"
      : "left-0";

  return (
    <span className="relative inline-flex items-center group ml-1.5 align-middle">
      <HelpCircle
        tabIndex={0}
        aria-label={text}
        className="w-3.5 h-3.5 text-slate-400 hover:text-[#293381] dark:hover:text-[#36B4FF] cursor-help focus:outline-none"
      />
      <span
        role="tooltip"
        style={{ backgroundColor: "#0f172a", color: "#ffffff" }}
        className={`pointer-events-none invisible opacity-0 group-hover:visible group-hover:opacity-100 group-focus-within:visible group-focus-within:opacity-100 transition-opacity duration-150 absolute ${posClass} top-full mt-1.5 z-[95] w-60 px-3 py-2 rounded-xl text-[11px] font-normal leading-relaxed shadow-xl border border-slate-700/70 whitespace-normal text-left normal-case tracking-normal`}
      >
        {text}
      </span>
    </span>
  );
}
