import React from "react";
import { BRAND_CONFIG } from "@/config/brand";

interface LeadLogoProps {
  className?: string;
}

/**
 * Renders the official LEAD Club logo if supplied via `BRAND_CONFIG.customLogoSrc`,
 * or a clean architectural Swiss wordmark without fabricating an emblem.
 */
export function LeadLogo({ className = "" }: LeadLogoProps) {
  if (BRAND_CONFIG.customLogoSrc) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={BRAND_CONFIG.customLogoSrc}
        alt={BRAND_CONFIG.clubName}
        className={`h-6 w-auto object-contain ${className}`}
      />
    );
  }

  return (
    <span
      className={`inline-flex items-baseline gap-2 font-display text-sm font-extrabold tracking-[0.12em] text-[var(--ink-carbon)] uppercase sm:gap-2.5 sm:text-base sm:tracking-[0.16em] ${className}`}
    >
      <span className="inline-flex items-center gap-1.5">
        <span
          aria-hidden="true"
          className="inline-block h-2 w-2 bg-[var(--orange)]"
        />
        <span>LEAD</span>
      </span>
      <span className="font-mono text-[9px] font-medium tracking-[0.16em] text-[var(--ink-muted)] sm:text-[10px] sm:tracking-[0.22em]">
        IDENTITY
      </span>
    </span>
  );
}
