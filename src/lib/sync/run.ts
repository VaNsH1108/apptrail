import { prisma } from "@/lib/db";
import { classifyEmail } from "@/lib/classifier";
import { buildQuery, fetchEmail, getAccessToken, listMessageIds } from "@/lib/gmail";
import { changeStage, createApplication } from "@/lib/applications";
import { decide, type Decision } from "./decide";
import { applySenderRules, type SenderRuleLike } from "./sender-rules";
import type { Stage } from "@/lib/domain";

export interface SyncStats {
  scanned: number;
  newMessages: number;
  autoApplied: number;
  queued: number;
  ignored: number;
  errors: number;
}

/** A user's first sync looks further back and fetches more, so their board starts filled in. */
const FIRST_SYNC_DAYS = Number(process.env.FIRST_SYNC_LOOKBACK_DAYS ?? 90);
const FIRST_SYNC_MAX_MESSAGES = 500;
const MAX_MESSAGES_PER_RUN = 200;

/**
 * Fetch recent Gmail messages for one user, classify the new ones and update the board.
 * Only the message id and extracted fields are written; subjects and bodies stay in memory.
 */
export async function runSyncForUser(userId: string, opts: { days?: number } = {}): Promise<SyncStats> {
  const stats: SyncStats = { scanned: 0, newMessages: 0, autoApplied: 0, queued: 0, ignored: 0, errors: 0 };

  // Simple lock so cron and "Sync now" don't overlap (stale after 10 min).
  const lock = await prisma.syncState.upsert({ where: { userId }, update: {}, create: { userId } });
  if (lock.running && Date.now() - lock.updatedAt.getTime() < 10 * 60_000) throw new Error("A sync is already running");
  await prisma.syncState.update({ where: { userId }, data: { running: true } });
  const firstSync = !lock.lastSyncedAt;
  const days = opts.days ?? (firstSync ? FIRST_SYNC_DAYS : Number(process.env.SYNC_LOOKBACK_DAYS ?? 30));
  const cap = firstSync || opts.days ? FIRST_SYNC_MAX_MESSAGES : MAX_MESSAGES_PER_RUN;

  try {
    const token = await getAccessToken(userId);
    const ids = await listMessageIds(token, buildQuery(days), cap);
    const senderRules = new Map<string, SenderRuleLike>(
      (await prisma.senderRule.findMany({ where: { userId } })).map((r) => [r.senderDomain, r]),
    );
    stats.scanned = ids.length;

    const seen = new Set(
      (await prisma.emailRecord.findMany({ where: { userId, gmailMessageId: { in: ids } }, select: { gmailMessageId: true } })).map((r) => r.gmailMessageId),
    );
    // Oldest first so stage changes replay in order
    const fresh = ids.filter((id) => !seen.has(id)).reverse();
    stats.newMessages = fresh.length;

    for (const id of fresh) {
      try {
        const email = await fetchEmail(token, id);
        const raw = classifyEmail(email);
        const learned = applySenderRules(raw, senderRules);
        const c = learned.ignore ? raw : learned.classification;
        const apps = await prisma.application.findMany({
          where: { userId },
          select: { id: true, company: true, companyKey: true, role: true, stage: true },
        });
        const d: Decision = learned.ignore ? { kind: "ignore", reason: learned.reason } : decide(c, apps);

        await prisma.$transaction(async (tx) => {
          let applicationId: string | null = "applicationId" in d ? (d.applicationId ?? null) : null;
          const auto = (d.kind === "create" || d.kind === "update") && d.auto;
          if (auto) applicationId = await applyDecision(tx, userId, d, email.receivedAt);

          await tx.emailRecord.create({
            data: {
              userId,
              gmailMessageId: id,
              receivedAt: email.receivedAt,
              senderDomain: c.senderDomain,
              category: c.category,
              confidence: c.confidence,
              company: c.company,
              role: c.role,
              source: c.source,
              proposedStage: d.kind === "update" ? d.toStage : d.kind === "create" ? d.stage : null,
              status: d.kind === "ignore" ? "IGNORED" : auto ? "AUTO_APPLIED" : "PENDING_REVIEW",
              reason: d.reason,
              applicationId,
            },
          });
        });

        if (d.kind === "ignore") stats.ignored++;
        else if (d.kind !== "review" && d.auto) stats.autoApplied++;
        else stats.queued++;
      } catch (err) {
        stats.errors++;
        console.error(`[sync] message ${id} failed:`, err instanceof Error ? err.message : err);
      }
    }

    await prisma.syncState.update({
      where: { userId },
      data: { running: false, lastSyncedAt: new Date(), lastError: null, lastStats: { ...stats } },
    });
    return stats;
  } catch (err) {
    await prisma.syncState.update({
      where: { userId },
      data: { running: false, lastError: err instanceof Error ? err.message : String(err) },
    });
    throw err;
  }
}

type Tx = Parameters<Parameters<typeof prisma.$transaction>[0]>[0];

/** Apply a create/update decision. Shared by the sync job and the review queue. Returns the card id. */
export async function applyDecision(tx: Tx, userId: string, d: Extract<Decision, { kind: "create" | "update" }>, at: Date): Promise<string> {
  if (d.kind === "create") {
    const app = await createApplication(tx, userId, { company: d.company, role: d.role, stage: d.stage, source: d.source, at }, "EMAIL");
    return app.id;
  }
  await changeStage(tx, userId, d.applicationId, d.toStage as Stage, "EMAIL", at);
  return d.applicationId;
}
