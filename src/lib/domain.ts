// Pure domain helpers shared by the UI, the sync job and tests.
// The string unions mirror the Prisma enums so this file has no database dependency.

export const STAGES = ["WISHLIST", "APPLIED", "ASSESSMENT", "INTERVIEW", "OFFER", "REJECTED"] as const;
export type Stage = (typeof STAGES)[number];

export const STAGE_LABELS: Record<Stage, string> = {
  WISHLIST: "Wishlist",
  APPLIED: "Applied",
  ASSESSMENT: "OA / Assessment",
  INTERVIEW: "Interview",
  OFFER: "Offer",
  REJECTED: "Rejected",
};

export const SOURCES = ["LINKEDIN", "NAUKRI", "REFERRAL", "COMPANY_SITE", "OTHER"] as const;
export type Source = (typeof SOURCES)[number];

export const SOURCE_LABELS: Record<Source, string> = {
  LINKEDIN: "LinkedIn",
  NAUKRI: "Naukri",
  REFERRAL: "Referral",
  COMPANY_SITE: "Company site",
  OTHER: "Other",
};

export const CATEGORIES = [
  "APPLICATION_CONFIRMATION",
  "ASSESSMENT_INVITE",
  "INTERVIEW_INVITE",
  "REJECTION",
  "OFFER",
  "IRRELEVANT",
] as const;
export type EmailCategory = (typeof CATEGORIES)[number];

export const CATEGORY_LABELS: Record<EmailCategory, string> = {
  APPLICATION_CONFIRMATION: "Application confirmation",
  ASSESSMENT_INVITE: "Assessment invite",
  INTERVIEW_INVITE: "Interview invite",
  REJECTION: "Rejection",
  OFFER: "Offer",
  IRRELEVANT: "Irrelevant",
};

export const CATEGORY_TO_STAGE: Record<EmailCategory, Stage | null> = {
  APPLICATION_CONFIRMATION: "APPLIED",
  ASSESSMENT_INVITE: "ASSESSMENT",
  INTERVIEW_INVITE: "INTERVIEW",
  REJECTION: "REJECTED",
  OFFER: "OFFER",
  IRRELEVANT: null,
};

/** Pipeline order. REJECTED is terminal and handled separately. */
const PIPELINE_ORDER: Record<Stage, number> = {
  WISHLIST: 0,
  APPLIED: 1,
  ASSESSMENT: 2,
  INTERVIEW: 3,
  OFFER: 4,
  REJECTED: 5,
};

export function stageRank(stage: Stage): number {
  return PIPELINE_ORDER[stage];
}

/**
 * Should an email-driven change move a card from `current` to `target`?
 * Emails only move cards forward; a rejection can close any open card except an offer.
 * Manual drags in the UI are never restricted by this.
 */
export function shouldAdvance(current: Stage, target: Stage): boolean {
  if (current === target) return false;
  if (current === "REJECTED") return false;
  if (target === "REJECTED") return current !== "OFFER";
  return PIPELINE_ORDER[target] > PIPELINE_ORDER[current];
}

/** Is this stage a reply from the company (used for response rate / days to response)? */
export function isResponseStage(stage: Stage): boolean {
  return stage === "ASSESSMENT" || stage === "INTERVIEW" || stage === "OFFER" || stage === "REJECTED";
}

const COMPANY_SUFFIXES = [
  "private limited",
  "pvt ltd",
  "pvt",
  "limited",
  "ltd",
  "inc",
  "llc",
  "llp",
  "corp",
  "corporation",
  "co",
  "gmbh",
  "plc",
  "technologies",
  "technology",
  "labs",
  "software",
  "solutions",
  "systems",
  "india",
  "careers",
  "recruiting",
  "talent acquisition",
  "hiring team",
  "team",
];

/** Normalise a company name for matching: "The Acme Technologies Pvt. Ltd." -> "acme". */
export function normalizeCompany(name: string): string {
  let s = name.toLowerCase().replace(/&/g, " and ").replace(/\./g, "").replace(/[^a-z0-9 ]+/g, " ");
  s = s.replace(/\s+/g, " ").trim();
  s = s.replace(/^the /, "");
  let changed = true;
  while (changed) {
    changed = false;
    for (const suffix of COMPANY_SUFFIXES) {
      if (s.endsWith(" " + suffix) && s.length > suffix.length + 1) {
        s = s.slice(0, -(suffix.length + 1)).trim();
        changed = true;
      }
    }
  }
  return s.replace(/\s+/g, " ").trim();
}

/** Token overlap between two role titles, 0..1. */
export function roleSimilarity(a: string, b: string): number {
  const tok = (s: string) =>
    new Set(
      s
        .toLowerCase()
        .replace(/[^a-z0-9 ]+/g, " ")
        .split(/\s+/)
        .filter((w) => w.length > 1 && !["the", "and", "of", "for", "role", "position"].includes(w)),
    );
  const A = tok(a);
  const B = tok(b);
  if (A.size === 0 || B.size === 0) return 0;
  let inter = 0;
  for (const w of A) if (B.has(w)) inter++;
  return inter / (A.size + B.size - inter);
}

export function isStage(v: unknown): v is Stage {
  return typeof v === "string" && (STAGES as readonly string[]).includes(v);
}

export function isSource(v: unknown): v is Source {
  return typeof v === "string" && (SOURCES as readonly string[]).includes(v);
}
