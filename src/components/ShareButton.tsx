"use client";

import React, { useState } from "react";
import { Check, Share2 } from "lucide-react";
import { useAppContext } from "@/components/ThemeProvider";

interface ShareButtonProps {
  url: string;
  title: string;
  text: string;
  label?: string;
  className?: string;
}

export function ShareButton({
  url,
  title,
  text,
  label = "Share",
  className = "",
}: ShareButtonProps) {
  const { showToast } = useAppContext();
  const [copied, setCopied] = useState(false);

  const resolveShareUrl = () => {
    if (typeof window === "undefined") return url;
    try {
      const parsed = new URL(url);
      return `${window.location.origin}${parsed.pathname}${parsed.search}${parsed.hash}`;
    } catch {
      return window.location.href;
    }
  };

  const handleShare = async () => {
    const activeUrl = resolveShareUrl();

    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({ title, text, url: activeUrl });
        return;
      } catch (err) {
        if ((err as Error)?.name === "AbortError") {
          return;
        }
      }
    }

    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(activeUrl);
      } else {
        const input = document.createElement("input");
        input.value = activeUrl;
        document.body.appendChild(input);
        input.select();
        document.execCommand("copy");
        document.body.removeChild(input);
      }
      setCopied(true);
      showToast("Profile link copied", activeUrl, "success");
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      showToast("Share URL", activeUrl, "info");
    }
  };

  return (
    <button
      type="button"
      onClick={handleShare}
      className={`editorial-link cursor-pointer gap-1.5 font-mono text-[11px] font-medium tracking-[0.12em] text-[var(--ink-carbon)] uppercase transition-colors hover:text-[var(--orange)] ${className}`}
      aria-label={`${label}: ${title}`}
    >
      {copied ? (
        <Check className="h-3.5 w-3.5 text-[var(--orange)]" />
      ) : (
        <Share2 className="h-3.5 w-3.5" />
      )}
      <span>{copied ? "Copied" : label}</span>
    </button>
  );
}
