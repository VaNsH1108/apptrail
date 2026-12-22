import { prisma } from "@/lib/db";
import { error, json, withUser } from "@/lib/api";
import { applyDecision } from "@/lib/sync/run";
import { isSharedSenderDomain } from "@/lib/classifier/rules";
import { ReviewAction } from "@/lib/validation";

type Ctx = { params: Promise<{ id: string }> };

/** Only an employer's own domain can be learned; job boards and ATS vendors serve many companies. */
const learnable = (domain: string | null): domain is string => Boolean(domain) && !isSharedSenderDomain(domain!);

export async function POST(req: Request, { params }: Ctx) {
  const { id } = await params;
  return withUser(async (userId) => {
    const parsed = ReviewAction.safeParse(await req.json());
    if (!parsed.success) return error(parsed.error.issues[0]?.message ?? "Invalid input");
    const record = await prisma.emailRecord.findFirst({ where: { id, userId, status: "PENDING_REVIEW" } });
    if (!record) return error("Not found", 404);
    const body = parsed.data;
    const domain = record.senderDomain;

    if (body.action === "dismiss") {
      if (body.ignoreSender && learnable(domain)) {
        // Remember the choice and clear everything else waiting from that sender.
        const [, others] = await prisma.$transaction([
          prisma.senderRule.upsert({
            where: { userId_senderDomain: { userId, senderDomain: domain } },
            update: { action: "IGNORE", company: null },
            create: { userId, senderDomain: domain, action: "IGNORE" },
          }),
          prisma.emailRecord.updateMany({ where: { userId, senderDomain: domain, status: "PENDING_REVIEW" }, data: { status: "DISMISSED" } }),
        ]);
        return json({ ok: true, dismissed: others.count, ignoredSender: domain });
      }
      await prisma.emailRecord.update({ where: { id }, data: { status: "DISMISSED" } });
      return json({ ok: true, dismissed: 1 });
    }

    const result = await prisma.$transaction(async (tx) => {
      let applicationId: string;
      let company: string;
      if (body.applicationId) {
        const app = await tx.application.findFirst({ where: { id: body.applicationId, userId } });
        if (!app) throw new Error("Card not found");
        company = app.company;
        applicationId = await applyDecision(tx, userId, { kind: "update", applicationId: app.id, toStage: body.stage, auto: true, reason: "review" }, record.receivedAt);
      } else {
        const name = body.company || record.company;
        if (!name) throw new Error("Company is required to create a card");
        company = name;
        applicationId = await applyDecision(
          tx,
          userId,
          { kind: "create", company, role: body.role ?? record.role ?? "", stage: body.stage, source: body.source ?? record.source ?? "OTHER", auto: true, reason: "review" },
          record.receivedAt,
        );
      }

      // Learn: future emails from this employer's domain are about this company.
      if (learnable(domain)) {
        await tx.senderRule.upsert({
          where: { userId_senderDomain: { userId, senderDomain: domain } },
          update: { action: "COMPANY", company },
          create: { userId, senderDomain: domain, action: "COMPANY", company },
        });
      }

      return tx.emailRecord.update({
        where: { id },
        data: { status: "ACCEPTED", applicationId, company, role: body.role ?? record.role, proposedStage: body.stage },
      });
    });
    return json(result);
  });
}
