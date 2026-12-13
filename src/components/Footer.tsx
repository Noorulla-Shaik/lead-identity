"use client";

import React, { useRef } from "react";
import { motion, useMotionValue, useReducedMotion, useSpring, useTransform } from "framer-motion";
import { ArrowUp, ArrowUpRight } from "lucide-react";
import { BRAND_CONFIG, getCanonicalProfileUrl } from "@/config/brand";
import { ShareButton } from "@/components/ShareButton";

interface FooterProps {
  shareSlug?: string;
  shareTitle?: string;
  shareText?: string;
}

const WORDMARK_WORDS = [
  ["L", "E", "A", "D"],
  ["C", "L", "U", "B"],
] as const;

const WORDMARK_LAYOUT_CLASS =
  "flex flex-col items-start gap-y-1 gap-x-[0.24em] font-display text-[clamp(2.65rem,16cqw,5.25rem)] font-extrabold tracking-[-0.045em] leading-[0.9] uppercase md:flex-row md:flex-nowrap md:items-baseline md:text-[clamp(3.15rem,9cqw,7.75rem)]";

export function Footer({
  shareSlug,
  shareTitle,
  shareText,
}: FooterProps) {
  const footerRef = useRef<HTMLElement>(null);
  const prefersReduced = useReducedMotion();

  const pointerX = useMotionValue(0);
  const pointerY = useMotionValue(0);
  const smoothX = useSpring(pointerX, { stiffness: 120, damping: 22 });
  const smoothY = useSpring(pointerY, { stiffness: 120, damping: 22 });

  const shadowX = useTransform(smoothX, [-1, 1], [8, -8]);
  const shadowY = useTransform(smoothY, [-1, 1], [6, -6]);

  const handleMove = (e: React.PointerEvent<HTMLElement>) => {
    if (prefersReduced || !footerRef.current) return;
    const rect = footerRef.current.getBoundingClientRect();
    pointerX.set(((e.clientX - rect.left) / rect.width) * 2 - 1);
    pointerY.set(((e.clientY - rect.top) / rect.height) * 2 - 1);
  };

  const handleLeave = () => {
    pointerX.set(0);
    pointerY.set(0);
  };

  const scrollToTop = () => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({ top: 0, behavior: reduced ? "auto" : "smooth" });
  };

  return (
    <footer
      ref={footerRef}
      onPointerMove={handleMove}
      onPointerLeave={handleLeave}
      className="relative overflow-hidden border-t border-[var(--rule-strong)] bg-[#E4DFD4]"
    >
      <div className="mx-auto max-w-[1440px] px-4 pt-12 pb-10 sm:px-8 sm:pt-16 sm:pb-12 lg:px-12">
        {/* Top Metadata & Actions Row */}
        <div className="flex flex-col justify-between gap-6 border-b border-[var(--rule-hairline)] pb-8 sm:flex-row sm:items-center sm:pb-10">
          <div className="flex items-center gap-3.5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={BRAND_CONFIG.emblemPath}
              alt={`${BRAND_CONFIG.clubName} emblem`}
              width={40}
              height={40}
              className="h-9 w-9 shrink-0 object-contain sm:h-10 sm:w-10"
            />
            <div className="space-y-1">
              <p className="font-mono text-xs font-medium tracking-[0.14em] text-[var(--ink-carbon)] uppercase">
                {BRAND_CONFIG.clubMotto}
              </p>
              <p className="font-mono text-[11px] text-[var(--ink-muted)]">
                © {BRAND_CONFIG.copyrightYear} {BRAND_CONFIG.clubName}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-5 font-mono text-[11px] tracking-[0.12em] text-[var(--ink-carbon)] uppercase sm:gap-6">
            {shareSlug && shareTitle && shareText && (
              <ShareButton
                url={getCanonicalProfileUrl(shareSlug)}
                title={shareTitle}
                text={shareText}
                label="Share profile"
              />
            )}

            <a
              href={BRAND_CONFIG.officialWebsiteUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="editorial-link gap-1 transition-colors hover:text-[var(--orange)]"
            >
              <span>leadclub.xyz</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </a>

            <button
              type="button"
              onClick={scrollToTop}
              className="editorial-link cursor-pointer gap-1.5 text-[var(--orange)] transition-colors hover:text-[var(--orange-deep)]"
            >
              <span>Back to top</span>
              <ArrowUp className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Minimal Monochromatic Kinetic Wordmark */}
        <div className="relative mt-8 select-none sm:mt-10">
          <motion.div
            initial={prefersReduced ? undefined : { scaleX: 0 }}
            whileInView={prefersReduced ? undefined : { scaleX: 1 }}
            viewport={{ once: true, amount: 0.4 }}
            transition={{ duration: 0.75, ease: [0.22, 1, 0.36, 1] }}
            className="mb-4 h-[3px] w-20 origin-left bg-[var(--orange)] sm:w-24"
          />

          <div className="@container relative py-2">
            {/* Identical grouped word structure guarantees shadow alignment across 1-line and 2-line layouts */}
            <motion.div
              aria-hidden="true"
              style={prefersReduced ? undefined : { x: shadowX, y: shadowY }}
              className={`pointer-events-none absolute inset-x-0 top-2 text-[var(--concrete)]/45 ${WORDMARK_LAYOUT_CLASS}`}
            >
              {WORDMARK_WORDS.map((letters, wordIdx) => (
                <span
                  key={`shadow-word-${wordIdx}`}
                  className="inline-flex flex-nowrap whitespace-nowrap"
                >
                  {letters.map((char, charIdx) => (
                    <span key={`shadow-${wordIdx}-${charIdx}`} className="inline-block">
                      {char}
                    </span>
                  ))}
                </span>
              ))}
            </motion.div>

            <div
              aria-label="LEAD CLUB"
              className={`relative text-[var(--ink-carbon)] ${WORDMARK_LAYOUT_CLASS}`}
            >
              {WORDMARK_WORDS.map((letters, wordIdx) => (
                <span
                  key={`fg-word-${wordIdx}`}
                  className="inline-flex flex-nowrap whitespace-nowrap"
                >
                  {letters.map((char, charIdx) => (
                    <motion.span
                      key={`${char}-${wordIdx}-${charIdx}`}
                      whileHover={
                        prefersReduced
                          ? undefined
                          : { y: -6, color: "#C83B12" }
                      }
                      transition={{ type: "spring", stiffness: 280, damping: 20 }}
                      className="inline-block transition-colors duration-200"
                    >
                      {char}
                    </motion.span>
                  ))}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}
