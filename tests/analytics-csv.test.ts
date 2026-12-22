import { describe, expect, it } from "vitest";
import { computeAnalytics, weekStart, type AnalyticsApp } from "@/lib/analytics";
import { fromCsv, toCsv, type CsvApp } from "@/lib/csv";

const D = (s: string) => new Date(s + "T00:00:00Z");

describe("analytics", () => {
  const apps: AnalyticsApp[] = [
    { id: "1", stage: "INTERVIEW", source: "LINKEDIN", appliedAt: D("2026-12-01"), firstResponseAt: D("2026-12-05") },
    { id: "2", stage: "REJECTED", source: "LINKEDIN", appliedAt: D("2026-12-02"), firstResponseAt: D("2026-12-12") },
    { id: "3", stage: "APPLIED", source: "NAUKRI", appliedAt: D("2026-12-08"), firstResponseAt: null },
    { id: "4", stage: "OFFER", source: "REFERRAL", appliedAt: D("2026-11-20"), firstResponseAt: D("2026-11-23") },
    { id: "5", stage: "WISHLIST", source: "OTHER", appliedAt: null, firstResponseAt: null },
  ];
  const events = [
    { applicationId: "2", toStage: "ASSESSMENT" as const },
    { applicationId: "2", toStage: "REJECTED" as const },
    { applicationId: "4", toStage: "INTERVIEW" as const },
  ];
  const a = computeAnalytics(apps, events, D("2026-12-17"));

  it("counts totals", () => {
    expect(a.totals).toEqual({ tracked: 5, applied: 4, active: 2, offers: 1, rejections: 1 });
  });

  it("computes response rate and days to response", () => {
    expect(a.responseRate).toBeCloseTo(3 / 4);
    expect(a.avgDaysToResponse).toBeCloseTo((4 + 10 + 3) / 3);
  });

  it("builds a funnel from furthest stage reached", () => {
    expect(a.funnel.map((f) => f.count)).toEqual([4, 3, 2, 1]);
    expect(a.funnel[2].conversion).toBeCloseTo(2 / 3);
  });

  it("buckets applications per ISO week", () => {
    expect(a.perWeek).toHaveLength(12);
    expect(weekStart(D("2026-12-03")).toISOString().slice(0, 10)).toBe("2026-11-30");
    expect(a.perWeek.find((w) => w.week === "2026-11-30")?.count).toBe(2);
    expect(a.perWeek.find((w) => w.week === "2026-12-07")?.count).toBe(1);
  });

  it("breaks down by source", () => {
    const li = a.bySource.find((s) => s.source === "LINKEDIN")!;
    expect(li).toMatchObject({ applied: 2, responses: 2, interviews: 1, offers: 0 });
    expect(a.bySource.find((s) => s.source === "OTHER")).toBeUndefined();
  });

  it("handles an empty board", () => {
    const e = computeAnalytics([], []);
    expect(e.responseRate).toBeNull();
    expect(e.avgDaysToResponse).toBeNull();
  });
});

describe("csv", () => {
  const apps: CsvApp[] = [
    { company: "Brightloop", role: "Frontend Engineer", stage: "ASSESSMENT", source: "LINKEDIN", appliedAt: D("2026-12-01"), location: "Remote", url: null, notes: 'Said "hi", follow up' },
    { company: "Orbitly", role: "", stage: "WISHLIST", source: "OTHER", appliedAt: null, location: null, url: "https://orbitly.example/jobs/1", notes: null },
  ];

  it("round-trips export -> import", () => {
    const { rows, errors } = fromCsv(toCsv(apps));
    expect(errors).toEqual([]);
    expect(rows).toEqual(apps);
  });

  it("accepts loose headers and aliases, reports bad rows", () => {
    const text = "Company Name,Title,Status,Source,Date Applied\nAcme,SDE,OA,Naukri,2026-10-01\n,Nobody,Applied,,\nZeta,PM,Ghosted,,\nBeta,QA,interviewing,referred,not-a-date\n";
    const { rows, errors } = fromCsv(text);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ company: "Acme", role: "SDE", stage: "ASSESSMENT", source: "NAUKRI" });
    expect(errors.map((e) => e.line)).toEqual([3, 4, 5]);
  });
});
