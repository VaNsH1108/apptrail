"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";

export function CsvTools() {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function upload(file: File) {
    setBusy(true);
    setMsg(null);
    const body = new FormData();
    body.append("file", file);
    const res = await fetch("/api/csv", { method: "POST", body });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    if (input.current) input.current.value = "";
    if (!res.ok) return setMsg(data.error ?? "Import failed");
    const errs = (data.errors ?? []) as { line: number; message: string }[];
    setMsg(`Imported ${data.imported} application(s).${errs.length ? ` Skipped ${errs.length}: ${errs.slice(0, 5).map((e) => `line ${e.line} (${e.message})`).join(", ")}` : ""}`);
    router.refresh();
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        <a className="btn-secondary" href="/api/csv">
          Export CSV
        </a>
        <button className="btn-secondary" disabled={busy} onClick={() => input.current?.click()}>
          {busy ? "Importing…" : "Import CSV"}
        </button>
        <input ref={input} type="file" accept=".csv,text/csv" className="hidden" onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} />
      </div>
      <p className="text-xs text-slate-500">
        Columns: company, role, stage, source, applied_at (YYYY-MM-DD), location, url, notes. Stage and source accept common names (e.g. &quot;OA&quot;,
        &quot;Interviewing&quot;, &quot;LinkedIn&quot;). Import always adds new cards.
      </p>
      {msg && <p className="text-sm text-slate-700">{msg}</p>}
    </div>
  );
}

export function DisconnectGmail() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  async function run() {
    if (!confirm("Disconnect Gmail? This revokes AppTrail's access at Google and deletes all stored email records and learned senders. Your cards stay.")) return;
    setBusy(true);
    await fetch("/api/gmail", { method: "DELETE" });
    setBusy(false);
    router.refresh();
  }
  return (
    <button className="btn-danger" onClick={run} disabled={busy}>
      {busy ? "Disconnecting…" : "Disconnect Gmail & delete email data"}
    </button>
  );
}

export function LearnedSenders({ rules }: { rules: { id: string; senderDomain: string; action: "COMPANY" | "IGNORE"; company: string | null }[] }) {
  const router = useRouter();
  const [list, setList] = useState(rules);
  async function forget(id: string) {
    const res = await fetch(`/api/sender-rules/${id}`, { method: "DELETE" });
    if (res.ok) {
      setList((xs) => xs.filter((x) => x.id !== id));
      router.refresh();
    }
  }
  if (list.length === 0) {
    return <p className="text-sm text-slate-500">Nothing learned yet. When you accept or ignore an email in Review, AppTrail remembers the sender here.</p>;
  }
  return (
    <ul className="divide-y divide-slate-100 text-sm">
      {list.map((r) => (
        <li key={r.id} className="flex items-center gap-3 py-2">
          <code className="rounded bg-slate-100 px-1.5">{r.senderDomain}</code>
          <span className="text-slate-600">{r.action === "IGNORE" ? "always ignored" : <>is <strong>{r.company}</strong></>}</span>
          <button className="ml-auto text-xs text-slate-500 hover:text-red-700" onClick={() => forget(r.id)}>
            Forget
          </button>
        </li>
      ))}
    </ul>
  );
}

export function ConnectGmail() {
  return (
    <button className="btn-primary" onClick={() => import("next-auth/react").then((m) => m.signIn("google", { callbackUrl: "/settings" }))}>
      Connect Gmail (read-only)
    </button>
  );
}
