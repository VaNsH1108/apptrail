import { prisma } from "@/lib/db";
import { getUserId, GMAIL_SCOPE } from "@/lib/auth";
import { ScopeExplainer } from "@/components/ScopeExplainer";
import { SyncButton } from "@/components/SyncButton";
import { ConnectGmail, CsvTools, DisconnectGmail, LearnedSenders } from "@/components/DataTools";
import type { SyncStats } from "@/lib/sync/run";

export default async function SettingsPage() {
  const userId = (await getUserId())!;
  const [account, sync, emailCount, senderRules] = await Promise.all([
    prisma.account.findFirst({ where: { userId, provider: "google" }, select: { scope: true, refresh_token: true } }),
    prisma.syncState.findUnique({ where: { userId } }),
    prisma.emailRecord.count({ where: { userId } }),
    prisma.senderRule.findMany({ where: { userId }, orderBy: { senderDomain: "asc" }, select: { id: true, senderDomain: true, action: true, company: true } }),
  ]);
  const connected = Boolean(account?.refresh_token && account.scope?.includes(GMAIL_SCOPE));
  const stats = sync?.lastStats as SyncStats | null | undefined;
  const googleConfigured = Boolean(process.env.GOOGLE_CLIENT_ID);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <h1 className="text-xl font-semibold">Settings</h1>

      <section className="card space-y-3 p-5">
        <h2 className="font-semibold">Gmail sync</h2>
        {connected ? (
          <>
            <p className="text-sm text-slate-700">
              <span className="mr-1.5 inline-block h-2 w-2 rounded-full bg-emerald-500" />
              Connected with read-only access. Background sync runs on a schedule; you can also sync now.
            </p>
            <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
              <dt className="text-slate-500">Last sync</dt>
              <dd>{sync?.lastSyncedAt ? sync.lastSyncedAt.toLocaleString() : "never"}</dd>
              {stats && (
                <>
                  <dt className="text-slate-500">Last run</dt>
                  <dd>
                    {stats.newMessages} new · {stats.autoApplied} applied · {stats.queued} queued · {stats.ignored} ignored
                  </dd>
                </>
              )}
              <dt className="text-slate-500">Email records stored</dt>
              <dd>{emailCount}</dd>
              <dt className="text-slate-500">Classifier</dt>
              <dd>Built-in rules on this server; anything uncertain goes to Review</dd>
            </dl>
            {sync?.lastError && <p className="rounded bg-red-50 px-3 py-2 text-sm text-red-700">Last error: {sync.lastError}</p>}
            <div className="flex flex-wrap gap-2">
              <SyncButton />
              <DisconnectGmail />
            </div>
          </>
        ) : googleConfigured ? (
          <>
            <p className="text-sm text-slate-700">Gmail is not connected. Connect it to have your board update from application emails.</p>
            <ConnectGmail />
          </>
        ) : (
          <p className="text-sm text-slate-700">Google sign-in is not configured on this server (GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET).</p>
        )}
      </section>

      <section className="card p-5">
        <h2 className="mb-1 font-semibold">Learned senders</h2>
        <p className="mb-3 text-xs text-slate-500">
          Learned from your choices in Review, for employers&apos; own email domains only (never job boards like LinkedIn or Naukri).
        </p>
        <LearnedSenders rules={senderRules} />
      </section>

      <section className="card p-5">
        <h2 className="mb-3 font-semibold">Permissions and privacy</h2>
        <ScopeExplainer />
      </section>

      <section className="card space-y-3 p-5">
        <h2 className="font-semibold">Import / export</h2>
        <CsvTools />
      </section>
    </div>
  );
}
