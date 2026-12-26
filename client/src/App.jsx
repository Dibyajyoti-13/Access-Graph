import { useEffect, useState } from 'react';

const NAV_ITEMS = [
  { id: 'overview', label: 'Overview' },
  { id: 'ingestion', label: 'Ingestion' },
  { id: 'timeline', label: 'Timeline' },
  { id: 'permissions', label: 'Permissions' },
  { id: 'findings', label: 'Findings' },
  { id: 'cases', label: 'Cases' },
  { id: 'graph', label: 'Graph' }
];

export default function App() {
  const [activeTab, setActiveTab] = useState('overview');
  const [health, setHealth] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/health')
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.status || 'API unavailable');
        if (!cancelled) setHealth(data);
      })
      .catch((err) => {
        if (!cancelled) setError(err.message);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <header className="border-b border-slate-800 bg-slate-900/70 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-cyan-500/15 ring-1 ring-cyan-400/40">
              <svg
                className="h-5 w-5 text-cyan-300"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
              >
                <circle cx="6" cy="6" r="2.5" />
                <circle cx="18" cy="6" r="2.5" />
                <circle cx="12" cy="18" r="2.5" />
                <path d="M8.2 7.2L10.8 15.8M15.8 7.2L13.2 15.8M8.5 6h7" />
              </svg>
            </div>
            <div>
              <h1 className="text-lg font-semibold tracking-tight">AccessGraph</h1>
              <p className="text-xs text-slate-400">Access intelligence &amp; forensics</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span className="rounded-full border border-amber-500/40 bg-amber-500/10 px-2.5 py-0.5 text-xs font-medium text-amber-300">
              SYNTHETIC DATA
            </span>
            <span
              className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                health?.status === 'ok'
                  ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                  : 'border-rose-500/40 bg-rose-500/10 text-rose-300'
              }`}
            >
              {health?.status === 'ok'
                ? `API & DB OK`
                : error
                  ? 'API unreachable'
                  : 'Checking API...'}
            </span>
          </div>
        </div>

        <nav className="mx-auto flex max-w-7xl gap-1 overflow-x-auto px-6 pb-2">
          {NAV_ITEMS.map((item) => (
            <button
              key={item.id}
              onClick={() => setActiveTab(item.id)}
              className={`rounded-md px-3 py-1.5 text-sm font-medium transition ${
                activeTab === item.id
                  ? 'bg-slate-800 text-cyan-300'
                  : 'text-slate-400 hover:bg-slate-900 hover:text-slate-200'
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>
      </header>

      <main className="mx-auto max-w-7xl px-6 py-8">
        <section className="rounded-xl border border-slate-800 bg-slate-900/50 p-6">
          <h2 className="text-base font-semibold text-slate-100">
            Platform Health &amp; Scaffold
          </h2>
          <p className="mt-1 text-sm text-slate-400">
            Observed facts (append-only events) and inferred suspicion (detection findings)
            will remain structurally and visually separated across the API and UI.
          </p>

          <div className="mt-5 grid gap-4 sm:grid-cols-3">
            <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-4">
              <div className="text-xs uppercase tracking-wider text-slate-400">API Status</div>
              <div className="mt-1 text-sm font-mono text-slate-100">
                {health ? health.status : error ? `error: ${error}` : 'loading...'}
              </div>
            </div>
            <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-4">
              <div className="text-xs uppercase tracking-wider text-slate-400">Database</div>
              <div className="mt-1 text-sm font-mono text-slate-100">
                {health?.db ? `${health.db.state} (${health.db.name})` : '—'}
              </div>
            </div>
            <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-4">
              <div className="text-xs uppercase tracking-wider text-slate-400">Active View</div>
              <div className="mt-1 text-sm font-mono text-cyan-300">{activeTab}</div>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
