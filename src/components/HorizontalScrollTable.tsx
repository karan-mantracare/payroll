"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

interface HorizontalScrollTableProps {
  children: React.ReactNode;
  className?: string;
  wrapperClassName?: string;
  scrollStepPx?: number;
  hoverSpeedPxPerSec?: number;
}

export function HorizontalScrollTable({
  children,
  className = "overflow-x-auto",
  wrapperClassName = "",
  scrollStepPx = 280,
  hoverSpeedPxPerSec = 420,
}: HorizontalScrollTableProps) {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const rafRef = useRef<number | null>(null);
  const lastTimeRef = useRef<number | null>(null);
  const hoverDirRef = useRef<-1 | 1 | 0>(0);

  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);
  const [isInViewport, setIsInViewport] = useState(true);
  const [arrowTopPx, setArrowTopPx] = useState<number | null>(null);

  const stopHoverScroll = useCallback(() => {
    hoverDirRef.current = 0;
    lastTimeRef.current = null;
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, []);

  const updateArrowPosition = useCallback(() => {
    const wrapperEl = wrapperRef.current;
    if (!wrapperEl || typeof window === "undefined") return;

    const rect = wrapperEl.getBoundingClientRect();
    const visibleTop = Math.max(0, rect.top);
    const visibleBottom = Math.min(window.innerHeight, rect.bottom);
    const visibleHeight = visibleBottom - visibleTop;

    if (visibleHeight <= 24 || rect.height <= 0) {
      setIsInViewport(false);
      return;
    }

    setIsInViewport(true);
    const visibleCenterY = visibleTop + visibleHeight / 2;
    const rawOffsetY = visibleCenterY - rect.top;
    const minOffset = Math.min(20, rect.height / 2);
    const maxOffset = Math.max(minOffset, rect.height - 20);
    const clampedTop = Math.min(Math.max(minOffset, rawOffsetY), maxOffset);
    setArrowTopPx(Math.round(clampedTop));
  }, []);

  const updateScrollState = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    const { scrollLeft, scrollWidth, clientWidth } = el;
    const maxScroll = Math.max(0, scrollWidth - clientWidth);
    const hasLeft = scrollLeft > 1;
    const hasRight = maxScroll > 1 && scrollLeft < maxScroll - 1;

    setCanScrollLeft(hasLeft);
    setCanScrollRight(hasRight);

    if ((hoverDirRef.current === -1 && !hasLeft) || (hoverDirRef.current === 1 && !hasRight)) {
      stopHoverScroll();
    }
  }, [stopHoverScroll]);

  useEffect(() => {
    const wrapperEl = wrapperRef.current;
    const el = scrollRef.current;
    if (!wrapperEl || !el) return;

    updateScrollState();
    updateArrowPosition();

    const handleScroll = () => updateScrollState();
    const handleViewportChange = () => {
      updateScrollState();
      updateArrowPosition();
    };

    el.addEventListener("scroll", handleScroll, { passive: true });
    window.addEventListener("scroll", updateArrowPosition, { passive: true, capture: true });
    window.addEventListener("resize", handleViewportChange);

    const resizeObserver = new ResizeObserver(() => {
      updateScrollState();
      updateArrowPosition();
    });
    resizeObserver.observe(wrapperEl);
    resizeObserver.observe(el);
    if (el.firstElementChild) {
      resizeObserver.observe(el.firstElementChild);
    }

    const mutationObserver = new MutationObserver(() => {
      if (el.firstElementChild) {
        resizeObserver.observe(el.firstElementChild);
      }
      updateScrollState();
      updateArrowPosition();
    });
    mutationObserver.observe(el, { childList: true, subtree: true });

    return () => {
      stopHoverScroll();
      el.removeEventListener("scroll", handleScroll);
      window.removeEventListener("scroll", updateArrowPosition, { capture: true });
      window.removeEventListener("resize", handleViewportChange);
      resizeObserver.disconnect();
      mutationObserver.disconnect();
    };
  }, [updateScrollState, updateArrowPosition, stopHoverScroll]);

  const prefersReducedMotion = () =>
    typeof window !== "undefined" &&
    window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

  const startHoverScroll = (dir: -1 | 1, pointerType: string) => {
    if (pointerType === "touch") return;
    const el = scrollRef.current;
    if (!el) return;

    stopHoverScroll();
    hoverDirRef.current = dir;
    lastTimeRef.current = null;

    const speed = prefersReducedMotion()
      ? Math.min(hoverSpeedPxPerSec, 180)
      : hoverSpeedPxPerSec;

    const step = (now: number) => {
      if (hoverDirRef.current !== dir) return;
      const node = scrollRef.current;
      if (!node) {
        stopHoverScroll();
        return;
      }

      if (lastTimeRef.current !== null) {
        const dt = Math.min(0.05, (now - lastTimeRef.current) / 1000);
        const delta = dir * speed * dt;
        const prevLeft = node.scrollLeft;
        node.scrollLeft += delta;
        updateScrollState();

        const maxScroll = Math.max(0, node.scrollWidth - node.clientWidth);
        if (
          (dir === -1 && node.scrollLeft <= 0) ||
          (dir === 1 && node.scrollLeft >= maxScroll - 1) ||
          node.scrollLeft === prevLeft
        ) {
          stopHoverScroll();
          return;
        }
      }

      lastTimeRef.current = now;
      rafRef.current = requestAnimationFrame(step);
    };

    rafRef.current = requestAnimationFrame(step);
  };

  const handleStepScroll = (dir: -1 | 1) => {
    const el = scrollRef.current;
    if (!el) return;
    stopHoverScroll();
    el.scrollBy({
      left: dir * scrollStepPx,
      behavior: prefersReducedMotion() ? "auto" : "smooth",
    });
  };

  const buttonClasses =
    "absolute -translate-y-1/2 z-30 w-9 h-9 rounded-full bg-slate-900/20 dark:bg-white/15 text-slate-900/80 dark:text-white/85 border border-slate-900/10 dark:border-white/20 backdrop-blur-[2px] shadow-sm hover:bg-slate-900/75 hover:text-white hover:border-slate-900/40 dark:hover:bg-slate-900/85 dark:hover:text-white transition-all duration-200 flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#36B4FF] focus-visible:ring-offset-2 focus-visible:bg-slate-900/75 focus-visible:text-white";

  const topStyle = arrowTopPx !== null ? { top: `${arrowTopPx}px` } : { top: "50%" };

  return (
    <div ref={wrapperRef} className={`relative ${wrapperClassName}`}>
      {isInViewport && canScrollLeft && (
        <button
          type="button"
          aria-label="Scroll table left"
          title="Scroll table left"
          style={topStyle}
          onPointerEnter={(e) => startHoverScroll(-1, e.pointerType)}
          onPointerLeave={stopHoverScroll}
          onPointerCancel={stopHoverScroll}
          onBlur={stopHoverScroll}
          onClick={() => handleStepScroll(-1)}
          className={`${buttonClasses} left-2`}
        >
          <ChevronLeft className="w-4 h-4" />
        </button>
      )}

      <div ref={scrollRef} className={className}>
        {children}
      </div>

      {isInViewport && canScrollRight && (
        <button
          type="button"
          aria-label="Scroll table right"
          title="Scroll table right"
          style={topStyle}
          onPointerEnter={(e) => startHoverScroll(1, e.pointerType)}
          onPointerLeave={stopHoverScroll}
          onPointerCancel={stopHoverScroll}
          onBlur={stopHoverScroll}
          onClick={() => handleStepScroll(1)}
          className={`${buttonClasses} right-2`}
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      )}
    </div>
  );
}
