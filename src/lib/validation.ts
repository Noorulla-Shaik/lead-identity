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
  }
}
