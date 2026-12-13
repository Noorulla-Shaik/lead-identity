import React from "react";
import { BRAND_CONFIG } from "@/config/brand";

interface LeadLogoProps {
  className?: string;
}

/**
 * Renders the compact official LEAD Club emblem alongside the LEAD Identity wordmark.
 */
export function LeadLogo({ className = "" }: LeadLogoProps) {
  return (
    <span className={`inline-flex items-center gap-2.5 sm:gap-3 ${className}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={BRAND_CONFIG.emblemPath}
        alt=""
        aria-hidden="true"
        width={34}
        height={34}
        className="h-7 w-7 shrink-0 object-contain sm:h-8 sm:w-8"
      />
      <span className="inline-flex items-baseline gap-1.5 font-display text-sm font-extrabold tracking-[0.12em] text-[var(--ink-carbon)] uppercase sm:gap-2 sm:text-base sm:tracking-[0.16em]">
        <span>LEAD</span>
        <span className="font-mono text-[9px] font-medium tracking-[0.16em] text-[var(--ink-muted)] sm:text-[10px] sm:tracking-[0.22em]">
          IDENTITY
        </span>
      </span>
    </span>
  );
}
