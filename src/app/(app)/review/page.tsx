import { prisma } from "@/lib/db";
import { getUserId } from "@/lib/auth";
import { ReviewQueue, type ReviewItem } from "@/components/ReviewQueue";
import { normalizeCompany } from "@/lib/domain";
import { isSharedSenderDomain } from "@/lib/classifier/rules";

export default async function ReviewPage() {
  const userId = (await getUserId())!;
  const [records, apps] = await Promise.all([
    prisma.emailRecord.findMany({ where: { userId, status: "PENDING_REVIEW" }, orderBy: { receivedAt: "desc" } }),
    prisma.application.findMany({ where: { userId }, orderBy: { lastActivityAt: "desc" }, select: { id: true, company: true, companyKey: true, role: true, stage: true } }),
  ]);

  const items: ReviewItem[] = records.map((r) => {
    const key = r.company ? normalizeCompany(r.company) : "";
    return {
      id: r.id,
      gmailMessageId: r.gmailMessageId,
      receivedAt: r.receivedAt.toISOString(),
      senderDomain: r.senderDomain,
      category: r.category,
      confidence: r.confidence,
      company: r.company,
      role: r.role,
      source: r.source,
      proposedStage: r.proposedStage,
      reason: r.reason,
      applicationId: r.applicationId,
      learnableSender: Boolean(r.senderDomain && !isSharedSenderDomain(r.senderDomain)),
      suggestions: key ? apps.filter((a) => a.companyKey === key || a.companyKey.startsWith(key + " ") || key.startsWith(a.companyKey + " ")).map((a) => a.id) : [],
    };
  });

  return (
    <div className="mx-auto max-w-4xl">
      <h1 className="text-xl font-semibold">Review queue</h1>
      <p className="mb-4 mt-1 text-sm text-slate-600">
        These emails looked job-related but the match wasn&apos;t certain, so nothing was changed. Check each one, then accept or dismiss it.
      </p>
      <ReviewQueue items={items} cards={apps.map((a) => ({ id: a.id, label: a.role ? `${a.company} · ${a.role}` : a.company, stage: a.stage }))} />
    </div>
  );
}
