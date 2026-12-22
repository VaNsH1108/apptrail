"use client";

import { useState } from "react";
import { SOURCE_LABELS, SOURCES, STAGE_LABELS, STAGES, type Source, type Stage } from "@/lib/domain";

export interface BoardApp {
  id: string;
  company: string;
  role: string;
  stage: Stage;
  source: Source;
  url: string | null;
  location: string | null;
  notes: string | null;
  appliedAt: string | null;
  lastActivityAt: string;
}

interface Props {
  initial?: Partial<BoardApp>;
  onClose: () => void;
  onSaved: (app: BoardApp) => void;
  onDeleted?: (id: string) => void;
}

export function ApplicationForm({ initial, onClose, onSaved, onDeleted }: Props) {
  const editing = Boolean(initial?.id);
  const [form, setForm] = useState({
    company: initial?.company ?? "",
    role: initial?.role ?? "",
    stage: (initial?.stage ?? "WISHLIST") as Stage,
    source: (initial?.source ?? "OTHER") as Source,
    url: initial?.url ?? "",
    location: initial?.location ?? "",
    notes: initial?.notes ?? "",
    appliedAt: initial?.appliedAt ? initial.appliedAt.slice(0, 10) : "",
  });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    const res = await fetch(editing ? `/api/applications/${initial!.id}` : "/api/applications", {
      method: editing ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...form, appliedAt: form.appliedAt || null }),
    });
    const data = await res.json();
    setBusy(false);
    if (!res.ok) return setErr(data.error ?? "Could not save");
    onSaved(data);
  }

  async function remove() {
    if (!initial?.id || !confirm(`Delete ${initial.company}? This cannot be undone.`)) return;
    setBusy(true);
    const res = await fetch(`/api/applications/${initial.id}`, { method: "DELETE" });
    setBusy(false);
    if (res.ok) onDeleted?.(initial.id);
    else setErr("Could not delete");
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4" onMouseDown={onClose}>
      <form onSubmit={save} onMouseDown={(e) => e.stopPropagation()} className="card w-full max-w-lg space-y-3 p-5">
        <h2 className="text-lg font-semibold">{editing ? "Edit application" : "Add application"}</h2>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label">Company *</label>
            <input className="input" required autoFocus value={form.company} onChange={set("company")} />
          </div>
          <div>
            <label className="label">Role</label>
            <input className="input" value={form.role} onChange={set("role")} />
          </div>
          <div>
            <label className="label">Stage</label>
            <select className="input" value={form.stage} onChange={set("stage")}>
              {STAGES.map((s) => (
                <option key={s} value={s}>
                  {STAGE_LABELS[s]}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">Source</label>
            <select className="input" value={form.source} onChange={set("source")}>
              {SOURCES.map((s) => (
                <option key={s} value={s}>
                  {SOURCE_LABELS[s]}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">Applied on</label>
            <input className="input" type="date" value={form.appliedAt} onChange={set("appliedAt")} />
          </div>
          <div>
            <label className="label">Location</label>
            <input className="input" value={form.location} onChange={set("location")} />
          </div>
        </div>
        <div>
          <label className="label">Job posting URL</label>
          <input className="input" type="url" value={form.url} onChange={set("url")} placeholder="https://" />
        </div>
        <div>
          <label className="label">Notes</label>
          <textarea className="input min-h-20" value={form.notes} onChange={set("notes")} />
        </div>
        {err && <p className="text-sm text-red-700">{err}</p>}
        <div className="flex items-center gap-2 pt-1">
          {editing && (
            <button type="button" className="btn-danger" onClick={remove} disabled={busy}>
              Delete
            </button>
          )}
          <div className="ml-auto flex gap-2">
            <button type="button" className="btn-secondary" onClick={onClose}>
              Cancel
            </button>
            <button className="btn-primary" disabled={busy}>
              {busy ? "Saving…" : "Save"}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
