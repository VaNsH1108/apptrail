"use client";

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { Analytics } from "@/lib/analytics";
import { SOURCE_LABELS, STAGE_LABELS } from "@/lib/domain";

const pct = (v: number | null) => (v === null ? "–" : `${Math.round(v * 100)}%`);

function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="card p-4">
      <div className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</div>
      <div className="mt-1 text-2xl font-semibold tabular-nums">{value}</div>
      {hint && <div className="mt-0.5 text-xs text-slate-500">{hint}</div>}
    </div>
  );
}

export function Charts({ data }: { data: Analytics }) {
  const weekly = data.perWeek.map((w) => ({ ...w, label: new Date(w.week + "T00:00:00Z").toLocaleDateString("en-GB", { month: "short", day: "numeric", timeZone: "UTC" }) }));
  const maxFunnel = Math.max(1, ...data.funnel.map((f) => f.count));

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
        <Stat label="Applied" value={String(data.totals.applied)} hint={`${data.totals.tracked} tracked`} />
        <Stat label="Active" value={String(data.totals.active)} />
        <Stat label="Response rate" value={pct(data.responseRate)} hint="replied in any way" />
        <Stat label="Avg. days to response" value={data.avgDaysToResponse === null ? "–" : data.avgDaysToResponse.toFixed(1)} />
        <Stat label="Offers" value={String(data.totals.offers)} hint={`${data.totals.rejections} rejections`} />
      </div>

      <section className="card p-4">
        <h2 className="mb-3 font-semibold">Applications per week</h2>
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={weekly} margin={{ top: 4, right: 8, bottom: 0, left: -20 }}>
              <CartesianGrid vertical={false} stroke="#e2e8f0" />
              <XAxis dataKey="label" tick={{ fontSize: 12, fill: "#64748b" }} tickLine={false} axisLine={false} />
              <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: "#64748b" }} tickLine={false} axisLine={false} />
              <Tooltip cursor={{ fill: "#f1f5f9" }} formatter={(v) => [v, "Applications"]} labelFormatter={(l) => `Week of ${l}`} />
              <Bar dataKey="count" fill="#4f46e5" radius={[4, 4, 0, 0]} maxBarSize={40} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="card p-4">
          <h2 className="mb-1 font-semibold">Stage conversion funnel</h2>
          <p className="mb-3 text-xs text-slate-500">Cards that reached each stage or beyond, and the share that made it from the previous step.</p>
          <div className="space-y-2">
            {data.funnel.map((f) => (
              <div key={f.stage} className="flex items-center gap-3 text-sm">
                <div className="w-32 shrink-0 text-slate-600">{STAGE_LABELS[f.stage]}</div>
                <div className="h-7 flex-1 rounded bg-slate-100">
                  <div className="flex h-7 items-center rounded bg-indigo-500 px-2 text-xs font-medium text-white" style={{ width: `${Math.max(4, (f.count / maxFunnel) * 100)}%` }}>
                    {f.count}
                  </div>
                </div>
                <div className="w-12 text-right tabular-nums text-slate-500">{f.conversion === null ? "" : pct(f.conversion)}</div>
              </div>
            ))}
          </div>
        </section>

        <section className="card p-4">
          <h2 className="mb-3 font-semibold">By source</h2>
          {data.bySource.length === 0 ? (
            <p className="text-sm text-slate-500">No applications yet.</p>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs uppercase tracking-wide text-slate-500">
                  <th className="pb-2 font-medium">Source</th>
                  <th className="pb-2 text-right font-medium">Applied</th>
                  <th className="pb-2 text-right font-medium">Response</th>
                  <th className="pb-2 text-right font-medium">Interviews</th>
                  <th className="pb-2 text-right font-medium">Offers</th>
                </tr>
              </thead>
              <tbody className="tabular-nums">
                {data.bySource.map((s) => (
                  <tr key={s.source} className="border-t border-slate-100">
                    <td className="py-2">{SOURCE_LABELS[s.source]}</td>
                    <td className="py-2 text-right">{s.applied}</td>
                    <td className="py-2 text-right">{pct(s.responseRate)}</td>
                    <td className="py-2 text-right">{s.interviews}</td>
                    <td className="py-2 text-right">{s.offers}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      </div>
    </div>
  );
}
