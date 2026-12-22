import { prisma } from "@/lib/db";
import { getUserId } from "@/lib/auth";
import { computeAnalytics } from "@/lib/analytics";
import { Charts } from "@/components/Charts";

export default async function AnalyticsPage() {
  const userId = (await getUserId())!;
  const [apps, events] = await Promise.all([
    prisma.application.findMany({ where: { userId }, select: { id: true, stage: true, source: true, appliedAt: true, firstResponseAt: true } }),
    prisma.stageEvent.findMany({ where: { application: { userId } }, select: { applicationId: true, toStage: true } }),
  ]);
  return (
    <div>
      <h1 className="mb-4 text-xl font-semibold">Analytics</h1>
      <Charts data={computeAnalytics(apps, events)} />
    </div>
  );
}
