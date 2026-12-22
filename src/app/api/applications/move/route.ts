import { prisma } from "@/lib/db";
import { changeStage } from "@/lib/applications";
import { error, json, withUser } from "@/lib/api";
import { MoveInput } from "@/lib/validation";

/** Drag and drop: move a card to a column and rewrite that column's order. */
export async function POST(req: Request) {
  return withUser(async (userId) => {
    const parsed = MoveInput.safeParse(await req.json());
    if (!parsed.success) return error("Invalid input");
    const { id, stage, orderedIds } = parsed.data;

    await prisma.$transaction(async (tx) => {
      await changeStage(tx, userId, id, stage, "MANUAL");
      const owned = await tx.application.findMany({ where: { userId, id: { in: orderedIds } }, select: { id: true } });
      const ownedIds = new Set(owned.map((o) => o.id));
      let pos = 0;
      for (const cardId of orderedIds) {
        if (!ownedIds.has(cardId)) continue;
        await tx.application.update({ where: { id: cardId }, data: { position: pos++ } });
      }
    });
    return json({ ok: true });
  });
}
