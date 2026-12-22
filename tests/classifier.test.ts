import { describe, expect, it } from "vitest";
import { classifyWithRules } from "@/lib/classifier/rules";
import { AUTO_APPLY_THRESHOLD } from "@/lib/sync/decide";
import { htmlToText, parseFrom } from "@/lib/email-text";
import { FIXTURES } from "./fixtures/emails";

describe("rules classifier on fixtures", () => {
  for (const f of FIXTURES) {
    it(f.name, () => {
      const r = classifyWithRules(f.email);
      if (f.expect.confident || f.expect.category !== "IRRELEVANT") {
        expect(r.category).toBe(f.expect.category);
      }
      if (f.expect.confident) {
        expect(r.confidence).toBeGreaterThanOrEqual(AUTO_APPLY_THRESHOLD);
      } else {
        expect(r.confidence).toBeLessThan(AUTO_APPLY_THRESHOLD);
      }
      if (f.expect.company !== undefined) expect(r.company).toBe(f.expect.company);
      if (f.expect.role !== undefined) expect(r.role).toBe(f.expect.role);
      if (f.expect.source !== undefined) expect(r.source).toBe(f.expect.source);
    });
  }
});

describe("email text helpers", () => {
  it("strips html and decodes entities", () => {
    const t = htmlToText("<html><style>p{}</style><p>Hello&nbsp;Sam &amp; team</p><br>Thanks&#33;</html>");
    expect(t).toContain("Hello Sam & team");
    expect(t).toContain("Thanks!");
    expect(t).not.toContain("p{}");
  });

  it("parses From headers", () => {
    expect(parseFrom('"Acme Careers" <Jobs@Acme.com>')).toEqual({ name: "Acme Careers", address: "jobs@acme.com", domain: "acme.com" });
    expect(parseFrom("bare@example.org").domain).toBe("example.org");
  });
});
