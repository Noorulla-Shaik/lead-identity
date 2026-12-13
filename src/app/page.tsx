import type { Metadata } from "next";
import { ArrowDown, ArrowUpRight } from "lucide-react";
import { BRAND_CONFIG } from "@/config/brand";
import { getAllMembers } from "@/lib/members";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import {
  HeroMotionGroup,
  MagneticElement,
  PageTransition,
} from "@/components/MotionPrimitives";
import { DirectoryClient } from "@/components/directory/DirectoryClient";
import { BrandRevealShowcase } from "@/components/home/BrandRevealShowcase";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: `${BRAND_CONFIG.platformName} — ${BRAND_CONFIG.clubName}`,
  description:
    "The People Behind LEAD. A collective of thinkers, builders and leaders shaping what comes next.",
  alternates: {
    canonical: BRAND_CONFIG.identityBaseUrl,
  },
  openGraph: {
    title: `${BRAND_CONFIG.platformName} — ${BRAND_CONFIG.clubName}`,
    description:
      "The People Behind LEAD. A collective of thinkers, builders and leaders shaping what comes next.",
    url: BRAND_CONFIG.identityBaseUrl,
    images: [
      {
        url: BRAND_CONFIG.ogImagePath,
        width: 1200,
        height: 630,
        alt: `${BRAND_CONFIG.clubName} — ${BRAND_CONFIG.clubMotto}`,
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: `${BRAND_CONFIG.platformName} — ${BRAND_CONFIG.clubName}`,
    description:
      "The People Behind LEAD. A collective of thinkers, builders and leaders shaping what comes next.",
    images: [BRAND_CONFIG.ogImagePath],
  },
};

export default async function HomePage() {
  const members = await getAllMembers();

  return (
    <div className="relative flex min-h-screen flex-col">
      <Navbar mode="directory" />

      <PageTransition className="flex-1">
        <main>
          {/* Homepage Hero: Warm Ivory + Subtle Architectural Grid + Background Wordmark */}
          <section className="relative overflow-hidden bg-[var(--bg-ivory)] pt-12 pb-16 sm:pt-16 sm:pb-24 lg:pt-24 lg:pb-28">
            <div
              aria-hidden="true"
              className="architectural-grid pointer-events-none absolute inset-0 z-0"
            />

            {/* Subtle background display typography */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute right-[-2%] bottom-[-8%] z-0 hidden font-display text-[18vw] font-extrabold tracking-[-0.05em] leading-none text-[var(--ink-carbon)]/[0.03] select-none lg:block"
            >
              LEAD
            </div>

            <div className="relative z-10 mx-auto max-w-[1440px] px-4 sm:px-8 lg:px-12">
              <div className="grid grid-cols-1 items-center gap-12 md:grid-cols-12 md:gap-8 lg:gap-12">
                <div className="md:col-span-7">
                  <HeroMotionGroup className="space-y-6 sm:space-y-7 lg:space-y-8">
                    <p
                      data-fade-reveal
                      className="inline-flex items-center gap-2 font-mono text-[11px] font-semibold tracking-[0.18em] text-[var(--ink-carbon)] uppercase"
                    >
                      <span
                        aria-hidden="true"
                        className="h-2 w-2 shrink-0 bg-[var(--orange)]"
                      />
                      <span>
                        {BRAND_CONFIG.clubName} · {BRAND_CONFIG.clubMotto}
                      </span>
                    </p>

                    <h1 className="font-display text-[clamp(2.2rem,5.2vw,5.75rem)] font-extrabold tracking-[-0.04em] leading-[0.94] text-[var(--ink-carbon)] uppercase">
                      <span className="block overflow-hidden pb-1">
                        <span data-mask-reveal className="block">
                          THE PEOPLE
                        </span>
                      </span>
                      <span className="block overflow-hidden pb-1">
                        <span data-mask-reveal className="block">
                          BEHIND{" "}
                          <span className="text-[var(--orange)]">LEAD.</span>
                        </span>
                      </span>
                    </h1>

                    <p
                      data-fade-reveal
                      className="max-w-xl text-base leading-[1.68] font-medium text-[var(--ink-carbon)] sm:text-lg lg:text-xl"
                    >
                      A collective of thinkers, builders and leaders shaping what comes next.
                    </p>

                    <div
                      data-fade-reveal
                      className="flex flex-wrap items-center gap-6 pt-1 sm:gap-8 sm:pt-2"
                    >
                      <MagneticElement strength={0.14}>
                        <a
                          href="#directory"
                          className="editorial-link gap-2 font-mono text-xs font-semibold tracking-[0.12em] text-[var(--ink-carbon)] uppercase transition-colors hover:text-[var(--orange)]"
                        >
                          <span>Explore Directory</span>
                          <ArrowDown className="h-3.5 w-3.5 text-[var(--orange)]" />
                        </a>
                      </MagneticElement>

                      <MagneticElement strength={0.14}>
                        <a
                          href={BRAND_CONFIG.officialWebsiteUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="editorial-link gap-1.5 font-mono text-xs font-medium tracking-[0.12em] text-[var(--ink-muted)] uppercase transition-colors hover:text-[var(--orange)]"
                        >
                          <span>leadclub.xyz</span>
                          <ArrowUpRight className="h-3.5 w-3.5" />
                        </a>
                      </MagneticElement>
                    </div>

                    <div
                      data-fade-reveal
                      className="max-w-md border-t border-[var(--rule-hairline)] pt-5"
                    >
                      <p className="font-mono text-[11px] tracking-[0.14em] text-[var(--ink-muted)] uppercase">
                        {String(members.length).padStart(2, "0")} Profiles Published · Independent Static Registry
                      </p>
                    </div>
                  </HeroMotionGroup>
                </div>

                {/* Signature Official Brand Reveal Showcase */}
                <div className="md:col-span-5">
                  <BrandRevealShowcase />
                </div>
              </div>
            </div>
          </section>

          {/* Member Directory */}
          <DirectoryClient members={members} />
        </main>
      </PageTransition>

      <Footer />
    </div>
  );
}
