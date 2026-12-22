import type { EmailCategory, Source } from "@/lib/domain";
import { parseFrom } from "@/lib/email-text";
import type { Classification, EmailInput } from "./types";

type Pattern = { re: RegExp; w: number };

// Weighted signals per category. Subject matches count double (see scoreCategory).
const SIGNALS: Record<"OFFER" | "REJECTION" | "INTERVIEW" | "ASSESSMENT" | "APPLICATION_CONFIRMATION", Pattern[]> = {
  OFFER: [
    { re: /\boffer letter\b/i, w: 4 },
    { re: /\b(?:job|employment) offer\b/i, w: 3 },
    { re: /\boffer of employment\b/i, w: 4 },
    { re: /\b(?:delighted|excited|happy|pleased|thrilled) to (?:extend|offer) you\b/i, w: 4 },
    { re: /\bextend (?:you )?an offer\b/i, w: 4 },
    { re: /\bcompensation (?:package|details)\b/i, w: 1 },
    { re: /\bwelcome (?:you )?to the team\b/i, w: 1 },
  ],
  REJECTION: [
    { re: /\bregret to inform\b/i, w: 4 },
    { re: /\b(?:decided|chosen|elected) (?:not to|to not) (?:move|proceed|progress|pursue)\b/i, w: 4 },
    { re: /\b(?:decided|chosen) to (?:move|go) forward with (?:other|another) candidate/i, w: 4 },
    { re: /\b(?:will|would) not be (?:moving|proceeding|progressing)\b/i, w: 4 },
    { re: /\bnot (?:be )?(?:moving|proceeding) forward with your (?:application|candidacy)\b/i, w: 4 },
    { re: /\b(?:won't|will not) be (?:taking|progressing) your application\b/i, w: 4 },
    { re: /\bpursue other candidates\b/i, w: 4 },
    { re: /\bother candidates whose (?:skills|experience|qualifications)\b/i, w: 3 },
    { re: /\bposition has (?:now )?been filled\b/i, w: 3 },
    { re: /\b(?:have|has) not been selected\b/i, w: 4 },
    { re: /\bunfortunately\b/i, w: 1 },
    { re: /\bwish you (?:the best|success|all the best|luck) in your (?:job )?search\b/i, w: 2 },
  ],
  INTERVIEW: [
    { re: /\binterview invitation\b/i, w: 4 },
    { re: /\binvit(?:e|ation|ing) you (?:to|for) (?:an? )?(?:\w+ )?(?:interview|conversation|call|chat)\b/i, w: 4 },
    { re: /\bschedule (?:an?|your|the) (?:\w+ )?(?:interview|call|chat|conversation|screen)\b/i, w: 3 },
    { re: /\b(?:phone|recruiter|technical|onsite|on-site|virtual|hr|final|first|second|panel) (?:interview|screen|round)\b/i, w: 3 },
    { re: /\binterview (?:slot|schedule|scheduled|confirmation|details|availability)\b/i, w: 3 },
    { re: /\b(?:calendly\.com|goodtime\.io|your availability|available time slots?)\b/i, w: 1 },
    { re: /\binterview\b/i, w: 1 },
  ],
  ASSESSMENT: [
    { re: /\b(?:online|coding|technical|programming|aptitude|cognitive) (?:assessment|test|challenge|exercise)\b/i, w: 4 },
    { re: /\b(?:hackerrank|codility|hackerearth|codesignal|testgorilla|mettl|karat|coderbyte|imocha|hirevue)\b/i, w: 3 },
    { re: /\btake[- ]home (?:assignment|exercise|challenge|test)\b/i, w: 4 },
    { re: /\bcomplete (?:the|this|your|an?) (?:\w+ )?(?:assessment|assignment|test|challenge)\b/i, w: 3 },
    { re: /\b(?:OA)\b/, w: 2 },
    { re: /\bassessment\b/i, w: 1 },
  ],
  APPLICATION_CONFIRMATION: [
    { re: /\bthank(?:s| you) for (?:applying|your application|submitting your application)\b/i, w: 3 },
    { re: /\b(?:we(?:'ve| have)|has been|have been) received?\b.{0,30}\bapplication\b/i, w: 3 },
    { re: /\b(?:received|receipt of) your application\b/i, w: 3 },
    { re: /\bapplication (?:has been |was )?(?:received|submitted|sent)\b/i, w: 3 },
    { re: /\byour application was sent to\b/i, w: 4 },
    { re: /\byou(?:'ve| have) (?:successfully )?applied\b/i, w: 3 },
    { re: /\bapplied (?:to|for)\b/i, w: 1 },
    { re: /\bthank(?:s| you) for your interest in\b/i, w: 1 },
  ],
};

/** Signals that a message is a newsletter / job alert / marketing, not about one application. */
const IRRELEVANT_SIGNALS: Pattern[] = [
  { re: /\bjob alerts?\b/i, w: 3 },
  { re: /\b(?:new )?jobs? (?:you may be interested in|recommended for you|for you|matching your)\b/i, w: 3 },
  { re: /\b\d+\+? new jobs\b/i, w: 3 },
  { re: /\b(?:recommended|suggested) jobs\b/i, w: 3 },
  { re: /\b(?:webinar|newsletter|weekly digest|% off|sale ends|verification code|one[- ]time password|otp)\b/i, w: 3 },
  { re: /\bwho viewed your profile\b/i, w: 3 },
];

/**
 * Background / employment verification. These come from screening vendors, usually after an
 * offer (or right before one). There is no stage for them, so the rules propose "Offer" with
 * low confidence: always a review item, never an automatic move.
 */
const BACKGROUND_SIGNALS: Pattern[] = [
  { re: /\bbackground (?:verification|check|screening)s?\b/i, w: 3 },
  { re: /\bBGV\b/, w: 3 },
  { re: /\bpre-?employment (?:screening|check|verification)\b/i, w: 3 },
  { re: /\b(?:employment|education|address|reference|identity) (?:verification|check)\b/i, w: 2 },
];
export const BACKGROUND_CHECK_CONFIDENCE = 0.55;

/** Category priority for tie-breaks: a rejection that also says "thank you for applying" is a rejection. */
const PRIORITY: EmailCategory[] = ["OFFER", "REJECTION", "INTERVIEW_INVITE", "ASSESSMENT_INVITE", "APPLICATION_CONFIRMATION"];

const JOB_WORDS = /\b(application|applied|applying|candidate|candidacy|position|role|interview|assessment|recruit\w*|hiring|offer)\b/i;

const KEY: Record<string, Exclude<EmailCategory, "IRRELEVANT">> = {
  OFFER: "OFFER",
  REJECTION: "REJECTION",
  INTERVIEW: "INTERVIEW_INVITE",
  ASSESSMENT: "ASSESSMENT_INVITE",
  APPLICATION_CONFIRMATION: "APPLICATION_CONFIRMATION",
};

function score(patterns: Pattern[], subject: string, body: string): number {
  let s = 0;
  for (const p of patterns) {
    if (p.re.test(subject)) s += p.w * 2;
    else if (p.re.test(body)) s += p.w;
  }
  return s;
}

// ---------- extraction ----------

/** Sending domains that belong to job boards / ATS vendors, not to the employer. */
const PLATFORM_DOMAINS = [
  "greenhouse.io",
  "greenhouse-mail.io",
  "lever.co",
  "hire.lever.co",
  "myworkday.com",
  "myworkdayjobs.com",
  "ashbyhq.com",
  "smartrecruiters.com",
  "icims.com",
  "jobvite.com",
  "workable.com",
  "taleo.net",
  "successfactors.com",
  "linkedin.com",
  "naukri.com",
  "indeed.com",
  "hackerrank.com",
  "hackerrankforwork.com",
  "codility.com",
  "hackerearth.com",
  "codesignal.com",
  "mettl.com",
  "instahyre.com",
  "wellfound.com",
  "angel.co",
  "gmail.com",
  "outlook.com",
  "yahoo.com",
  "calendly.com",
  "goodtime.io",
];

/** Background-check vendors: they write on an employer's behalf, so their name is never the company. */
const VERIFICATION_DOMAINS = [
  "ongrid.in",
  "authbridge.com",
  "springverify.com",
  "idfy.com",
  "firstadvantage.com",
  "hireright.com",
  "sterlingcheck.com",
  "checkr.com",
  "certn.co",
  "accuratebackground.com",
  "goodhire.com",
];

function isVerificationDomain(domain: string): boolean {
  return VERIFICATION_DOMAINS.some((d) => domain === d || domain.endsWith("." + d));
}

/**
 * Domains many companies send through (job boards, ATS vendors, background-check vendors,
 * webmail). Never learn a sender rule for these: it would apply to every employer.
 */
export function isSharedSenderDomain(domain: string): boolean {
  return isPlatformDomain(domain) || isVerificationDomain(domain);
}

const GENERIC_SENDER_NAMES =
  /^(?:no-?reply|noreply|do not reply|donotreply|notifications?|jobs?|careers?|recruiting|talent|hr|hiring|linkedin|naukri|indeed|greenhouse|lever|workday|ashby|hackerrank|codility|codesignal|team)$/i;

function isPlatformDomain(domain: string): boolean {
  return PLATFORM_DOMAINS.some((d) => domain === d || domain.endsWith("." + d));
}

const COMPANY_TAIL = String.raw`([A-Z0-9][\w&'-]*(?:\.[A-Za-z]+)?(?:[ \t]+(?:[A-Z0-9&][\w&'-]*|of|and|de|la))*)`;

// Tried in order (most specific first) against subject, then body. Group 1 is the company.
const COMPANY_PATTERNS: RegExp[] = [
  new RegExp(String.raw`your application was sent to ${COMPANY_TAIL}`, "i"),
  new RegExp(String.raw`(?:on behalf of|initiated by|requested by|engaged by|instructed by|authori[sz]ed by) ${COMPANY_TAIL}`),
  new RegExp(String.raw`(?:position|role|opening|internship|job) (?:at|with) ${COMPANY_TAIL}`),
  new RegExp(String.raw`(?:applied|applying|application) (?:to|for) (?:the )?[A-Z][\w /&+#.-]{1,60}? at ${COMPANY_TAIL}`),
  new RegExp(String.raw`(?:interest in|offer from|interview with|career at|careers at|joining|join) ${COMPANY_TAIL}`),
  new RegExp(String.raw`(?:applying|applied|application) (?:to|at|with) ${COMPANY_TAIL}`),
  new RegExp(String.raw`^${COMPANY_TAIL}[ \t]*(?:[-|:–][ \t]*)(?:interview|online assessment|assessment|application|offer|your application|schedule)`, "i"),
  new RegExp(String.raw`(?:here at|team at|we at|everyone at) ${COMPANY_TAIL}`),
];

const ROLE_WORDS = String.raw`([A-Z][\w/&+#.-]*(?:[ \t]+(?:[A-Z(][\w/&+#.()-]*|[IVX]+|\d+|of|and|-|–))*)`;
const ROLE_PATTERNS: RegExp[] = [
  new RegExp(String.raw`(?:for|of|to|in) (?:the|our) ${ROLE_WORDS} (?:position|role|opening|job|internship)\b`),
  new RegExp(String.raw`(?:for|of) (?:the )?(?:position|role) of ${ROLE_WORDS}`),
  new RegExp(String.raw`[Yy]our application was sent to [^\n]+\n+[ \t]*${ROLE_WORDS}[ \t]*$`, "m"),
  new RegExp(String.raw`(?:application|applying|applied) (?:for|to) (?:the )?${ROLE_WORDS} (?:at|with|position|role)\b`),
  new RegExp(String.raw`(?:position|role|job title|opening)[ \t]*[:–][ \t]*${ROLE_WORDS}`),
  new RegExp(String.raw`\bfor (?:the )?${ROLE_WORDS} (?:at|with) [A-Z]`),
  new RegExp(String.raw`(?:[Aa]ssessment|[Ii]nterview|[Oo]ffer [Ll]etter|[Oo]ffer) (?:for|-|–) (?:the )?${ROLE_WORDS}(?: at [A-Z][\w ]*)?$`, "m"),
];

const TRAILING_JUNK = /\s+(?:position|role|team|and|for|the|is|has|we|our|on|in|-)$/i;

function cleanCompany(raw: string | undefined): string | null {
  if (!raw) return null;
  let s = raw.split(/[.!?](?:\s|$)/)[0].replace(/[.,!:;]+$/, "").trim();
  s = s.replace(/\s+(?:for|as|and|on|in|is|was|has|we|via)\b.*$/, "").trim();
  while (TRAILING_JUNK.test(s)) s = s.replace(TRAILING_JUNK, "").trim();
  s = s.replace(/'s$/, "");
  if (s.length < 2 || s.length > 60) return null;
  if (/^(?:the|our|your|this|a|an|we|us|you|it|LinkedIn|Naukri|Indeed|Workday|Greenhouse|Lever)$/i.test(s)) return null;
  return s;
}

function cleanRole(raw: string | undefined): string | null {
  if (!raw) return null;
  let s = raw.trim().replace(/[.,!:;]+$/, "");
  while (TRAILING_JUNK.test(s)) s = s.replace(TRAILING_JUNK, "").trim();
  if (s.length < 2 || s.length > 80) return null;
  if (/^(?:Hi|Hello|Dear|Thank|Thanks|We|Your|You|Unfortunately|Congratulations|Application|Interview)\b/.test(s)) return null;
  return s;
}

function companyFromSender(from: string): string | null {
  const { name, address, domain } = parseFrom(from);
  if (isVerificationDomain(domain)) return null;
  // Workday: "acme@myworkday.com" -> local part is the tenant
  if (domain.endsWith("myworkday.com")) {
    const local = address.split("@")[0];
    if (local && !/^(?:no-?reply|notifications?)$/.test(local)) return titleCase(local.replace(/[._-]+/g, " "));
  }
  const display = name
    .replace(/\b(?:careers?|recruiting|recruitment|talent(?: acquisition)?|hiring(?: team)?|hr|jobs|team|via \w+|no-?reply|notifications?|people|ta)\b/gi, "")
    .replace(/[@|·•-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (display && !GENERIC_SENDER_NAMES.test(display) && !isPlatformDomain(domain || "x")) return display;
  if (display && !GENERIC_SENDER_NAMES.test(display) && isPlatformDomain(domain)) {
    // ATS mail usually carries the employer as display name ("Acme Hiring Team" via greenhouse)
    if (!/^(?:linkedin|naukri|indeed|hackerrank|codility|codesignal|hackerearth|mettl)/i.test(display)) return display;
  }
  if (domain && !isPlatformDomain(domain)) {
    const parts = domain.split(".");
    const core = parts.length >= 3 && ["co", "com", "ac", "org"].includes(parts[parts.length - 2]) ? parts[parts.length - 3] : parts[parts.length - 2];
    if (core && !/^(?:mail|email|e|mg|jobs|careers|hire)$/.test(core)) return titleCase(core);
  }
  return null;
}

function titleCase(s: string): string {
  return s.replace(/\b\w/g, (c) => c.toUpperCase());
}

export function extractCompany(email: EmailInput): string | null {
  for (const re of COMPANY_PATTERNS) {
    for (const text of [email.subject, email.body]) {
      const m = text.match(re);
      const c = cleanCompany(m?.[1]);
      if (c) return c;
    }
  }
  return companyFromSender(email.from);
}

export function extractRole(email: EmailInput): string | null {
  for (const re of ROLE_PATTERNS) {
    for (const text of [email.subject, email.body]) {
      const m = text.match(re);
      const r = cleanRole(m?.[1]);
      if (r) return r;
    }
  }
  return null;
}

export function detectSource(email: EmailInput): Source | null {
  const { domain } = parseFrom(email.from);
  if (domain.endsWith("linkedin.com")) return "LINKEDIN";
  if (domain.endsWith("naukri.com")) return "NAUKRI";
  if (/\breferr(?:al|ed)\b/i.test(email.subject + " " + email.body)) return "REFERRAL";
  return null;
}

// ---------- main ----------

export function classifyWithRules(email: EmailInput): Classification {
  const subject = email.subject ?? "";
  const body = email.body ?? "";
  const senderDomain = parseFrom(email.from).domain || null;

  const scores = Object.entries(SIGNALS).map(([k, patterns]) => ({ cat: KEY[k], s: score(patterns, subject, body) }));
  scores.sort((a, b) => b.s - a.s || PRIORITY.indexOf(a.cat) - PRIORITY.indexOf(b.cat));

  const noise = score(IRRELEVANT_SIGNALS, subject, body);
  const background = score(BACKGROUND_SIGNALS, subject, body) + (senderDomain && isVerificationDomain(senderDomain) ? 3 : 0);
  const top = scores[0];
  const second = scores[1];

  const base = {
    company: extractCompany(email),
    role: extractRole(email),
    source: detectSource(email),
    senderDomain,
  };

  // Background verification with no stronger signal (an explicit offer or rejection wins)
  if (background >= 3 && top.s < 6) {
    return { ...base, category: "OFFER", confidence: BACKGROUND_CHECK_CONFIDENCE, note: "background check, usually after an offer" };
  }

  // Nothing job-specific matched
  if (top.s < 2) {
    const jobish = JOB_WORDS.test(subject) || JOB_WORDS.test(body);
    return { ...base, category: "IRRELEVANT", confidence: noise > 0 || !jobish ? 0.9 : 0.4 };
  }

  // Job alert digests mention "apply", "position" etc. everywhere; treat strong noise as irrelevant
  if (noise >= 6 && top.s < 8) {
    return { ...base, category: "IRRELEVANT", confidence: 0.85 };
  }

  // Rejections often contain confirmation language; offers/rejections override weaker categories.
  let cat = top.cat;
  if (top.cat === "APPLICATION_CONFIRMATION" && scores.find((x) => x.cat === "REJECTION")!.s >= 4) cat = "REJECTION";

  const margin = top.s - (second?.s ?? 0);
  let confidence: number;
  if (top.s >= 6 && margin >= 3) confidence = 0.92;
  else if (top.s >= 4 && margin >= 2) confidence = 0.82;
  else if (top.s >= 4) confidence = 0.65;
  else confidence = 0.5;
  if (noise > 0) confidence -= 0.15;
  if (!base.company) confidence = Math.min(confidence, 0.6);

  return { ...base, category: cat, confidence: Math.max(0.05, Math.min(0.99, confidence)) };
}
