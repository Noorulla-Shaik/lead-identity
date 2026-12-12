import React from "react";
import Link from "next/link";
import { ArrowLeft, ArrowUpRight } from "lucide-react";
import { BRAND_CONFIG } from "@/config/brand";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { PageTransition } from "@/components/MotionPrimitives";

export function NotFoundView() {
  return (
    <div className="relative flex min-h-screen flex-col">
      <Navbar mode="directory" />

      <PageTransition className="flex flex-1 items-center">
        <main className="w-full px-4 py-20 sm:px-8 sm:py-24 lg:px-12">
          <div className="mx-auto w-full max-w-[1440px]">
            <div className="max-w-xl space-y-6 border-l-2 border-[var(--orange)] pl-5 sm:pl-8">
              <p className="font-mono text-[11px] font-semibold tracking-[0.2em] text-[var(--orange)] uppercase">
                404 · Record Not Found
              </p>
              <h1 className="font-display text-3xl font-extrabold tracking-[-0.03em] text-[var(--ink-carbon)] sm:text-5xl">
                Profile Unavailable.
              </h1>
              <p className="text-base leading-relaxed text-[var(--ink-muted)]">
                The requested {BRAND_CONFIG.platformName} address does not correspond to
                an active or published member record.
              </p>

              <div className="flex flex-wrap items-center gap-6 pt-2 sm:gap-8">
                <Link
                  href="/"
                  className="editorial-link gap-2 font-mono text-xs font-semibold tracking-[0.12em] text-[var(--ink-carbon)] uppercase hover:text-[var(--orange)]"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span>Return to Directory</span>
                </Link>

                <a
                  href={BRAND_CONFIG.officialWebsiteUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="editorial-link gap-1.5 font-mono text-xs font-medium tracking-[0.12em] text-[var(--ink-muted)] uppercase hover:text-[var(--orange)]"
                >
                  <span>leadclub.xyz</span>
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </a>
              </div>
            </div>
          </div>
        </main>
      </PageTransition>

      <Footer />
    </div>
  );
}
