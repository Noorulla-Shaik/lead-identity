import React from "react";
import Link from "next/link";
import { ArrowDown, ArrowLeft } from "lucide-react";
import type { MemberRecord } from "@/types/member";
import { BRAND_CONFIG, getCanonicalProfileUrl } from "@/config/brand";
import { HeroMotionGroup, MagneticElement } from "@/components/MotionPrimitives";
import { MemberPortrait } from "@/components/MemberPortrait";
import { ShareButton } from "@/components/ShareButton";

const STATUS_LABELS: Record<MemberRecord["membershipStatus"], string> = {
  active: "Active Member",
  alumni: "Alumni",
  faculty: "Faculty Advisor",
};

export function ProfileHero({ member }: { member: MemberRecord }) {
  const canonicalUrl = getCanonicalProfileUrl(member.slug);

  return (
    <section className="hero-directional-light relative overflow-hidden bg-[var(--bg-ivory)] pt-8 pb-16 sm:pt-12 sm:pb-24 lg:pt-16 lg:pb-28">
      <div
        aria-hidden="true"
        className="paper-grain pointer-events-none absolute inset-0 z-0 opacity-[0.025]"
      />

      <div className="relative z-10 mx-auto max-w-[1440px] px-4 sm:px-8 lg:px-12">
        <HeroMotionGroup>
          {/* Architectural Sub-header */}
          <div
            data-fade-reveal
            className="mb-10 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-[var(--rule-hairline)] pb-4 sm:mb-12"
          >
            <Link
              href="/"
              className="editorial-link gap-2 font-mono text-[11px] font-medium tracking-[0.14em] text-[var(--ink-carbon)] uppercase transition-colors hover:text-[var(--orange)]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Directory</span>
            </Link>

            <div className="flex flex-wrap items-center gap-3 font-mono text-[11px] tracking-[0.12em] uppercase sm:gap-4">
              <span className="text-[var(--ink-muted)]">
                {STATUS_LABELS[member.membershipStatus]}
              </span>

              {member.isDemo && (
                <span className="border border-[var(--orange)]/40 bg-[var(--orange-soft)] px-2 py-0.5 text-[10px] font-semibold text-[var(--orange-deep)]">
                  Demo Profile
                </span>
              )}
            </div>
          </div>

          {/* Unified Responsive Hero Grid: 1-col Mobile, 2-col Tablet (md) & Desktop (lg) */}
          <div className="grid grid-cols-1 items-center gap-10 md:grid-cols-12 md:gap-10 lg:gap-16">
            <div className="min-w-0 space-y-6 md:col-span-7 md:space-y-7">
              <div className="space-y-3 sm:space-y-4">
                <p
                  data-fade-reveal
                  className="font-mono text-xs font-medium tracking-[0.14em] text-[var(--orange)] uppercase"
                >
                  {member.designation}
                  {member.department ? ` · ${member.department}` : ""}
                </p>

                <div className="overflow-hidden pb-1">
                  <h1
                    data-mask-reveal
                    className="font-display text-[clamp(2.15rem,5.5vw,5.15rem)] font-extrabold tracking-[-0.03em] leading-[1.02] break-words text-[var(--ink-carbon)]"
                  >
                    {member.fullName}
                  </h1>
                </div>
              </div>

              <p
                data-fade-reveal
                className="max-w-xl text-base leading-[1.7] text-[var(--ink-muted)] sm:text-lg"
              >
                {member.shortIntroduction}
              </p>

              <div
                data-fade-reveal
                className="flex flex-wrap items-center gap-6 pt-1 sm:gap-8 sm:pt-2"
              >
                <MagneticElement strength={0.14}>
                  <a
                    href="#about"
                    className="editorial-link gap-2 font-mono text-xs font-semibold tracking-[0.12em] text-[var(--ink-carbon)] uppercase transition-colors hover:text-[var(--orange)]"
                  >
                    <span>About Member</span>
                    <ArrowDown className="h-3.5 w-3.5 text-[var(--orange)]" />
                  </a>
                </MagneticElement>

                <MagneticElement strength={0.14}>
                  <ShareButton
                    url={canonicalUrl}
                    title={`${member.fullName} — ${member.designation} | ${BRAND_CONFIG.platformName}`}
                    text={member.shortIntroduction}
                    label="Share Profile"
                  />
                </MagneticElement>
              </div>
            </div>

            {/* Clean Architectural Portrait Frame (No 3D background panels) */}
            <div
              data-fade-reveal
              className="mx-auto w-full max-w-[330px] sm:max-w-[360px] md:col-span-5 md:ml-auto md:max-w-[390px] lg:max-w-[420px]"
            >
              <MemberPortrait
                fullName={member.fullName}
                profileImage={member.profileImage}
                designation={member.designation}
                size="hero"
              />
            </div>
          </div>
        </HeroMotionGroup>
      </div>
    </section>
  );
}
