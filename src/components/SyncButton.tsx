"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function SyncButton({ label = "Sync Gmail now" }: { label?: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  async function run() {
    setBusy(true);
    setMsg(null);
    const res = await fetch("/api/sync", { method: "POST" });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) return setMsg(data.error ?? "Sync failed");
    setMsg(`${data.newMessages} new · ${data.autoApplied} applied · ${data.queued} to review${data.errors ? ` · ${data.errors} errors` : ""}`);
    router.refresh();
  }

  return (
    <span className="inline-flex items-center gap-2">
      <button className="btn-secondary" onClick={run} disabled={busy}>
        {busy ? "Syncing…" : label}
      </button>
      {msg && <span className="text-xs text-slate-500">{msg}</span>}
    </span>
  );
}
