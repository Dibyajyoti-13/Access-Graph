import { useCallback, useEffect, useState } from 'react';
import { apiFetch } from './api.js';
import OverviewView from './components/OverviewView.jsx';
import IngestionView from './components/IngestionView.jsx';
import TimelineView from './components/TimelineView.jsx';
import PermissionsView from './components/PermissionsView.jsx';
import FindingsView from './components/FindingsView.jsx';
import CasesView from './components/CasesView.jsx';
import GraphView from './components/GraphView.jsx';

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
  const [identities, setIdentities] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [timeline, setTimeline] = useState({ count: 0, events: [], summary: {} });
  const [batches, setBatches] = useState([]);
  const [permHistory, setPermHistory] = useState([]);
  const [escalations, setEscalations] = useState([]);
  const [findings, setFindings] = useState([]);
  const [cases, setCases] = useState([]);
  const [graph, setGraph] = useState({ nodes: [], edges: [] });

  const loadAll = useCallback(async () => {
    try {
      const [h, idRes, sessRes, tlRes, batchRes, permRes, escRes, fRes, cRes, gRes] =
        await Promise.all([
          apiFetch('/api/health'),
          apiFetch('/api/identities'),
          apiFetch('/api/sessions'),
          apiFetch('/api/timeline?limit=200'),
          apiFetch('/api/ingest/batches'),
          apiFetch('/api/permissions/history'),
          apiFetch('/api/permissions/escalations'),
          apiFetch('/api/findings'),
          apiFetch('/api/cases'),
          apiFetch('/api/graph')
        ]);
      setHealth(h);
      setError(null);
      setIdentities(idRes.identities ?? []);
      setSessions(sessRes.sessions ?? []);
      setTimeline(tlRes);
      setBatches(batchRes.batches ?? []);
      setPermHistory(permRes.changes ?? []);
      setEscalations(escRes.escalations ?? []);
      setFindings(fRes.findings ?? []);
      setCases(cRes.cases ?? []);
      setGraph(gRes);
    } catch (err) {
      setError(err.message);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleOpenCaseFromFinding = async (finding) => {
    await apiFetch('/api/cases', {
      method: 'POST',
      body: JSON.stringify({
        title: `[${finding.ruleId}] ${finding.summary}`,
        description: finding.rationale,
        severity: finding.severity,
        findingIds: [finding.findingId],
        evidenceEventIds: finding.evidenceEventIds,
        tags: [finding.ruleId]
      })
    });
    await loadAll();
    setActiveTab('cases');
  };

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
            {health?.readOnlyDemo && (
              <span className="rounded-full border border-sky-500/40 bg-sky-500/10 px-2.5 py-0.5 text-xs font-medium text-sky-300">
                READ-ONLY DEMO
              </span>
            )}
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
              {health?.status === 'ok' ? 'API & DB OK' : error ? 'API unreachable' : 'Checking...'}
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

      <main className="mx-auto max-w-7xl px-6 py-6">
        {health?.readOnlyDemo && (
          <div className="mb-4 rounded-lg border border-sky-500/40 bg-sky-500/10 px-4 py-2 text-sm text-sky-200">
            Read-only demo mode is enabled on this public deployment. You can explore all seeded
            synthetic data, timelines, permission history, findings, cases, and the graph, but
            write operations (seeding, ingestion, running rules, creating/updating cases) are
            disabled because this prototype has no authentication.
          </div>
        )}
        {error && (
          <div className="mb-4 rounded-lg border border-rose-500/40 bg-rose-500/10 px-4 py-2 text-sm text-rose-200">
            API error: {error}
          </div>
        )}

        {activeTab === 'overview' && (
          <OverviewView
            identities={identities}
            sessions={sessions}
            timeline={timeline}
            findings={findings}
            cases={cases}
            readOnlyDemo={Boolean(health?.readOnlyDemo)}
            onRefresh={loadAll}
          />
        )}
        {activeTab === 'ingestion' && (
          <IngestionView
            batches={batches}
            readOnlyDemo={Boolean(health?.readOnlyDemo)}
            onRefresh={loadAll}
          />
        )}
        {activeTab === 'timeline' && (
          <TimelineView timeline={timeline} identities={identities} />
        )}
        {activeTab === 'permissions' && (
          <PermissionsView permHistory={permHistory} escalations={escalations} />
        )}
        {activeTab === 'findings' && (
          <FindingsView
            findings={findings}
            readOnlyDemo={Boolean(health?.readOnlyDemo)}
            onRefresh={loadAll}
            onOpenCase={handleOpenCaseFromFinding}
          />
        )}
        {activeTab === 'cases' && (
          <CasesView
            cases={cases}
            readOnlyDemo={Boolean(health?.readOnlyDemo)}
            onRefresh={loadAll}
          />
        )}
        {activeTab === 'graph' && <GraphView graph={graph} />}
      </main>
    </div>
  );
}
