"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { CATEGORY_LABELS, SOURCE_LABELS, STAGE_LABELS, STAGES, type EmailCategory, type Source, type Stage } from "@/lib/domain";

export interface ReviewItem {
  id: string;
  gmailMessageId: string;
  receivedAt: string;
  senderDomain: string | null;
  category: EmailCategory;
  confidence: number;
  company: string | null;
  role: string | null;
  source: Source | null;
  proposedStage: Stage | null;
  reason: string | null;
  /** Card the sync job matched, if any */
  applicationId: string | null;
  /** Cards whose company matches, best first */
  suggestions: string[];
  /** Sender is an employer's own domain, so AppTrail can learn from this decision */
  learnableSender: boolean;
}

export interface CardOption {
  id: string;
  label: string;
  stage: Stage;
}

function ReviewRow({ item, cards, onDone }: { item: ReviewItem; cards: CardOption[]; onDone: (id: string, sameSender?: string) => void }) {
  const [ignoreSender, setIgnoreSender] = useState(false);
  const [target, setTarget] = useState<string>(item.applicationId ?? item.suggestions[0] ?? "");
  const [stage, setStage] = useState<Stage>(item.proposedStage ?? "APPLIED");
  const [company, setCompany] = useState(item.company ?? "");
  const [role, setRole] = useState(item.role ?? "");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function send(body: object) {
    setBusy(true);
    setErr(null);
    const res = await fetch(`/api/review/${item.id}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    setBusy(false);
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return setErr(data.error ?? "Failed");
    onDone(item.id, data.ignoredSender);
  }

  const suggested = new Set(item.suggestions);
  const sortedCards = [...cards].sort((a, b) => Number(suggested.has(b.id)) - Number(suggested.has(a.id)));

  return (
    <li className="card p-4">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        {item.category === "IRRELEVANT" ? (
          <span className="rounded bg-amber-50 px-2 py-0.5 font-medium text-amber-800">Unclear: is this job-related?</span>
        ) : (
          <span className="rounded bg-indigo-50 px-2 py-0.5 font-medium text-indigo-700">{CATEGORY_LABELS[item.category]}</span>
        )}
        <span className="text-slate-500">
          {Math.round(item.confidence * 100)}% sure
        </span>
        {item.reason && <span className="text-slate-500">· {item.reason}</span>}
        <span className="ml-auto text-slate-400" suppressHydrationWarning>
          {new Date(item.receivedAt).toLocaleDateString()} {item.senderDomain && `· ${item.senderDomain}`}
        </span>
        <a className="text-indigo-600 hover:underline" href={`https://mail.google.com/mail/u/0/#all/${item.gmailMessageId}`} target="_blank" rel="noreferrer">
          Open in Gmail ↗
        </a>
      </div>

      <div className="mt-3 grid gap-3 sm:grid-cols-4">
        <div className="sm:col-span-2">
          <label className="label">Apply to</label>
          <select className="input" value={target} onChange={(e) => setTarget(e.target.value)}>
            <option value="">➕ Create a new card</option>
            {sortedCards.map((c) => (
              <option key={c.id} value={c.id}>
                {suggested.has(c.id) ? "★ " : ""}
                {c.label} ({STAGE_LABELS[c.stage]})
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="label">Move to stage</label>
          <select className="input" value={stage} onChange={(e) => setStage(e.target.value as Stage)}>
            {STAGES.map((s) => (
              <option key={s} value={s}>
                {STAGE_LABELS[s]}
              </option>
            ))}
          </select>
        </div>
        <div className="text-xs text-slate-500 sm:pt-6">{item.source ? `Source: ${SOURCE_LABELS[item.source]}` : null}</div>
        {!target && (
          <>
            <div className="sm:col-span-2">
              <label className="label">Company</label>
              <input className="input" value={company} onChange={(e) => setCompany(e.target.value)} />
            </div>
            <div className="sm:col-span-2">
              <label className="label">Role</label>
              <input className="input" value={role} onChange={(e) => setRole(e.target.value)} />
            </div>
          </>
        )}
      </div>

      {err && <p className="mt-2 text-sm text-red-700">{err}</p>}
      <div className="mt-3 flex flex-wrap items-center justify-end gap-2">
        {item.learnableSender && (
          <label className="mr-auto flex items-center gap-1.5 text-xs text-slate-600">
            <input type="checkbox" checked={ignoreSender} onChange={(e) => setIgnoreSender(e.target.checked)} />
            Always ignore emails from {item.senderDomain}
          </label>
        )}
        {item.learnableSender && !ignoreSender && (
          <span className="text-xs text-slate-400">Accepting teaches AppTrail which company {item.senderDomain} is.</span>
        )}
        <button className="btn-secondary" disabled={busy} onClick={() => send({ action: "dismiss", ignoreSender })}>
          Dismiss
        </button>
        <button
          className="btn-primary"
          disabled={busy || ignoreSender || (!target && !company.trim())}
          onClick={() => send({ action: "accept", stage, applicationId: target || null, company: company.trim() || undefined, role: role.trim() || undefined })}
        >
          Accept
        </button>
      </div>
    </li>
  );
}

export function ReviewQueue({ items, cards }: { items: ReviewItem[]; cards: CardOption[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(items);
  const [busy, setBusy] = useState(false);
  const done = (id: string, sameSender?: string) => {
    setOpen((xs) => xs.filter((x) => x.id !== id && (!sameSender || x.senderDomain !== sameSender)));
    router.refresh();
  };
  async function bulk(scope: "unclear" | "all", count: number) {
    if (!confirm(`Dismiss ${count} ${scope === "unclear" ? "unclear " : ""}email${count === 1 ? "" : "s"}? Your cards won't change.`)) return;
    setBusy(true);
    const res = await fetch("/api/review/bulk", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ scope }) });
    setBusy(false);
    if (res.ok) {
      setOpen((xs) => (scope === "all" ? [] : xs.filter((x) => x.category !== "IRRELEVANT")));
      router.refresh();
    }
  }
  if (open.length === 0) {
    return <p className="card p-6 text-sm text-slate-500">Nothing to review. Emails AppTrail isn&apos;t sure about will show up here.</p>;
  }
  const unclear = open.filter((x) => x.category === "IRRELEVANT").length;
  return (
    <>
    <div className="mb-3 flex flex-wrap items-center gap-2">
      <span className="text-sm text-slate-600">{open.length} waiting</span>
      <div className="ml-auto flex gap-2">
        {unclear > 0 && unclear < open.length && (
          <button className="btn-secondary" disabled={busy} onClick={() => bulk("unclear", unclear)}>
            Dismiss all unclear ({unclear})
          </button>
        )}
        <button className="btn-secondary" disabled={busy} onClick={() => bulk("all", open.length)}>
          Dismiss all ({open.length})
        </button>
      </div>
    </div>
    <ul className="space-y-3">
      {open.map((item) => (
        <ReviewRow key={item.id} item={item} cards={cards} onDone={done} />
      ))}
    </ul>
    </>
  );
}
