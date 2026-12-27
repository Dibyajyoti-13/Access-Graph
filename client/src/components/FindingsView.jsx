import { apiFetch } from '../api.js';

export default function FindingsView({ findings, readOnlyDemo, onRefresh, onOpenCase }) {
  const updateStatus = async (findingId, status) => {
    await apiFetch(`/api/findings/${encodeURIComponent(findingId)}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status })
    });
    await onRefresh();
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-dashed border-amber-500/50 bg-amber-500/5 p-4">
        <div className="flex items-center gap-2">
          <span className="rounded bg-amber-500/20 px-2 py-0.5 text-[11px] font-medium text-amber-200 ring-1 ring-amber-500/40">
            INFERRED SUSPICION
          </span>
          <h2 className="text-base font-semibold text-amber-100">
            Detection Findings ({findings.length})
          </h2>
        </div>
        <button
          disabled={readOnlyDemo}
          onClick={async () => {
            await apiFetch('/api/findings/run', { method: 'POST' });
            await onRefresh();
          }}
          className="rounded-lg border border-amber-500/40 bg-amber-500/15 px-3 py-1 text-xs font-medium text-amber-200 hover:bg-amber-500/25 disabled:opacity-50"
        >
          Re-run Rules
        </button>
      </div>

      {findings.length === 0 ? (
        <div className="rounded-lg border border-slate-800 bg-slate-900/40 p-6 text-center text-sm text-slate-400">
          No findings yet. Click &ldquo;Re-run Rules&rdquo; to evaluate all 3 explainable detection rules.
        </div>
      ) : (
        <div className="space-y-3">
          {findings.map((f) => (
            <div
              key={f.findingId}
              className="rounded-xl border border-dashed border-amber-500/40 bg-slate-900/60 p-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs text-amber-300">{f.ruleId}</span>
                    <span className="rounded-full bg-rose-500/20 px-2 py-0.5 text-[11px] font-medium uppercase text-rose-200">
                      {f.severity}
                    </span>
                    <span className="text-xs text-slate-400">
                      confidence {(f.confidence * 100).toFixed(0)}%
                    </span>
                  </div>
                  <h3 className="mt-1 font-medium text-slate-100">{f.summary}</h3>
                  <p className="mt-1 text-xs text-slate-400">{f.rationale}</p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {f.evidenceEventIds.map((ev) => (
                      <span
                        key={`${ev.source}:${ev.eventId}`}
                        className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[11px] text-cyan-300"
                      >
                        {ev.eventId}
                      </span>
                    ))}
                  </div>
                </div>
                <div className="flex flex-col items-end gap-2">
                  <select
                    value={f.status}
                    disabled={readOnlyDemo}
                    onChange={(e) => updateStatus(f.findingId, e.target.value)}
                    className="rounded-md border border-slate-700 bg-slate-950 px-2 py-1 text-xs disabled:opacity-50"
                  >
                    <option value="open">open</option>
                    <option value="investigating">investigating</option>
                    <option value="resolved">resolved</option>
                    <option value="dismissed">dismissed</option>
                  </select>
                  <button
                    disabled={readOnlyDemo}
                    onClick={() => onOpenCase(f)}
                    className="rounded-md border border-cyan-500/40 bg-cyan-500/10 px-2.5 py-1 text-xs text-cyan-200 hover:bg-cyan-500/20 disabled:opacity-50"
                  >
                    Open Case
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
