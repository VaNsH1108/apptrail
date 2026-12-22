/** Plain-language explanation of what AppTrail can see and keeps. Used on the landing and settings pages. */
export function ScopeExplainer() {
  return (
    <div className="space-y-3 text-sm text-slate-700">
      <div>
        <h3 className="font-semibold text-slate-900">What we ask Google for</h3>
        <ul className="mt-1 list-disc space-y-1 pl-5">
          <li>
            <code className="rounded bg-slate-100 px-1">openid email profile</code>: your name and email address, to sign you in.
          </li>
          <li>
            <code className="rounded bg-slate-100 px-1">gmail.readonly</code>: read-only access to your mailbox. AppTrail cannot send, delete, label
            or change any email.
          </li>
        </ul>
      </div>
      <div>
        <h3 className="font-semibold text-slate-900">What we read</h3>
        <p className="mt-1">
          Only recent messages that match job-related search terms (application, interview, assessment, offer…). Each one is read in memory, classified,
          and then discarded. Classification happens on this server with built-in rules: your emails are never sent to any AI or other outside service.
        </p>
      </div>
      <div>
        <h3 className="font-semibold text-slate-900">What we store</h3>
        <p className="mt-1">
          The Gmail message id, date, sender domain and the extracted fields (category, company, role, confidence), plus the senders you
          taught it in Review. Never the subject or body. You can
          disconnect Gmail at any time from Settings, which revokes access and deletes all of this.
        </p>
      </div>
    </div>
  );
}
