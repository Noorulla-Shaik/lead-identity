import type { MemberRecord } from "@/types/member";

export const RESERVED_ROUTE_SLUGS = new Set([
  "404",
  "500",
  "not-found",
  "api",
  "admin",
  "login",
  "auth",
  "members",
  "member",
  "team",
  "teams",
  "directory",
  "about",
  "contact",
  "privacy",
  "terms",
  "sitemap",
  "sitemap.xml",
  "robots",
  "robots.txt",
  "favicon.ico",
  "_next",
  "images",
  "brand",
  "og",
]);

export const SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isSafeHttpUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

const SAFE_RUNTIME_PORTRAIT_REGEX =
  /^\/api\/portraits\/[a-z0-9]+(?:-[a-z0-9]+)*(?:\?v=[a-f0-9]{12})?$/;

export function isSafePortraitSrc(rawSrc: string): boolean {
  const clean = rawSrc.trim();
  if (!clean) return true;
  if (clean.startsWith("/images/") && !clean.includes("..")) {
    return true;
  }
  if (SAFE_RUNTIME_PORTRAIT_REGEX.test(clean)) {
    return true;
  }
  return isSafeHttpUrl(clean) && clean.startsWith("https://");
}

export function validateMembersCollection(members: MemberRecord[]): void {
  if (!Array.isArray(members)) {
    throw new Error("Member dataset must be an array.");
  }

  const seenSlugs = new Set<string>();

  for (const [index, member] of members.entries()) {
    const label = member.fullName || `Index ${index}`;

    if (!member.slug || !SLUG_REGEX.test(member.slug)) {
      throw new Error(
        `Invalid slug "${member.slug}" for "${label}". Slugs must be lowercase kebab-case (e.g. "shaik-noorulla").`
      );
    }

    if (RESERVED_ROUTE_SLUGS.has(member.slug)) {
      throw new Error(
        `Slug "${member.slug}" for "${label}" collides with a reserved route name.`
      );
    }

    if (seenSlugs.has(member.slug)) {
      throw new Error(`Duplicate member slug detected: "${member.slug}".`);
    }
    seenSlugs.add(member.slug);

    for (const field of ["fullName", "designation", "shortIntroduction"] as const) {
      const value = member[field];
      if (!value || typeof value !== "string" || value.trim().length === 0) {
        throw new Error(`Member "${member.slug}" is missing required field "${field}".`);
      }
    }

    if (!["active", "alumni", "faculty"].includes(member.membershipStatus)) {
      throw new Error(
        `Member "${member.slug}" has invalid membershipStatus "${member.membershipStatus}".`
      );
    }

    const bioText =
      typeof member.biography === "string"
        ? member.biography
        : member.biography?.summary;

    if (!bioText || typeof bioText !== "string" || !bioText.trim()) {
      throw new Error(`Member "${member.slug}" must include biography content.`);
    }

    if (member.profileImage && !isSafePortraitSrc(member.profileImage)) {
      throw new Error(`Member "${member.slug}" has an unsafe profileImage path.`);
    }

    const links = member.socialLinks;
    if (links) {
      for (const platform of ["linkedin", "github", "instagram", "portfolio", "x"] as const) {
        const entry = links[platform];
        const rawUrl = typeof entry === "string" ? entry : entry?.url;
        if (rawUrl && !isSafeHttpUrl(rawUrl)) {
          throw new Error(`Member "${member.slug}" has an unsafe URL in "${platform}".`);
        }
      }
      if (links.email && !EMAIL_REGEX.test(links.email)) {
        throw new Error(`Member "${member.slug}" has an invalid email "${links.email}".`);
      }
      if (links.other) {
        for (const extra of links.other) {
          if (!extra.url || !isSafeHttpUrl(extra.url)) {
            throw new Error(`Member "${member.slug}" has an unsafe URL in "other" channels.`);
          }
        }
      }
    }
  }
}
