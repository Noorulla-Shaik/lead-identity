"use client";

import React, { useState } from "react";
import { ArrowUpRight, Globe, Mail } from "lucide-react";
import type { MemberRecord } from "@/types/member";
import { MagneticElement, SectionReveal } from "@/components/MotionPrimitives";
import {
  GithubIcon,
  InstagramIcon,
  LinkedinIcon,
  XIcon,
} from "@/components/BrandIcons";
import { type ChannelIconKey, resolveMemberChannels } from "@/lib/channels";

function ChannelPlatformIcon({ iconKey }: { iconKey: ChannelIconKey }) {
  switch (iconKey) {
    case "linkedin":
      return <LinkedinIcon className="h-5 w-5" />;
    case "github":
      return <GithubIcon className="h-5 w-5" />;
    case "instagram":
      return <InstagramIcon className="h-5 w-5" />;
    case "email":
      return <Mail className="h-5 w-5" />;
    case "x":
      return <XIcon className="h-5 w-5" />;
    default:
      return <Globe className="h-5 w-5" />;
  }
}

export function ConnectionsSection({ member }: { member: MemberRecord }) {
  const channels = resolveMemberChannels(member);
  const [activeIdx, setActiveIdx] = useState<number | null>(null);

  if (channels.length === 0) return null;

  return (
    <section
      id="channels"
      aria-labelledby="channels-heading"
      className="relative border-t border-[var(--rule-strong)] bg-[var(--bg-cream)] py-20 sm:py-24 lg:py-32"
    >
      <div
        aria-hidden="true"
        className="paper-grain pointer-events-none absolute inset-0 z-0 opacity-[0.03]"
      />

      <div className="relative z-10 mx-auto max-w-[1440px] px-4 sm:px-8 lg:px-12">
        <SectionReveal>
          <div className="mb-10 flex flex-col justify-between gap-3 sm:mb-12 sm:flex-row sm:items-end lg:mb-16">
            <div>
              <p className="font-mono text-[11px] font-semibold tracking-[0.18em] text-[var(--orange)] uppercase">
                Channels
              </p>
              <h2
                id="channels-heading"
                className="mt-2 font-display text-[clamp(2rem,5vw,4.4rem)] font-bold tracking-[-0.03em] leading-[0.96] text-[var(--ink-carbon)] uppercase"
              >
                LET&apos;S CONNECT.
              </h2>
            </div>

            <p className="font-mono text-xs text-[var(--ink-muted)]">
              Public Channels
            </p>
          </div>

          <ul className="divide-y divide-[var(--rule-hairline)] border-y border-[var(--rule-strong)]">
            {channels.map((channel, index) => {
              const num = String(index + 1).padStart(2, "0");
              const isHighlighted = activeIdx === index;

              return (
                <li key={channel.key}>
                  <a
                    href={channel.href}
                    target={channel.isExternal ? "_blank" : undefined}
                    rel={channel.isExternal ? "noopener noreferrer" : undefined}
                    onPointerEnter={() => setActiveIdx(index)}
                    onPointerLeave={() => setActiveIdx(null)}
                    onFocus={() => setActiveIdx(index)}
                    onBlur={() => setActiveIdx(null)}
                    className="group relative flex items-center justify-between gap-3 py-5 transition-colors duration-300 active:bg-[var(--bg-ivory)]/50 sm:gap-6 sm:py-7"
                  >
                    {/* Animated burnt-orange divider line */}
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute right-0 bottom-0 left-0 h-[2px] origin-left scale-x-0 bg-[var(--orange)] transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-x-100 group-focus-visible:scale-x-100"
                    />

                    <div className="flex min-w-0 items-center gap-3 sm:gap-6">
                      <span className="hidden font-mono text-xs tracking-[0.16em] text-[var(--ink-muted)] transition-colors group-hover:text-[var(--orange)] sm:inline">
                        {num}
                      </span>

                      <span
                        aria-hidden="true"
                        className="hidden text-[var(--concrete)] md:inline"
                      >
                        —
                      </span>

                      {/* Animated platform icon */}
                      <span
                        aria-hidden="true"
                        style={{
                          transform: isHighlighted
                            ? "translateY(-2px) rotate(-6deg)"
                            : "translateY(0px) rotate(0deg)",
                          boxShadow: isHighlighted
                            ? "4px 4px 0px #C83B12"
                            : "2px 2px 0px rgba(21,21,21,0.14)",
                        }}
                        className="flex h-10 w-10 shrink-0 items-center justify-center border border-[var(--ink-carbon)] bg-[var(--bg-ivory)] text-[var(--ink-carbon)] transition-all duration-300 group-hover:border-[var(--orange)] group-hover:bg-[var(--orange)] group-hover:text-[var(--bg-ivory)] sm:h-11 sm:w-11"
                      >
                        <ChannelPlatformIcon iconKey={channel.iconKey} />
                      </span>

                      <div className="min-w-0">
                        <MagneticElement strength={0.1}>
                          <span className="block font-display text-xl font-bold tracking-[-0.02em] text-[var(--ink-carbon)] transition-transform duration-300 group-hover:translate-x-1.5 group-hover:text-[var(--orange)] sm:text-3xl lg:text-4xl">
                            {channel.platform}
                          </span>
                        </MagneticElement>

                        {/* Stacked username on mobile (<640px) so it never overlaps */}
                        {channel.username && (
                          <span className="mt-0.5 block truncate font-mono text-xs text-[var(--ink-muted)] sm:hidden">
                            {channel.username}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-3 sm:gap-5">
                      {channel.username && (
                        <span className="hidden font-mono text-xs tracking-wide text-[var(--ink-muted)] transition-colors group-hover:text-[var(--ink-carbon)] sm:inline">
                          {channel.username}
                        </span>
                      )}
                      <ArrowUpRight className="h-5 w-5 text-[var(--ink-carbon)] transition-transform duration-300 group-hover:translate-x-1 group-hover:-translate-y-1 group-hover:text-[var(--orange)] sm:h-6 sm:w-6" />
                    </div>
                  </a>
                </li>
              );
            })}
          </ul>
        </SectionReveal>
      </div>
    </section>
  );
}
