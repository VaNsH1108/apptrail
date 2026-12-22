import type { ChangeVia, Prisma, PrismaClient } from "@prisma/client";
import { isResponseStage, normalizeCompany, type Source, type Stage } from "@/lib/domain";

type Db = PrismaClient | Prisma.TransactionClient;

export interface NewApplication {
  company: string;
  role?: string;
  stage?: Stage;
  source?: Source;
  url?: string | null;
  location?: string | null;
  notes?: string | null;
  appliedAt?: Date | null;
  /** When the change happened (email date for synced mail) */
  at?: Date;
}

/** Timestamps implied by entering a stage. */
function stageDates(stage: Stage, at: Date, existing?: { appliedAt: Date | null; firstResponseAt: Date | null }) {
  const data: { appliedAt?: Date; firstResponseAt?: Date } = {};
  if (stage !== "WISHLIST" && !existing?.appliedAt) data.appliedAt = at;
  if (isResponseStage(stage) && !existing?.firstResponseAt) data.firstResponseAt = at;
  return data;
}

async function nextPosition(db: Db, userId: string, stage: Stage) {
  const last = await db.application.findFirst({ where: { userId, stage }, orderBy: { position: "desc" }, select: { position: true } });
  return (last?.position ?? -1) + 1;
}

export async function createApplication(db: Db, userId: string, input: NewApplication, via: ChangeVia) {
  const stage = input.stage ?? "WISHLIST";
  const at = input.at ?? new Date();
  const dates = stageDates(stage, input.appliedAt ?? at);
  return db.application.create({
    data: {
      userId,
      company: input.company.trim(),
      companyKey: normalizeCompany(input.company),
      role: input.role?.trim() ?? "",
      stage,
      source: input.source ?? "OTHER",
      url: input.url || null,
      location: input.location || null,
      notes: input.notes || null,
      position: await nextPosition(db, userId, stage),
      appliedAt: input.appliedAt ?? dates.appliedAt ?? null,
      // Imports don't know when the company replied; leave it empty rather than invent a date.
      firstResponseAt: via === "IMPORT" ? null : (dates.firstResponseAt ?? null),
      lastActivityAt: at,
      events: { create: { fromStage: null, toStage: stage, via, at } },
    },
  });
}

/** Move a card to a new stage, recording the event and response timestamps. */
export async function changeStage(db: Db, userId: string, id: string, stage: Stage, via: ChangeVia, at = new Date(), position?: number) {
  const app = await db.application.findFirst({ where: { id, userId } });
  if (!app) throw new Error("Application not found");
  if (app.stage === stage) {
    if (position !== undefined) await db.application.update({ where: { id }, data: { position } });
    return app;
  }
  // Response time is measured from when the user applied; never let it go negative.
  const dates = stageDates(stage, at, app);
  if (dates.firstResponseAt && app.appliedAt && dates.firstResponseAt < app.appliedAt) dates.firstResponseAt = app.appliedAt;
  return db.application.update({
    where: { id },
    data: {
      stage,
      position: position ?? (await nextPosition(db, userId, stage)),
      lastActivityAt: at > app.lastActivityAt ? at : app.lastActivityAt,
      ...dates,
      events: { create: { fromStage: app.stage, toStage: stage, via, at } },
    },
  });
}
