import { SOURCES, stageRank, type Source, type Stage } from "@/lib/domain";

export interface AnalyticsApp {
  id: string;
  stage: Stage;
  source: Source;
  appliedAt: Date | null;
  firstResponseAt: Date | null;
}
export interface AnalyticsEvent {
  applicationId: string;
  toStage: Stage;
}

export interface Analytics {
  totals: { tracked: number; applied: number; active: number; offers: number; rejections: number };
  perWeek: { week: string; count: number }[];
  responseRate: number | null;
  avgDaysToResponse: number | null;
  funnel: { stage: Stage; count: number; conversion: number | null }[];
  bySource: { source: Source; applied: number; responses: number; responseRate: number | null; interviews: number; offers: number }[];
}

const DAY = 86_400_000;
const FUNNEL: Stage[] = ["APPLIED", "ASSESSMENT", "INTERVIEW", "OFFER"];

/** Monday 00:00 UTC of the week containing `d`. */
export function weekStart(d: Date): Date {
  const x = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  const dow = (x.getUTCDay() + 6) % 7;
  return new Date(x.getTime() - dow * DAY);
}

const ratio = (a: number, b: number) => (b === 0 ? null : a / b);

export function computeAnalytics(apps: AnalyticsApp[], events: AnalyticsEvent[], now = new Date(), weeks = 12): Analytics {
  // Furthest pipeline stage each card ever reached (rejections don't count as progress)
  const furthest = new Map<string, number>();
  const bump = (id: string, s: Stage) => {
    if (s === "REJECTED") return;
    furthest.set(id, Math.max(furthest.get(id) ?? -1, stageRank(s)));
  };
  for (const a of apps) bump(a.id, a.stage);
  for (const e of events) bump(e.applicationId, e.toStage);

  const applied = apps.filter((a) => a.appliedAt || (furthest.get(a.id) ?? 0) >= stageRank("APPLIED") || a.stage === "REJECTED");
  // A reply is a recorded response date, or evidence of one (reached a response stage / rejected)
  const gotResponse = (a: AnalyticsApp) => !!a.firstResponseAt || a.stage === "REJECTED" || (furthest.get(a.id) ?? -1) >= stageRank("ASSESSMENT");
  const responded = applied.filter(gotResponse);

  // Applications per week
  const thisWeek = weekStart(now).getTime();
  const buckets = new Map<number, number>();
  for (let i = weeks - 1; i >= 0; i--) buckets.set(thisWeek - i * 7 * DAY, 0);
  for (const a of apps) {
    if (!a.appliedAt) continue;
    const w = weekStart(a.appliedAt).getTime();
    if (buckets.has(w)) buckets.set(w, buckets.get(w)! + 1);
  }

  const durations = responded
    .filter((a) => a.appliedAt && a.firstResponseAt)
    .map((a) => (a.firstResponseAt!.getTime() - a.appliedAt!.getTime()) / DAY)
    .filter((d) => d >= 0);

  const reached = (app: AnalyticsApp, s: Stage) => (s === "APPLIED" ? applied.includes(app) : (furthest.get(app.id) ?? -1) >= stageRank(s));
  const funnelCounts = FUNNEL.map((s) => apps.filter((a) => reached(a, s)).length);

  return {
    totals: {
      tracked: apps.length,
      applied: applied.length,
      active: apps.filter((a) => ["APPLIED", "ASSESSMENT", "INTERVIEW"].includes(a.stage)).length,
      offers: apps.filter((a) => a.stage === "OFFER").length,
      rejections: apps.filter((a) => a.stage === "REJECTED").length,
    },
    perWeek: [...buckets.entries()].map(([w, count]) => ({ week: new Date(w).toISOString().slice(0, 10), count })),
    responseRate: ratio(responded.length, applied.length),
    avgDaysToResponse: durations.length ? durations.reduce((s, d) => s + d, 0) / durations.length : null,
    funnel: FUNNEL.map((stage, i) => ({ stage, count: funnelCounts[i], conversion: i === 0 ? null : ratio(funnelCounts[i], funnelCounts[i - 1]) })),
    bySource: SOURCES.map((source) => {
      const s = applied.filter((a) => a.source === source);
      const r = s.filter(gotResponse).length;
      return {
        source,
        applied: s.length,
        responses: r,
        responseRate: ratio(r, s.length),
        interviews: s.filter((a) => reached(a, "INTERVIEW")).length,
        offers: s.filter((a) => reached(a, "OFFER")).length,
      };
    }).filter((row) => row.applied > 0),
  };
}
