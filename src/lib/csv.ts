import Papa from "papaparse";
import { SOURCE_LABELS, STAGE_LABELS, type Source, type Stage } from "@/lib/domain";

export const CSV_COLUMNS = ["company", "role", "stage", "source", "applied_at", "location", "url", "notes"] as const;

export interface CsvApp {
  company: string;
  role: string;
  stage: Stage;
  source: Source;
  appliedAt: Date | null;
  location: string | null;
  url: string | null;
  notes: string | null;
}

export function toCsv(apps: CsvApp[]): string {
  return Papa.unparse({
    fields: [...CSV_COLUMNS],
    data: apps.map((a) => [
      a.company,
      a.role,
      STAGE_LABELS[a.stage],
      SOURCE_LABELS[a.source],
      a.appliedAt ? a.appliedAt.toISOString().slice(0, 10) : "",
      a.location ?? "",
      a.url ?? "",
      a.notes ?? "",
    ]),
  });
}

const STAGE_ALIASES: Record<string, Stage> = {
  wishlist: "WISHLIST",
  saved: "WISHLIST",
  bookmarked: "WISHLIST",
  applied: "APPLIED",
  application: "APPLIED",
  oa: "ASSESSMENT",
  "oa / assessment": "ASSESSMENT",
  "oa/assessment": "ASSESSMENT",
  assessment: "ASSESSMENT",
  "online assessment": "ASSESSMENT",
  test: "ASSESSMENT",
  interview: "INTERVIEW",
  interviewing: "INTERVIEW",
  offer: "OFFER",
  offered: "OFFER",
  rejected: "REJECTED",
  rejection: "REJECTED",
  declined: "REJECTED",
};

const SOURCE_ALIASES: Record<string, Source> = {
  linkedin: "LINKEDIN",
  naukri: "NAUKRI",
  "naukri.com": "NAUKRI",
  referral: "REFERRAL",
  referred: "REFERRAL",
  "company site": "COMPANY_SITE",
  company_site: "COMPANY_SITE",
  careers: "COMPANY_SITE",
  website: "COMPANY_SITE",
  other: "OTHER",
};

function norm(v: unknown): string {
  return String(v ?? "").trim();
}

export interface ImportResult {
  rows: CsvApp[];
  errors: { line: number; message: string }[];
}

/** Parse a CSV export (ours or a hand-made sheet with similar headers). */
export function fromCsv(text: string): ImportResult {
  const parsed = Papa.parse<Record<string, string>>(text.replace(/^﻿/, ""), {
    header: true,
    skipEmptyLines: "greedy",
    transformHeader: (h) => h.trim().toLowerCase().replace(/[\s-]+/g, "_"),
  });
  const rows: CsvApp[] = [];
  const errors: ImportResult["errors"] = parsed.errors.map((e) => ({ line: (e.row ?? 0) + 2, message: e.message }));

  parsed.data.forEach((r, i) => {
    const line = i + 2; // header is line 1
    const company = norm(r.company ?? r.company_name);
    if (!company) {
      errors.push({ line, message: "missing company" });
      return;
    }
    const stageRaw = norm(r.stage ?? r.status).toLowerCase();
    const stage = stageRaw ? (STAGE_ALIASES[stageRaw] ?? (stageRaw.toUpperCase() in STAGE_LABELS ? (stageRaw.toUpperCase() as Stage) : null)) : "WISHLIST";
    if (!stage) {
      errors.push({ line, message: `unknown stage "${stageRaw}"` });
      return;
    }
    const sourceRaw = norm(r.source).toLowerCase();
    const source = SOURCE_ALIASES[sourceRaw] ?? (sourceRaw.toUpperCase() in SOURCE_LABELS ? (sourceRaw.toUpperCase() as Source) : "OTHER");
    const dateRaw = norm(r.applied_at ?? r.applied ?? r.date_applied ?? r.applied_on);
    let appliedAt: Date | null = null;
    if (dateRaw) {
      const dt = new Date(dateRaw);
      if (Number.isNaN(dt.getTime())) {
        errors.push({ line, message: `bad date "${dateRaw}"` });
        return;
      }
      appliedAt = dt;
    }
    rows.push({
      company,
      role: norm(r.role ?? r.title ?? r.position),
      stage,
      source,
      appliedAt,
      location: norm(r.location) || null,
      url: norm(r.url ?? r.link) || null,
      notes: norm(r.notes) || null,
    });
  });
  return { rows, errors };
}
