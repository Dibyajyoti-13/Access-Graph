import { useState } from 'react';

export default function TimelineView({ timeline, identities }) {
  const [identityFilter, setIdentityFilter] = useState('');
  const [outcomeFilter, setOutcomeFilter] = useState('');

  const events = (timeline?.events ?? []).filter((e) => {
    if (identityFilter && e.actor?.identityId !== identityFilter) return false;
    if (outcomeFilter && e.outcome !== outcomeFilter) return false;
    return true;
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-900/60 p-4">
        <div className="flex items-center gap-2">
          <span className="rounded bg-cyan-500/15 px-2 py-0.5 text-[11px] font-medium text-cyan-300 ring-1 ring-cyan-500/30">
            OBSERVED FACTS
          </span>
          <h2 className="text-base font-semibold">Activity Timeline ({events.length})</h2>
        </div>
        <div className="flex gap-2">
          <select
            value={identityFilter}
            onChange={(e) => setIdentityFilter(e.target.value)}
            className="rounded-md border border-slate-700 bg-slate-950 px-2.5 py-1 text-sm"
          >
            <option value="">All identities</option>
            {identities.map((i) => (
              <option key={i.identityId} value={i.identityId}>
                {i.displayName} ({i.identityId})
              </option>
            ))}
          </select>
          <select
            value={outcomeFilter}
            onChange={(e) => setOutcomeFilter(e.target.value)}
            className="rounded-md border border-slate-700 bg-slate-950 px-2.5 py-1 text-sm"
          >
            <option value="">All outcomes</option>
            <option value="success">success</option>
            <option value="denied">denied</option>
            <option value="failure">failure</option>
          </select>
        </div>
      </div>

      <div className="space-y-2">
        {events.map((ev) => (
          <div
            key={`${ev.source}:${ev.eventId}`}
            className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-800 bg-slate-900/40 px-4 py-3 text-sm"
          >
            <div className="space-y-0.5">
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs text-slate-400">
                  {new Date(ev.occurredAt).toISOString().replace('T', ' ').slice(0, 19)}Z
                </span>
                <span className="font-medium text-slate-100">{ev.actor?.displayName || ev.actor?.identityId}</span>
                <span className="text-slate-400">→</span>
                <span className="font-mono text-xs text-cyan-300">{ev.action}</span>
                {ev.resource?.name && (
                  <span className="rounded bg-slate-800 px-1.5 py-0.5 text-xs text-slate-200">
                    {ev.resource.name}
                  </span>
                )}
              </div>
              <div className="text-xs text-slate-500">
                eventId: {ev.eventId} · session: {ev.sessionId || '—'} · ip: {ev.network?.ip || '—'} ({ev.network?.geo || '—'})
              </div>
            </div>
            <span
              className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                ev.outcome === 'denied' || ev.outcome === 'failure'
                  ? 'bg-rose-500/15 text-rose-300 ring-1 ring-rose-500/30'
                  : 'bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-500/30'
              }`}
            >
              {ev.outcome}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
