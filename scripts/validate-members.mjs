import fs from "node:fs";
import path from "node:path";
import { RESERVED_ROUTE_SLUGS, SLUG_REGEX } from "./lib/sheets-sync.mjs";

const dataPath = path.resolve(process.cwd(), "src/data/members.json");

if (!fs.existsSync(dataPath)) {
  console.error(`[validate-members] Missing data file at ${dataPath}`);
  process.exit(1);
}

let members;
try {
  members = JSON.parse(fs.readFileSync(dataPath, "utf8"));
} catch (error) {
  console.error("[validate-members] Invalid JSON in src/data/members.json:", error.message);
  process.exit(1);
}

if (!Array.isArray(members)) {
  console.error("[validate-members] src/data/members.json must contain an array.");
  process.exit(1);
}

const excludeDemo = process.env.EXCLUDE_DEMO_PROFILES === "true";
const activeDataset = excludeDemo ? members.filter((m) => !m.isDemo) : members;

const seenSlugs = new Set();
const errors = [];

for (const [index, member] of activeDataset.entries()) {
  const label = member?.fullName || `entry #${index}`;

  if (!member.slug || !SLUG_REGEX.test(member.slug)) {
    errors.push(
      `Invalid slug "${member.slug}" for ${label}. Expected lowercase kebab-case.`
    );
  } else if (RESERVED_ROUTE_SLUGS.has(member.slug)) {
    errors.push(`Reserved route slug "${member.slug}" cannot be used for ${label}.`);
  } else if (seenSlugs.has(member.slug)) {
    errors.push(`Duplicate slug "${member.slug}" found.`);
  } else {
    seenSlugs.add(member.slug);
  }

  for (const field of ["fullName", "designation", "shortIntroduction"]) {
    if (!member[field] || typeof member[field] !== "string" || !member[field].trim()) {
      errors.push(`Member "${member.slug || label}" is missing required field "${field}".`);
    }
  }

  if (!["active", "alumni", "faculty"].includes(member.membershipStatus)) {
    errors.push(
      `Member "${member.slug || label}" has invalid membershipStatus "${member.membershipStatus}".`
    );
  }

  const bioText =
    typeof member.biography === "string"
      ? member.biography
      : member.biography?.summary;

  if (!bioText || typeof bioText !== "string" || !bioText.trim()) {
    errors.push(`Member "${member.slug || label}" must include biography.`);
  }

  if (typeof member.profileImage === "string" && member.profileImage.trim().startsWith("/")) {
    const cleanRel = path.posix.normalize(member.profileImage.trim());
    const publicRoot = path.resolve(process.cwd(), "public");
    const fullImgPath = path.resolve(publicRoot, `.${cleanRel}`);
    if (
      !cleanRel.startsWith("/images/") ||
      cleanRel.includes("..") ||
      !fullImgPath.startsWith(publicRoot + path.sep) ||
      !fs.existsSync(fullImgPath)
    ) {
      errors.push(
        `Member "${member.slug || label}" references missing or invalid local photograph "${member.profileImage}".`
      );
    }
  }
}

if (errors.length > 0) {
  console.error("[validate-members] Validation failed:");
  for (const err of errors) {
    console.error(`  - ${err}`);
  }
  process.exit(1);
}

console.log(
  `[validate-members] Validated ${activeDataset.length} profile(s)${
    excludeDemo ? " (demo records excluded)" : ""
  }.`
);
