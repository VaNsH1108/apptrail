import { z } from "zod";
import { prisma } from "@/lib/db";
import { error, json, withUser } from "@/lib/api";

const Body = z.object({ scope: z.enum(["unclear", "all"]) });

/** Dismiss many review items at once. "unclear" = emails the rules couldn't place at all. */
export async function POST(req: Request) {
  return withUser(async (userId) => {
    const parsed = Body.safeParse(await req.json());
    if (!parsed.success) return error("Invalid input");
    const res = await prisma.emailRecord.updateMany({
      where: { userId, status: "PENDING_REVIEW", ...(parsed.data.scope === "unclear" ? { category: "IRRELEVANT" as const } : {}) },
      data: { status: "DISMISSED" },
    });
    return json({ dismissed: res.count });
  });
}
