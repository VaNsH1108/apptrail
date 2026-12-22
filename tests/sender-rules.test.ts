import { describe, expect, it } from "vitest";
import { applySenderRules, type SenderRuleLike } from "@/lib/sync/sender-rules";
import { decide } from "@/lib/sync/decide";
import { classifyWithRules, isSharedSenderDomain } from "@/lib/classifier/rules";
import type { Classification } from "@/lib/classifier/types";

const cls = (o: Partial<Classification>): Classification => ({
  category: "INTERVIEW_INVITE",
  company: null,
  role: null,
  source: null,
  confidence: 0.9,
  senderDomain: "kestrel-bank.com",
  ...o,
});

const rules = (...r: SenderRuleLike[]) => new Map(r.map((x) => [x.senderDomain, x]));

describe("sender rules", () => {
  it("leaves classification alone when nothing is learned", () => {
    const c = cls({});
    expect(applySenderRules(c, rules())).toEqual({ ignore: false, classification: c });
  });

  it("fills in the company for a known employer domain, so the email can auto-apply", () => {
    const out = applySenderRules(cls({}), rules({ senderDomain: "kestrel-bank.com", action: "COMPANY", company: "Kestrel Bank" }));
    expect(out.ignore).toBe(false);
    if (out.ignore) return;
    expect(out.classification.company).toBe("Kestrel Bank");
    const card = { id: "k", company: "Kestrel Bank", companyKey: "kestrel bank", role: "Risk Analyst", stage: "APPLIED" as const };
    expect(decide(out.classification, [card])).toMatchObject({ kind: "update", applicationId: "k", toStage: "INTERVIEW", auto: true });
  });

  it("without the learned company the same email only gets a review item", () => {
    expect(decide(cls({}), [])).toMatchObject({ kind: "create", auto: false });
  });

  it("ignores senders the user chose to ignore", () => {
    const out = applySenderRules(cls({ senderDomain: "spammy-recruiter.io" }), rules({ senderDomain: "spammy-recruiter.io", action: "IGNORE", company: null }));
    expect(out).toMatchObject({ ignore: true });
  });

  it("never treats job boards, ATS or verification vendors as learnable", () => {
    for (const d of ["linkedin.com", "jobs.linkedin.com", "naukri.com", "us.greenhouse-mail.io", "hire.lever.co", "ongrid.in", "gmail.com"]) {
      expect(isSharedSenderDomain(d), d).toBe(true);
    }
    expect(isSharedSenderDomain("kestrel-bank.com")).toBe(false);
  });
});

describe("classification is local only", () => {
  it("classifies synchronously with no network", () => {
    const r = classifyWithRules({ id: "x", from: "a@b.com", subject: "Hello", body: "Lunch on Friday?", receivedAt: new Date() });
    expect(r.category).toBe("IRRELEVANT");
  });
});
