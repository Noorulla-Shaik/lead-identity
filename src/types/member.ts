export type MembershipStatus = "active" | "alumni" | "faculty";

export interface ChannelEntry {
  url: string;
  username?: string;
}

export interface MemberSocialLinks {
  linkedin?: string | ChannelEntry;
  github?: string | ChannelEntry;
  instagram?: string | ChannelEntry;
  portfolio?: string | ChannelEntry;
  /** Public professional or club email only — never private personal addresses */
  email?: string;
  x?: string | ChannelEntry;
  other?: Array<{
    label: string;
    url: string;
    username?: string;
  }>;
}

export interface MemberBiography {
  summary: string;
  roleInClub?: string;
}

export interface MemberRecord {
  slug: string;
  fullName: string;
  designation: string;
  department?: string;
  /** Path to approved photograph under /public (e.g. "/images/members/jane.jpg"), or omit for initials placeholder */
  profileImage?: string;
  shortIntroduction: string;
  biography: string | MemberBiography;
  interests?: string;
  membershipStatus: MembershipStatus;
  displayOrder?: number;
  isDemo?: boolean;
  socialLinks?: MemberSocialLinks;
}

export interface PortraitSourceDescriptor {
  sourceUrl: string;
  sourceHash: string;
}
