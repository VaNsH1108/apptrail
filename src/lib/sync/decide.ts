import { CATEGORY_TO_STAGE, normalizeCompany, roleSimilarity, shouldAdvance, type Source, type Stage } from "@/lib/domain";
import type { Classification } from "@/lib/classifier/types";

/** Classification confidence needed to change a card without asking. */
export const AUTO_APPLY_THRESHOLD = 0.75;

/** Below this, an "irrelevant" verdict is a guess: ask the user instead of dropping the email. */
export const IRRELEVANT_REVIEW_THRESHOLD = 0.5;

export interface CandidateApp {
  id: string;
  company: string;
  companyKey: string;
  role: string;
  stage: Stage;
}

export type Decision =
  | { kind: "ignore"; reason: string; applicationId?: string }
  /** Unclear whether the email matters at all: queue it with no proposed change */
  | { kind: "review"; reason: string }
  | { kind: "update"; applicationId: string; toStage: Stage; auto: boolean; reason: string }
  | { kind: "create"; company: string; role: string; stage: Stage; source: Source; auto: boolean; reason: string };

function companyMatches(a: string, b: string): "exact" | "fuzzy" | null {
  if (!a || !b) return null;
  if (a === b) return "exact";
  const [short, long] = a.length <= b.length ? [a, b] : [b, a];
  if (short.length >= 4 && (long.startsWith(short + " ") || long.replace(/ /g, "") === short.replace(/ /g, ""))) return "fuzzy";
  return null;
}

/**
 * Decide what an email means for the board. Pure function: no I/O, fully unit-tested.
 * "auto: false" means the change goes to the review queue instead of being applied.
 */
export function decide(c: Classification, apps: CandidateApp[]): Decision {
  const why = (r: string) => (c.note ? `${c.note}; ${r}` : r);
  const target = CATEGORY_TO_STAGE[c.category];
  if (!target) {
    return c.confidence < IRRELEVANT_REVIEW_THRESHOLD
      ? { kind: "review", reason: "looks job-related but the type is unclear" }
      : { kind: "ignore", reason: "not job related" };
  }
  if (!c.company) {
    return { kind: "create", company: "", role: c.role ?? "", stage: target, source: c.source ?? "OTHER", auto: false, reason: why("company not found in email") };
  }

  const key = normalizeCompany(c.company);
  const matches = apps
    .map((a) => ({ app: a, how: companyMatches(a.companyKey, key) }))
    .filter((m): m is { app: CandidateApp; how: "exact" | "fuzzy" } => m.how !== null);

  const confident = c.confidence >= AUTO_APPLY_THRESHOLD;

  if (matches.length === 0) {
    // A confirmation for an unknown company is the normal way new cards appear.
    const auto = confident && c.category === "APPLICATION_CONFIRMATION";
    return {
      kind: "create",
      company: c.company,
      role: c.role ?? "",
      stage: target,
      source: c.source ?? "OTHER",
      auto,
      reason: why(auto ? "new application" : `no existing card for "${c.company}"`),
    };
  }

  let chosen = matches[0];
  let ambiguous = false;
  if (matches.length > 1) {
    // Prefer an open card whose role matches; otherwise ask the user.
    const ranked = matches
      .map((m) => ({ ...m, sim: c.role ? roleSimilarity(c.role, m.app.role) : 0 }))
      .sort((x, y) => y.sim - x.sim);
    if (ranked[0].sim >= 0.5 && (ranked.length < 2 || ranked[0].sim - ranked[1].sim >= 0.2)) {
      chosen = ranked[0];
    } else if (c.category === "APPLICATION_CONFIRMATION" && c.role && ranked[0].sim < 0.5) {
      // Applying to a second role at the same company
      return { kind: "create", company: c.company, role: c.role, stage: target, source: c.source ?? "OTHER", auto: confident, reason: "new role at existing company" };
    } else {
      ambiguous = true;
    }
  } else if (c.category === "APPLICATION_CONFIRMATION" && c.role && chosen.app.role && roleSimilarity(c.role, chosen.app.role) < 0.5) {
    return { kind: "create", company: c.company, role: c.role, stage: target, source: c.source ?? "OTHER", auto: confident, reason: "new role at existing company" };
  }

  if (!ambiguous && !shouldAdvance(chosen.app.stage, target)) {
    return { kind: "ignore", applicationId: chosen.app.id, reason: `card already at ${chosen.app.stage.toLowerCase()}` };
  }

  return {
    kind: "update",
    applicationId: chosen.app.id,
    toStage: target,
    auto: confident && !ambiguous && chosen.how === "exact",
    reason: why(ambiguous ? `${matches.length} cards match "${c.company}"` : chosen.how === "fuzzy" ? `fuzzy company match "${chosen.app.company}"` : "matched existing card"),
  };
}
