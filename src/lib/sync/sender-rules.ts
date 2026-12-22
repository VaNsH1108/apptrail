import type { Classification } from "@/lib/classifier/types";

export interface SenderRuleLike {
  senderDomain: string;
  action: "COMPANY" | "IGNORE";
  company: string | null;
}

export type RuleOutcome = { ignore: true; reason: string } | { ignore: false; classification: Classification };

/** Apply what the user taught us about a sender domain. Pure function. */
export function applySenderRules(c: Classification, rules: Map<string, SenderRuleLike>): RuleOutcome {
  const rule = c.senderDomain ? rules.get(c.senderDomain) : undefined;
  if (!rule) return { ignore: false, classification: c };
  if (rule.action === "IGNORE") return { ignore: true, reason: `you chose to ignore emails from ${rule.senderDomain}` };
  if (rule.company) {
    return { ignore: false, classification: { ...c, company: rule.company, note: c.note ? `${c.note}; known sender` : "known sender" } };
  }
  return { ignore: false, classification: c };
}
