"use client";

import React, { useEffect, useState } from "react";

export interface BrandLoaderProps {
  isLoading: boolean;
  message?: string;
  description?: string;
  size?: number;
  fullScreen?: boolean;
  blocking?: boolean;
}

export function BrandLoader({
  isLoading,
  message = "Loading...",
  description = "Please wait a moment...",
  size = 80,
  fullScreen = true,
  blocking = true,
}: BrandLoaderProps) {
  const [shouldRender, setShouldRender] = useState(isLoading);
  const [visible, setVisible] = useState(isLoading);

  useEffect(() => {
    if (isLoading) {
      setShouldRender(true);
      const raf = requestAnimationFrame(() => setVisible(true));
      return () => cancelAnimationFrame(raf);
    } else {
      setVisible(false);
      const timer = window.setTimeout(() => setShouldRender(false), 200);
      return () => window.clearTimeout(timer);
    }
  }, [isLoading]);

  if (!shouldRender) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      aria-busy={isLoading}
      className={`${
        fullScreen ? "fixed inset-0 z-[130]" : "absolute inset-0 z-40"
      } flex items-center justify-center p-4 transition-opacity duration-200 ${
        visible ? "opacity-100" : "opacity-0"
      } ${blocking ? "pointer-events-auto" : "pointer-events-none"}`}
      style={{
        backgroundColor: "rgba(15, 23, 42, 0.15)",
        backdropFilter: "blur(5px)",
        WebkitBackdropFilter: "blur(5px)",
      }}
    >
      <style>{`
        .mc-loader-card {
          width: 280px;
          max-width: calc(100vw - 2rem);
          padding: 24px;
          border-radius: 18px;
          background: rgba(255, 255, 255, 0.95);
          border: 1px solid rgba(255, 255, 255, 0.8);
          box-shadow: 0 12px 45px rgba(15, 23, 42, 0.15);
        }
        html.dark .mc-loader-card {
          background: rgba(15, 23, 42, 0.95);
          border: 1px solid rgba(51, 65, 85, 0.8);
          box-shadow: 0 12px 45px rgba(0, 0, 0, 0.45);
        }

        @keyframes mcHeartReveal {
          0% {
            clip-path: inset(0 100% 0 0);
            opacity: 0.25;
          }
          45% {
            clip-path: inset(0 0% 0 0);
            opacity: 1;
          }
          85% {
            clip-path: inset(0 0% 0 0);
            opacity: 1;
          }
          100% {
            clip-path: inset(0 0% 0 0);
            opacity: 0;
          }
        }

        @keyframes mcFigureReveal {
          0%, 30% {
            opacity: 0;
            transform: translateY(8px);
          }
          65% {
            opacity: 1;
            transform: translateY(0);
          }
          85% {
            opacity: 1;
            transform: translateY(0);
          }
          100% {
            opacity: 0;
            transform: translateY(-2px);
          }
        }

        @keyframes mcHeadReveal {
          0%, 48% {
            opacity: 0;
            transform: scale(0.35);
          }
          70% {
            opacity: 1;
            transform: scale(1);
          }
          85% {
            opacity: 1;
            transform: scale(1);
          }
          100% {
            opacity: 0;
            transform: scale(0.9);
          }
        }

        @keyframes mcDotPulse {
          0%, 80%, 100% {
            opacity: 0.25;
            transform: scale(0.8);
          }
          40% {
            opacity: 1;
            transform: scale(1.15);
          }
        }

        .mc-svg-heart {
          animation: mcHeartReveal 2.5s cubic-bezier(0.4, 0, 0.2, 1) infinite;
        }
        .mc-svg-figure {
          animation: mcFigureReveal 2.5s cubic-bezier(0.4, 0, 0.2, 1) infinite;
        }
        .mc-svg-head {
          transform-origin: 63% 49%;
          animation: mcHeadReveal 2.5s cubic-bezier(0.34, 1.56, 0.64, 1) infinite;
        }
        .mc-dot-1 {
          animation: mcDotPulse 1.4s ease-in-out infinite 0s;
        }
        .mc-dot-2 {
          animation: mcDotPulse 1.4s ease-in-out infinite 0.2s;
        }
        .mc-dot-3 {
          animation: mcDotPulse 1.4s ease-in-out infinite 0.4s;
        }

        @media (prefers-reduced-motion: reduce) {
          .mc-svg-heart,
          .mc-svg-figure,
          .mc-svg-head,
          .mc-dot-1,
          .mc-dot-2,
          .mc-dot-3 {
            animation: none !important;
            opacity: 1 !important;
            transform: none !important;
            clip-path: none !important;
          }
        }
      `}</style>

      <div
        className={`mc-loader-card text-center flex flex-col items-center transition-transform duration-200 ${
          visible ? "scale-100" : "scale-95"
        }`}
      >
        {/* Animated Original MantraCare Favicon Layers */}
        <div
          className="relative mb-3 shrink-0"
          style={{ width: size, height: size }}
          aria-hidden="true"
        >
          <img
            src="/payroll/loader-heart.png"
            alt=""
            className="mc-svg-heart absolute inset-0 w-full h-full object-contain pointer-events-none select-none"
          />
          <img
            src="/payroll/loader-figure.png"
            alt=""
            className="mc-svg-figure absolute inset-0 w-full h-full object-contain pointer-events-none select-none"
          />
          <img
            src="/payroll/loader-head.png"
            alt=""
            className="mc-svg-head absolute inset-0 w-full h-full object-contain pointer-events-none select-none"
          />
        </div>

        {/* Primary Activity Message */}
        <div className="text-sm font-bold text-[#293381] dark:text-white leading-snug">
          {message}
        </div>

        {/* Secondary Message */}
        {description && (
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {description}
          </div>
        )}

        {/* Animated Dots */}
        <div className="flex items-center justify-center gap-1.5 mt-3" aria-hidden="true">
          <span className="mc-dot-1 w-1.5 h-1.5 rounded-full bg-[#36B4FF]" />
          <span className="mc-dot-2 w-1.5 h-1.5 rounded-full bg-[#293381] dark:bg-[#36B4FF]" />
          <span className="mc-dot-3 w-1.5 h-1.5 rounded-full bg-[#36B4FF]" />
        </div>
      </div>
    </div>
  );
}
