import { prisma } from "@/lib/db";
import { changeStage } from "@/lib/applications";
import { error, json, withUser } from "@/lib/api";
import { normalizeCompany } from "@/lib/domain";
import { ApplicationPatch } from "@/lib/validation";

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(req: Request, { params }: Ctx) {
  const { id } = await params;
  return withUser(async (userId) => {
    const parsed = ApplicationPatch.safeParse(await req.json());
    if (!parsed.success) return error(parsed.error.issues[0]?.message ?? "Invalid input");
    const { stage, ...fields } = parsed.data;
    const existing = await prisma.application.findFirst({ where: { id, userId } });
    if (!existing) return error("Not found", 404);

    const updated = await prisma.$transaction(async (tx) => {
      if (stage && stage !== existing.stage) await changeStage(tx, userId, id, stage, "MANUAL");
      return tx.application.update({
        where: { id },
        data: {
          ...fields,
          ...(fields.company ? { companyKey: normalizeCompany(fields.company) } : {}),
        },
      });
    });
    return json(updated);
  });
}

export async function DELETE(_req: Request, { params }: Ctx) {
  const { id } = await params;
  return withUser(async (userId) => {
    const res = await prisma.application.deleteMany({ where: { id, userId } });
    if (res.count === 0) return error("Not found", 404);
    return json({ ok: true });
  });
}
