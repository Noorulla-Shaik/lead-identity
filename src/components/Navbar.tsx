"use client";

import React, { useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowUpRight, Menu, X } from "lucide-react";
import { BRAND_CONFIG, getCanonicalProfileUrl } from "@/config/brand";
import { LeadLogo } from "@/components/LeadLogo";
import { ShareButton } from "@/components/ShareButton";
import { MagneticElement } from "@/components/MotionPrimitives";

interface NavbarProps {
  shareSlug?: string;
  shareTitle?: string;
  shareText?: string;
  mode?: "directory" | "profile";
  hasChannels?: boolean;
}

export function Navbar({
  shareSlug = "",
  shareTitle = `${BRAND_CONFIG.platformName} — ${BRAND_CONFIG.clubName}`,
  shareText = BRAND_CONFIG.clubDescription,
  mode = "directory",
  hasChannels = false,
}: NavbarProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const prefersReduced = useReducedMotion();
  const shareUrl = getCanonicalProfileUrl(shareSlug);

  const closeMenu = () => setMenuOpen(false);

  return (
    <header className="sticky top-0 z-40 border-b border-[var(--rule-hairline)] bg-[var(--bg-ivory)]/94 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-4 px-4 sm:px-8 lg:px-12">
        <Link
          href="/"
          onClick={closeMenu}
          aria-label={`${BRAND_CONFIG.clubName} ${BRAND_CONFIG.platformName} home`}
          className="shrink-0 transition-opacity hover:opacity-80"
        >
          <LeadLogo />
        </Link>

        {/* Tablet & Desktop Navigation (>= 768px) */}
        <nav
          aria-label="Primary navigation"
          className="hidden items-center font-mono text-[11px] font-medium tracking-[0.12em] text-[var(--ink-carbon)] uppercase md:flex md:gap-4 lg:gap-6"
        >
          {mode === "profile" ? (
            <>
              <MagneticElement strength={0.12}>
                <a
                  href="#about"
                  className="editorial-link transition-colors hover:text-[var(--orange)]"
                >
                  About
                </a>
              </MagneticElement>

              {hasChannels && (
                <>
                  <span aria-hidden="true" className="text-[var(--concrete)]">/</span>
                  <MagneticElement strength={0.12}>
                    <a
                      href="#channels"
                      className="editorial-link transition-colors hover:text-[var(--orange)]"
                    >
                      Channels
                    </a>
                  </MagneticElement>
                </>
              )}
            </>
          ) : (
            <MagneticElement strength={0.12}>
              <a
                href="#directory"
                className="editorial-link transition-colors hover:text-[var(--orange)]"
              >
                Directory
              </a>
            </MagneticElement>
          )}

          <span aria-hidden="true" className="text-[var(--concrete)]">/</span>

          <MagneticElement strength={0.12}>
            <ShareButton
              url={shareUrl}
              title={shareTitle}
              text={shareText}
              label="Share"
            />
          </MagneticElement>

          <span aria-hidden="true" className="text-[var(--concrete)]">/</span>

          <MagneticElement strength={0.12}>
            <a
              href={BRAND_CONFIG.officialWebsiteUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="editorial-link gap-1 text-[var(--orange)] transition-colors hover:text-[var(--orange-deep)]"
            >
              <span>Official Website</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </a>
          </MagneticElement>
        </nav>

        {/* Mobile Compact Actions (< 768px) */}
        <div className="flex items-center gap-3 md:hidden">
          <ShareButton
            url={shareUrl}
            title={shareTitle}
            text={shareText}
            label="Share"
          />

          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-expanded={menuOpen}
            aria-controls="mobile-navigation-drawer"
            aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"}
            className="inline-flex h-9 w-9 cursor-pointer items-center justify-center border border-[var(--rule-strong)] bg-[var(--bg-ivory)] text-[var(--ink-carbon)] transition-colors hover:border-[var(--orange)] hover:text-[var(--orange)]"
          >
            {menuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Expandable Mobile Navigation Drawer */}
      <AnimatePresence>
        {menuOpen && (
          <motion.nav
            id="mobile-navigation-drawer"
            aria-label="Mobile navigation"
            initial={prefersReduced ? { opacity: 1 } : { height: 0, opacity: 0 }}
            animate={prefersReduced ? { opacity: 1 } : { height: "auto", opacity: 1 }}
            exit={prefersReduced ? { opacity: 0 } : { height: 0, opacity: 0 }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            className="overflow-hidden border-t border-[var(--rule-hairline)] bg-[var(--bg-ivory)] md:hidden"
          >
            <div className="flex flex-col divide-y divide-[var(--rule-hairline)] px-4 py-2 font-mono text-xs font-medium tracking-[0.14em] text-[var(--ink-carbon)] uppercase sm:px-8">
              {mode === "profile" ? (
                <>
                  <a
                    href="#about"
                    onClick={closeMenu}
                    className="py-3.5 transition-colors hover:text-[var(--orange)]"
                  >
                    About
                  </a>
                  {hasChannels && (
                    <a
                      href="#channels"
                      onClick={closeMenu}
                      className="py-3.5 transition-colors hover:text-[var(--orange)]"
                    >
                      Channels
                    </a>
                  )}
                </>
              ) : (
                <a
                  href="#directory"
                  onClick={closeMenu}
                  className="py-3.5 transition-colors hover:text-[var(--orange)]"
                >
                  Member Directory
                </a>
              )}

              <a
                href={BRAND_CONFIG.officialWebsiteUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={closeMenu}
                className="flex items-center justify-between py-3.5 text-[var(--orange)]"
              >
                <span>Official Website (leadclub.xyz)</span>
                <ArrowUpRight className="h-4 w-4" />
              </a>
            </div>
          </motion.nav>
        )}
      </AnimatePresence>
    </header>
  );
}
