import { prisma } from "@/lib/db";
import { json } from "@/lib/api";
import { runSyncForUser } from "@/lib/sync/run";

export const maxDuration = 300;
export const dynamic = "force-dynamic";

/**
 * Background sync for every user with Gmail connected.
 * Called by Vercel Cron (see vercel.json) or any scheduler with `Authorization: Bearer $CRON_SECRET`.
 */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return json({ error: "Unauthorized" }, 401);
  }
  const accounts = await prisma.account.findMany({
    where: { provider: "google", refresh_token: { not: null } },
    select: { userId: true },
  });
  const results: Record<string, unknown> = {};
  for (const { userId } of accounts) {
    try {
      results[userId] = await runSyncForUser(userId);
    } catch (err) {
      results[userId] = { error: err instanceof Error ? err.message : String(err) };
    }
  }
  return json({ users: accounts.length, results });
}
