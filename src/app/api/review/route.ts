import { prisma } from "@/lib/db";
import { json, withUser } from "@/lib/api";

export async function GET() {
  return withUser(async (userId) => {
    const items = await prisma.emailRecord.findMany({
      where: { userId, status: "PENDING_REVIEW" },
      orderBy: { receivedAt: "desc" },
      include: { application: { select: { id: true, company: true, role: true, stage: true } } },
    });
    return json(items);
  });
}
