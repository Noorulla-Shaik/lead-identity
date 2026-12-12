import React from "react";
import type { MemberRecord } from "@/types/member";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { PageTransition } from "@/components/MotionPrimitives";
import { ProfileHero } from "@/components/profile/ProfileHero";
import { AboutSection } from "@/components/profile/AboutSection";
import { ConnectionsSection } from "@/components/profile/ConnectionsSection";
import { resolveMemberChannels } from "@/lib/channels";
import { BRAND_CONFIG } from "@/config/brand";

export function MemberProfileView({ member }: { member: MemberRecord }) {
  const shareTitle = `${member.fullName} — ${member.designation} | ${BRAND_CONFIG.platformName}`;
  const hasChannels = resolveMemberChannels(member).length > 0;

  return (
    <div className="relative flex min-h-screen flex-col">
      <Navbar
        shareSlug={member.slug}
        shareTitle={shareTitle}
        shareText={member.shortIntroduction}
        mode="profile"
        hasChannels={hasChannels}
      />

      <PageTransition className="flex-1">
        <main>
          <ProfileHero member={member} />
          <AboutSection member={member} />
          <ConnectionsSection member={member} />
        </main>
      </PageTransition>

      <Footer
        shareSlug={member.slug}
        shareTitle={shareTitle}
        shareText={member.shortIntroduction}
      />
    </div>
  );
}
