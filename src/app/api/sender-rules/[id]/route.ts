import { prisma } from "@/lib/db";
import { error, json, withUser } from "@/lib/api";

type Ctx = { params: Promise<{ id: string }> };

/** Forget a learned sender rule. */
export async function DELETE(_req: Request, { params }: Ctx) {
  const { id } = await params;
  return withUser(async (userId) => {
    const res = await prisma.senderRule.deleteMany({ where: { id, userId } });
    if (res.count === 0) return error("Not found", 404);
    return json({ ok: true });
  });
}
