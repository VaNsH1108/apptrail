import { prisma } from "@/lib/db";
import { json, withUser } from "@/lib/api";

/**
 * Disconnect Gmail: revoke the Google grant, drop stored tokens and delete all email records.
 * Cards on the board are kept.
 */
export async function DELETE() {
  return withUser(async (userId) => {
    const account = await prisma.account.findFirst({ where: { userId, provider: "google" } });
    const token = account?.refresh_token ?? account?.access_token;
    if (token) {
      await fetch("https://oauth2.googleapis.com/revoke", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ token }),
      }).catch(() => {});
    }
    await prisma.$transaction([
      prisma.account.updateMany({ where: { userId, provider: "google" }, data: { access_token: null, refresh_token: null, expires_at: null, scope: null } }),
      prisma.emailRecord.deleteMany({ where: { userId } }),
      prisma.senderRule.deleteMany({ where: { userId } }),
      prisma.syncState.deleteMany({ where: { userId } }),
    ]);
    return json({ ok: true });
  });
}
