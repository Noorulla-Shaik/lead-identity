"use client";

import React from "react";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import type { MemberRecord } from "@/types/member";
import { MemberPortrait } from "@/components/MemberPortrait";
import { MagneticElement, SectionReveal } from "@/components/MotionPrimitives";

export function DirectoryClient({ members }: { members: MemberRecord[] }) {
  return (
    <section
      id="directory"
      aria-labelledby="directory-heading"
      className="relative border-t border-[var(--rule-strong)] bg-[var(--bg-cream)] py-20 sm:py-24 lg:py-32"
    >
      <div
        aria-hidden="true"
        className="paper-grain pointer-events-none absolute inset-0 z-0 opacity-[0.03]"
      />

      <div className="relative z-10 mx-auto max-w-[1440px] px-4 sm:px-8 lg:px-12">
        <SectionReveal>
          <div className="mb-12 flex flex-col justify-between gap-3 sm:mb-16 sm:flex-row sm:items-end">
            <div>
              <p className="font-mono text-[11px] font-semibold tracking-[0.18em] text-[var(--orange)] uppercase">
                Directory
              </p>
              <h2
                id="directory-heading"
                className="mt-2 font-display text-[clamp(2rem,4.5vw,3.25rem)] font-bold tracking-[-0.025em] text-[var(--ink-carbon)]"
              >
                Member Profiles
              </h2>
            </div>

            <p className="font-mono text-xs text-[var(--ink-muted)]">
              {String(members.length).padStart(2, "0")} Records Indexed
            </p>
          </div>

          {members.length === 0 ? (
            <div className="border-y border-[var(--rule-strong)] py-16">
              <p className="font-mono text-xs tracking-[0.14em] text-[var(--ink-muted)] uppercase">
                No published member profiles in the Members worksheet yet.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-x-8 gap-y-12 sm:grid-cols-2 sm:gap-y-14 lg:grid-cols-4">
              {members.map((member, index) => {
                const num = String(index + 1).padStart(2, "0");
                const staggeredOffset = index % 2 === 1 ? "lg:mt-12" : "";

                return (
                  <article key={member.slug} className={staggeredOffset}>
                    <Link
                      href={`/${member.slug}`}
                      className="group block space-y-4 focus-visible:outline-none sm:space-y-5"
                    >
                      <div className="flex items-center justify-between border-b border-[var(--rule-strong)] pb-2.5 font-mono text-[11px] tracking-[0.14em] text-[var(--ink-muted)] uppercase">
                        <span>{num}</span>
                        {member.isDemo ? (
                          <span className="font-semibold text-[var(--orange)]">Demo</span>
                        ) : (
                          <span>{member.membershipStatus}</span>
                        )}
                      </div>

                      <div className="transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:-translate-y-1.5">
                        <MemberPortrait
                          fullName={member.fullName}
                          profileImage={member.profileImage}
                          size="directory"
                        />
                      </div>

                      <div className="flex items-start justify-between gap-3 pt-0.5">
                        <div className="min-w-0">
                          <MagneticElement strength={0.1}>
                            <h3 className="font-display text-lg font-bold tracking-[-0.02em] text-[var(--ink-carbon)] transition-all duration-300 group-hover:translate-x-1 group-hover:text-[var(--orange)] sm:text-xl">
                              {member.fullName}
                            </h3>
                          </MagneticElement>
                          <p className="mt-1 text-sm leading-relaxed text-[var(--ink-muted)]">
                            {member.designation}
                          </p>
                        </div>

                        <ArrowUpRight className="mt-1 h-4 w-4 shrink-0 text-[var(--ink-carbon)] transition-all duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[var(--orange)]" />
                      </div>
                    </Link>
                  </article>
                );
              })}
            </div>
          )}
        </SectionReveal>
      </div>
    </section>
  );
}
