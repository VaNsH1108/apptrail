import { json, withUser } from "@/lib/api";
import { runSyncForUser } from "@/lib/sync/run";
import { GmailNotConnectedError } from "@/lib/gmail";

export const maxDuration = 300;

/** "Sync now" for the signed-in user. */
export async function POST() {
  return withUser(async (userId) => {
    try {
      return json(await runSyncForUser(userId));
    } catch (err) {
      if (err instanceof GmailNotConnectedError) return json({ error: err.message }, 409);
      throw err;
    }
  });
}
