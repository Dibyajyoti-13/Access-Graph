import { useState } from 'react';
import { apiFetch } from '../api.js';

export default function CasesView({ cases, readOnlyDemo, onRefresh }) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [severity, setSeverity] = useState('high');
  const [noteDrafts, setNoteDrafts] = useState({});

  const createCase = async (e) => {
    e.preventDefault();
    if (!title.trim()) return;
    await apiFetch('/api/cases', {
      method: 'POST',
      body: JSON.stringify({ title, description, severity })
    });
    setTitle('');
    setDescription('');
    await onRefresh();
  };

  const addNote = async (caseId) => {
    const text = (noteDrafts[caseId] || '').trim();
    if (!text) return;
    await apiFetch(`/api/cases/${caseId}/notes`, {
      method: 'POST',
      body: JSON.stringify({ author: 'investigator', text })
    });
    setNoteDrafts((prev) => ({ ...prev, [caseId]: '' }));
    await onRefresh();
  };

  const updateStatus = async (caseId, status) => {
    await apiFetch(`/api/cases/${caseId}`, {
      method: 'PATCH',
      body: JSON.stringify({ status })
    });
    await onRefresh();
  };

  return (
    <div className="space-y-6">
      <form
        onSubmit={createCase}
        className="flex flex-wrap gap-2 rounded-xl border border-slate-800 bg-slate-900/60 p-4"
      >
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="New investigation case title..."
          className="min-w-60 flex-1 rounded-md border border-slate-700 bg-slate-950 px-3 py-1.5 text-sm"
        />
        <select
          value={severity}
          onChange={(e) => setSeverity(e.target.value)}
          className="rounded-md border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-sm"
        >
          <option value="low">low</option>
          <option value="medium">medium</option>
          <option value="high">high</option>
          <option value="critical">critical</option>
        </select>
        <button
          type="submit"
          disabled={readOnlyDemo}
          className="rounded-md bg-cyan-600 px-4 py-1.5 text-sm font-medium text-white hover:bg-cyan-500 disabled:opacity-50"
        >
          Create Case
        </button>
      </form>

      <div className="space-y-3">
        {cases.length === 0 ? (
          <div className="rounded-lg border border-slate-800 bg-slate-900/40 p-6 text-center text-sm text-slate-400">
            No cases yet. Create one above or click &ldquo;Open Case&rdquo; on any finding.
          </div>
        ) : (
          cases.map((c) => (
            <div
              key={c.caseId}
              className="rounded-xl border border-slate-800 bg-slate-900/50 p-4 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="mr-2 font-mono text-xs text-slate-400">{c.caseId}</span>
                  <span className="font-semibold text-slate-100">{c.title}</span>
                </div>
                <select
                  value={c.status}
                  disabled={readOnlyDemo}
                  onChange={(e) => updateStatus(c.caseId, e.target.value)}
                  className="rounded-md border border-slate-700 bg-slate-950 px-2 py-1 text-xs disabled:opacity-50"
                >
                  <option value="open">open</option>
                  <option value="in_progress">in_progress</option>
                  <option value="closed">closed</option>
                </select>
              </div>
              {c.description && <p className="text-xs text-slate-400">{c.description}</p>}
              {c.notes?.length > 0 && (
                <div className="space-y-1 border-t border-slate-800 pt-2">
                  {c.notes.map((n, idx) => (
                    <div key={n._id || idx} className="text-xs text-slate-300">
                      <span className="font-mono text-cyan-300">{n.author}:</span> {n.text}
                    </div>
                  ))}
                </div>
              )}
              <div className="flex gap-2">
                <input
                  value={noteDrafts[c.caseId] || ''}
                  onChange={(e) =>
                    setNoteDrafts((prev) => ({ ...prev, [c.caseId]: e.target.value }))
                  }
                  placeholder="Add investigator note..."
                  className="flex-1 rounded-md border border-slate-700 bg-slate-950 px-2.5 py-1 text-xs"
                />
                <button
                  type="button"
                  disabled={readOnlyDemo}
                  onClick={() => addNote(c.caseId)}
                  className="rounded-md border border-slate-700 bg-slate-800 px-3 py-1 text-xs hover:bg-slate-700 disabled:opacity-50"
                >
                  Add Note
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
