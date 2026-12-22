import { describe, expect, it } from "vitest";
import { decide, type CandidateApp } from "@/lib/sync/decide";
import { normalizeCompany, roleSimilarity, shouldAdvance } from "@/lib/domain";
import type { Classification } from "@/lib/classifier/types";

const cls = (o: Partial<Classification>): Classification => ({
  category: "APPLICATION_CONFIRMATION",
  company: "Brightloop",
  role: "Frontend Engineer",
  source: null,
  confidence: 0.9,
  senderDomain: null,
  ...o,
});

const app = (o: Partial<CandidateApp>): CandidateApp => ({
  id: "a1",
  company: "Brightloop",
  companyKey: "brightloop",
  role: "Frontend Engineer",
  stage: "APPLIED",
  ...o,
});

describe("domain helpers", () => {
  it("normalizes company names", () => {
    expect(normalizeCompany("The Acme Technologies Pvt. Ltd.")).toBe("acme");
    expect(normalizeCompany("Tarnwell Analytics")).toBe("tarnwell analytics");
    expect(normalizeCompany("Fernwave Inc")).toBe("fernwave");
    expect(normalizeCompany("AT&T")).toBe("at and t");
  });

  it("only advances forward; rejection closes open cards but not offers", () => {
    expect(shouldAdvance("APPLIED", "INTERVIEW")).toBe(true);
    expect(shouldAdvance("INTERVIEW", "ASSESSMENT")).toBe(false);
    expect(shouldAdvance("INTERVIEW", "REJECTED")).toBe(true);
    expect(shouldAdvance("OFFER", "REJECTED")).toBe(false);
    expect(shouldAdvance("REJECTED", "INTERVIEW")).toBe(false);
  });

  it("scores role similarity", () => {
    expect(roleSimilarity("Senior Frontend Engineer", "Frontend Engineer")).toBeGreaterThan(0.6);
    expect(roleSimilarity("Data Analyst", "Frontend Engineer")).toBe(0);
  });
});

describe("decide", () => {
  it("ignores mail that is confidently irrelevant", () => {
    expect(decide(cls({ category: "IRRELEVANT", confidence: 0.9 }), []).kind).toBe("ignore");
  });

  it("queues mail the classifier is unsure about instead of dropping it", () => {
    expect(decide(cls({ category: "IRRELEVANT", confidence: 0.4 }), [])).toMatchObject({ kind: "review" });
  });

  it("never auto-applies a background check, and says why", () => {
    const c = cls({ category: "OFFER", confidence: 0.55, note: "background check, usually after an offer" });
    const d = decide(c, [app({ stage: "INTERVIEW" })]);
    expect(d).toMatchObject({ kind: "update", toStage: "OFFER", auto: false });
    expect((d as { reason: string }).reason).toContain("background check");
    expect(decide({ ...c, company: null }, [])).toMatchObject({ kind: "create", auto: false });
  });

  it("auto-creates a card for a confident confirmation from a new company", () => {
    const d = decide(cls({ source: "LINKEDIN" }), []);
    expect(d).toMatchObject({ kind: "create", stage: "APPLIED", auto: true, source: "LINKEDIN" });
  });

  it("sends low-confidence confirmations to review", () => {
    expect(decide(cls({ confidence: 0.5 }), [])).toMatchObject({ kind: "create", auto: false });
  });

  it("does not auto-create cards from non-confirmation emails", () => {
    expect(decide(cls({ category: "INTERVIEW_INVITE" }), [])).toMatchObject({ kind: "create", stage: "INTERVIEW", auto: false });
  });

  it("reviews when company is missing", () => {
    expect(decide(cls({ company: null }), [])).toMatchObject({ kind: "create", auto: false });
  });

  it("auto-advances the matching card", () => {
    const d = decide(cls({ category: "INTERVIEW_INVITE", company: "Brightloop Inc." }), [app({})]);
    expect(d).toEqual(expect.objectContaining({ kind: "update", applicationId: "a1", toStage: "INTERVIEW", auto: true }));
  });

  it("never moves a card backwards", () => {
    const d = decide(cls({ category: "ASSESSMENT_INVITE" }), [app({ stage: "INTERVIEW" })]);
    expect(d).toMatchObject({ kind: "ignore", applicationId: "a1" });
  });

  it("reviews fuzzy company matches", () => {
    const d = decide(cls({ category: "REJECTION", company: "Brightloop Labs Europe" }), [app({})]);
    expect(d).toMatchObject({ kind: "update", auto: false });
  });

  it("picks the right card among several at the same company by role", () => {
    const apps = [app({ id: "fe" }), app({ id: "da", role: "Data Analyst" })];
    const d = decide(cls({ category: "REJECTION", role: "Data Analyst" }), apps);
    expect(d).toMatchObject({ kind: "update", applicationId: "da", auto: true });
  });

  it("reviews when several cards match and role does not disambiguate", () => {
    const apps = [app({ id: "x" }), app({ id: "y" })];
    const d = decide(cls({ category: "INTERVIEW_INVITE", role: null }), apps);
    expect(d).toMatchObject({ kind: "update", auto: false });
  });

  it("creates a second card for a new role at a known company", () => {
    const d = decide(cls({ role: "Data Engineer" }), [app({ role: "Frontend Engineer" })]);
    expect(d).toMatchObject({ kind: "create", role: "Data Engineer", auto: true });
  });

  it("moves a wishlist card to applied on confirmation", () => {
    const d = decide(cls({}), [app({ stage: "WISHLIST" })]);
    expect(d).toMatchObject({ kind: "update", toStage: "APPLIED", auto: true });
  });
});
