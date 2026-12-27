import { useState } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid
} from 'recharts';
import { apiFetch } from '../api.js';

export default function OverviewView({
  identities,
  sessions,
  timeline,
  findings,
  cases,
  readOnlyDemo,
  onRefresh
}) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(null);

  const runAction = async (label, path) => {
    setBusy(true);
    setMessage(null);
    try {
      const data = await apiFetch(path, { method: 'POST' });
      setMessage(
        `${label}: ${
          data.insertedCount !== undefined
            ? `inserted ${data.insertedCount}, duplicates ${data.duplicateCount}`
            : `matched ${data.totalMatched}, created ${data.createdCount}`
        }`
      );
      await onRefresh();
    } catch (err) {
      setMessage(`Error: ${err.message}`);
    } finally {
      setBusy(false);
    }
  };

  const eventTypeData = Object.entries(timeline?.summary?.byEventType ?? {}).map(
    ([name, count]) => ({ name: name.replaceAll('_', ' '), count })
  );

  const outcomeData = Object.entries(timeline?.summary?.byOutcome ?? {}).map(
    ([name, count]) => ({ name, count })
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-900/60 p-5">
        <div>
          <h2 className="text-lg font-semibold">Access Intelligence Overview</h2>
          <p className="text-sm text-slate-400">
            Observed facts (solid slate/cyan) and inferred suspicion (dashed amber/rose) are
            stored and displayed separately.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            disabled={busy || readOnlyDemo}
            onClick={() => runAction('Seed', '/api/ingest/seed')}
            className="rounded-lg border border-cyan-500/40 bg-cyan-500/15 px-3 py-1.5 text-sm font-medium text-cyan-200 hover:bg-cyan-500/25 disabled:opacity-50"
          >
            Seed Synthetic Data
          </button>
          <button
            disabled={busy || readOnlyDemo}
            onClick={() => runAction('Detection', '/api/findings/run')}
            className="rounded-lg border border-amber-500/40 bg-amber-500/15 px-3 py-1.5 text-sm font-medium text-amber-200 hover:bg-amber-500/25 disabled:opacity-50"
          >
            Run Detection Rules
          </button>
        </div>
      </div>

      {message && (
        <div className="rounded-lg border border-slate-700 bg-slate-900 px-4 py-2 text-sm text-slate-200">
          {message}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <KpiCard label="Identities" value={identities.length} tone="observed" />
        <KpiCard label="Sessions" value={sessions.length} tone="observed" />
        <KpiCard label="Observed Events" value={timeline?.count ?? 0} tone="observed" />
        <KpiCard label="Inferred Findings" value={findings.length} tone="inferred" />
        <KpiCard label="Open Cases" value={cases.filter((c) => c.status !== 'closed').length} tone="neutral" />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-5">
          <h3 className="mb-3 text-sm font-semibold text-slate-200">Events by Type</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={eventTypeData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="name" tick={{ fill: '#94a3b8', fontSize: 10 }} interval={0} angle={-20} textAnchor="end" height={55} />
                <YAxis tick={{ fill: '#94a3b8', fontSize: 11 }} allowDecimals={false} />
                <Tooltip contentStyle={{ background: '#0f172a', border: '1px solid #334155', color: '#e2e8f0' }} />
                <Bar dataKey="count" fill="#22d3ee" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-5">
          <h3 className="mb-3 text-sm font-semibold text-slate-200">Events by Outcome</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={outcomeData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="name" tick={{ fill: '#94a3b8', fontSize: 11 }} />
                <YAxis tick={{ fill: '#94a3b8', fontSize: 11 }} allowDecimals={false} />
                <Tooltip contentStyle={{ background: '#0f172a', border: '1px solid #334155', color: '#e2e8f0' }} />
                <Bar dataKey="count" fill="#38bdf8" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}

function KpiCard({ label, value, tone }) {
  const cls =
    tone === 'inferred'
      ? 'border-dashed border-amber-500/50 bg-amber-500/5'
      : tone === 'observed'
        ? 'border-slate-800 bg-slate-900/60'
        : 'border-slate-800 bg-slate-900/40';
  return (
    <div className={`rounded-xl border p-4 ${cls}`}>
      <div className="text-xs uppercase tracking-wider text-slate-400">{label}</div>
      <div className="mt-1 text-2xl font-semibold text-slate-100">{value}</div>
      <div className="mt-1 text-[11px] text-slate-500">
        {tone === 'inferred' ? 'Inferred suspicion' : tone === 'observed' ? 'Observed fact' : 'Investigation'}
      </div>
    </div>
  );
}
