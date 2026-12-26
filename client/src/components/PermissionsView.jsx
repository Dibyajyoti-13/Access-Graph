export default function PermissionsView({ permHistory, escalations }) {
  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-rose-500/30 bg-rose-500/5 p-5">
        <h2 className="text-base font-semibold text-rose-200">
          Privilege Escalations ({escalations.length})
        </h2>
        <div className="mt-3 space-y-2">
          {escalations.map((esc) => (
            <div
              key={esc.changeId}
              className="rounded-lg border border-rose-500/30 bg-slate-950/60 p-3 text-sm"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="font-mono text-xs text-slate-400">{esc.actorIdentityId}</span>
                  <span className="mx-1.5 text-slate-500">granted</span>
                  <span className="font-mono text-xs text-rose-300">{esc.permission}</span>
                  <span className="mx-1.5 text-slate-500">to</span>
                  <span className="font-medium text-slate-100">{esc.targetIdentityId}</span>
                </div>
                <span className="rounded-full bg-rose-500/20 px-2 py-0.5 text-xs text-rose-200">
                  {esc.subsequentSensitiveEventCount} sensitive event(s) within {esc.windowMinutes}m
                </span>
              </div>
              {esc.reason && <p className="mt-1 text-xs text-slate-400">{esc.reason}</p>}
            </div>
          ))}
        </div>
      </div>

      <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-5">
        <div className="mb-3 flex items-center gap-2">
          <span className="rounded bg-cyan-500/15 px-2 py-0.5 text-[11px] font-medium text-cyan-300 ring-1 ring-cyan-500/30">
            APPEND-ONLY HISTORY
          </span>
          <h3 className="text-sm font-semibold">All Permission Changes</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-800 text-slate-400">
              <tr>
                <th className="py-2 pr-3">Occurred At</th>
                <th className="py-2 pr-3">Actor</th>
                <th className="py-2 pr-3">Target</th>
                <th className="py-2 pr-3">Type</th>
                <th className="py-2 pr-3">Permission</th>
                <th className="py-2">Escalation</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {permHistory.map((p) => (
                <tr key={p.changeId}>
                  <td className="py-2 pr-3 font-mono text-slate-400">
                    {new Date(p.occurredAt).toISOString().replace('T', ' ').slice(0, 19)}Z
                  </td>
                  <td className="py-2 pr-3">{p.actor?.displayName || p.actorIdentityId}</td>
                  <td className="py-2 pr-3">{p.target?.displayName || p.targetIdentityId}</td>
                  <td className="py-2 pr-3 font-mono">{p.changeType}</td>
                  <td className="py-2 pr-3 font-mono text-cyan-300">{p.permission}</td>
                  <td className="py-2">
                    {p.isEscalation ? (
                      <span className="rounded bg-rose-500/20 px-1.5 py-0.5 text-rose-300">yes</span>
                    ) : (
                      <span className="text-slate-500">no</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
