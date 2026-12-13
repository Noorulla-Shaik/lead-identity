import type { ChannelEntry, MemberRecord } from "@/types/member";
import { isSafeHttpUrl } from "@/lib/validation";

export type ChannelIconKey =
  | "linkedin"
  | "github"
  | "instagram"
  | "portfolio"
  | "email"
  | "x"
  | "other";

export interface ResolvedChannelMeta {
  key: string;
  iconKey: ChannelIconKey;
  platform: string;
  username?: string;
  href: string;
  isExternal: boolean;
}

function extractEntry(
  value: string | ChannelEntry | undefined
): { url: string; username?: string } | null {
  if (!value) return null;
  const rawUrl = typeof value === "string" ? value.trim() : value.url?.trim();
  if (!rawUrl || !isSafeHttpUrl(rawUrl)) return null;

  if (typeof value === "string") {
    try {
      const parsed = new URL(rawUrl);
      const cleanPath = parsed.pathname.replace(/^\/+|\/+$/g, "");
      return {
        url: rawUrl,
        username: cleanPath || parsed.hostname.replace(/^www\./, ""),
      };
    } catch {
      return null;
    }
  }
  return {
    url: rawUrl,
    username: value.username,
  };
}

export function resolveMemberChannels(member: MemberRecord): ResolvedChannelMeta[] {
  const links = member.socialLinks;
  if (!links) return [];

  const channels: ResolvedChannelMeta[] = [];

  const linkedin = extractEntry(links.linkedin);
  if (linkedin) {
    channels.push({
      key: "linkedin",
      iconKey: "linkedin",
      platform: "LinkedIn",
      username: linkedin.username,
      href: linkedin.url,
      isExternal: true,
    });
  }

  const github = extractEntry(links.github);
  if (github) {
    channels.push({
      key: "github",
      iconKey: "github",
      platform: "GitHub",
      username: github.username,
      href: github.url,
      isExternal: true,
    });
  }

  const instagram = extractEntry(links.instagram);
  if (instagram) {
    channels.push({
      key: "instagram",
      iconKey: "instagram",
      platform: "Instagram",
      username: instagram.username,
      href: instagram.url,
      isExternal: true,
    });
  }

  const portfolio = extractEntry(links.portfolio);
  if (portfolio) {
    channels.push({
      key: "portfolio",
      iconKey: "portfolio",
      platform: "Portfolio",
      username: portfolio.username,
      href: portfolio.url,
      isExternal: true,
    });
  }

  if (links.email) {
    channels.push({
      key: "email",
      iconKey: "email",
      platform: "Email",
      username: links.email,
      href: `mailto:${links.email}`,
      isExternal: false,
    });
  }

  const x = extractEntry(links.x);
  if (x) {
    channels.push({
      key: "x",
      iconKey: "x",
      platform: "X",
      username: x.username,
      href: x.url,
      isExternal: true,
    });
  }

  if (links.other) {
    for (const [idx, extra] of links.other.entries()) {
      if (!extra.url || !isSafeHttpUrl(extra.url)) continue;
      channels.push({
        key: `other-${idx}`,
        iconKey: "other",
        platform: extra.label,
        username: extra.username,
        href: extra.url,
        isExternal: true,
      });
    }
  }

  return channels;
}
