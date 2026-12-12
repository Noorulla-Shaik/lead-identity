import fs from "node:fs";
import path from "node:path";
import { validateMembersCollection } from "@/lib/validation";
import type { MemberRecord } from "@/types/member";

const MEMBERS_SNAPSHOT_PATH = path.resolve(process.cwd(), "src/data/members.json");

function loadRuntimeMembers(): MemberRecord[] {
  if (!fs.existsSync(MEMBERS_SNAPSHOT_PATH)) {
    throw new Error(
      `Missing member snapshot at "${MEMBERS_SNAPSHOT_PATH}". Run "npm run sync:members" (with GOOGLE_SHEETS_CSV_URL set) before building or running.`
    );
  }

  const raw = fs.readFileSync(MEMBERS_SNAPSHOT_PATH, "utf8");
  const records = JSON.parse(raw) as MemberRecord[];

  const excludeDemo = process.env.EXCLUDE_DEMO_PROFILES === "true";
  const filtered = excludeDemo
    ? records.filter((member) => !member.isDemo)
    : records;

  validateMembersCollection(filtered);
  return filtered;
}

export function getAllMembers(): MemberRecord[] {
  return loadRuntimeMembers();
}

export function getMemberBySlug(slug: string): MemberRecord | undefined {
  return loadRuntimeMembers().find((member) => member.slug === slug);
}

export function getAllMemberSlugs(): string[] {
  return loadRuntimeMembers().map((member) => member.slug);
}
