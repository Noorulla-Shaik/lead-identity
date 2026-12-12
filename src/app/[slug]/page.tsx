import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BRAND_CONFIG, getCanonicalProfileUrl } from "@/config/brand";
import { getAllMemberSlugs, getMemberBySlug } from "@/lib/members";
import { MemberProfileView } from "@/components/profile/MemberProfileView";

export const dynamicParams = false;

export function generateStaticParams() {
  const slugs = getAllMemberSlugs();
  // Next.js `output: "export"` requires at least one param entry; when 0 members are published,
  // a non-indexed placeholder falls through to `notFound()`.
  if (slugs.length === 0) {
    return [{ slug: "404-placeholder" }];
  }
  return slugs.map((slug) => ({ slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const member = getMemberBySlug(slug);

  if (!member) {
    return {
      title: `Profile Not Found | ${BRAND_CONFIG.platformName}`,
      description: `The requested ${BRAND_CONFIG.clubName} member profile could not be found.`,
    };
  }

  const canonicalUrl = getCanonicalProfileUrl(member.slug);
  const title = `${member.fullName} — ${member.designation} | ${BRAND_CONFIG.platformName}`;
  const description = member.department
    ? `${member.designation} · ${member.department} — ${member.shortIntroduction}`
    : `${member.designation} — ${member.shortIntroduction}`;
  const hasPhoto = Boolean(member.profileImage && member.profileImage.trim());

  return {
    title,
    description,
    alternates: {
      canonical: canonicalUrl,
    },
    openGraph: {
      type: "profile",
      title,
      description,
      url: canonicalUrl,
      siteName: BRAND_CONFIG.platformName,
      ...(hasPhoto && member.profileImage
        ? {
            images: [
              {
                url: member.profileImage,
                alt: `${member.fullName} — ${BRAND_CONFIG.clubName}`,
              },
            ],
          }
        : {}),
    },
    twitter: {
      card: hasPhoto ? "summary_large_image" : "summary",
      title,
      description,
      ...(hasPhoto && member.profileImage ? { images: [member.profileImage] } : {}),
    },
  };
}

export default async function MemberProfilePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const member = getMemberBySlug(slug);

  if (!member) {
    notFound();
  }

  return <MemberProfileView member={member} />;
}
