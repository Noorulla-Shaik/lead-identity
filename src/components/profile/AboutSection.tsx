import React from "react";
import type { MemberRecord } from "@/types/member";
import { SectionReveal } from "@/components/MotionPrimitives";

export function AboutSection({ member }: { member: MemberRecord }) {
  const summary =
    typeof member.biography === "string"
      ? member.biography
      : member.biography.summary;
  const roleInClub =
    typeof member.biography === "string"
      ? undefined
      : member.biography.roleInClub;
  const interests = member.interests?.trim();

  return (
    <section
      id="about"
      aria-labelledby="about-heading"
      className="relative border-t border-[var(--rule-strong)] bg-[var(--bg-ivory)] py-20 sm:py-24 lg:py-32"
    >
      <div
        aria-hidden="true"
        className="paper-grain pointer-events-none absolute inset-0 z-0 opacity-[0.025]"
      />

      <div className="relative z-10 mx-auto max-w-[1440px] px-4 sm:px-8 lg:px-12">
        <SectionReveal>
          <div className="grid grid-cols-1 gap-8 md:grid-cols-12 md:gap-10 lg:gap-16">
            <div className="md:col-span-4">
              <p className="font-mono text-[11px] font-semibold tracking-[0.18em] text-[var(--orange)] uppercase">
                Profile
              </p>
              <h2
                id="about-heading"
                className="mt-2 font-display text-[clamp(1.75rem,3.4vw,2.65rem)] font-bold tracking-[-0.025em] text-[var(--ink-carbon)]"
              >
                About {member.fullName.split(" ")[0]}
              </h2>
              <span
                aria-hidden="true"
                className="mt-5 block h-[2px] w-12 bg-[var(--orange)]"
              />
            </div>

            <div className="space-y-10 md:col-span-8 lg:space-y-12">
              <p className="max-w-2xl text-base leading-[1.75] text-[var(--ink-carbon)] sm:text-lg lg:text-xl lg:leading-[1.72]">
                {summary}
              </p>

              {(roleInClub || interests) && (
                <div className="grid grid-cols-1 gap-8 border-t border-[var(--rule-hairline)] pt-8 sm:grid-cols-2 sm:gap-10 sm:pt-10">
                  {roleInClub && (
                    <div className="space-y-2.5">
                      <h3 className="font-mono text-[11px] font-semibold tracking-[0.16em] text-[var(--orange)] uppercase">
                        Club Responsibilities
                      </h3>
                      <p className="text-base leading-[1.7] text-[var(--ink-muted)]">
                        {roleInClub}
                      </p>
                    </div>
                  )}

                  {interests && (
                    <div className="space-y-2.5">
                      <h3 className="font-mono text-[11px] font-semibold tracking-[0.16em] text-[var(--ink-carbon)] uppercase">
                        Personal Interests
                      </h3>
                      <p className="text-base leading-[1.7] text-[var(--ink-muted)]">
                        {interests}
                      </p>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </SectionReveal>
      </div>
    </section>
  );
}
