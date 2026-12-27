import { useState } from 'react';
import { apiFetch } from '../api.js';

export default function IngestionView({ batches, readOnlyDemo, onRefresh }) {
  const [format, setFormat] = useState('json');
  const [source, setSource] = useState('manual-upload');
  const [text, setText] = useState('');
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setResult(null);
    setError(null);
    try {
      let data;
      if (format === 'json') {
        const parsed = JSON.parse(text);
        const events = Array.isArray(parsed) ? parsed : parsed.events;
        data = await apiFetch('/api/ingest/json', {
          method: 'POST',
          body: JSON.stringify({ source, isSynthetic: true, events })
        });
      } else {
        data = await apiFetch(`/api/ingest/csv?source=${encodeURIComponent(source)}`, {
          method: 'POST',
          headers: { 'Content-Type': 'text/csv' },
          body: text
        });
      }
      setResult(data);
      await onRefresh();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="space-y-6">
      <form
        onSubmit={handleSubmit}
        className="space-y-4 rounded-xl border border-slate-800 bg-slate-900/60 p-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-semibold">Ingest Events (JSON / CSV)</h2>
          <div className="flex gap-2">
            <select
              value={format}
              onChange={(e) => setFormat(e.target.value)}
              className="rounded-md border border-slate-700 bg-slate-950 px-2.5 py-1 text-sm"
            >
              <option value="json">JSON</option>
              <option value="csv">CSV</option>
            </select>
            <input
              value={source}
              onChange={(e) => setSource(e.target.value)}
              placeholder="source name"
              className="rounded-md border border-slate-700 bg-slate-950 px-2.5 py-1 text-sm"
            />
          </div>
        </div>
        <textarea
          rows={6}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={
            format === 'json'
              ? 'Paste JSON array of events or { "events": [...] }'
              : 'Paste CSV with header row: eventId,occurredAt,eventType,action,outcome,actorIdentityId,...'
          }
          className="w-full rounded-lg border border-slate-700 bg-slate-950 p-3 font-mono text-xs text-slate-200"
        />
        <button
          type="submit"
          disabled={readOnlyDemo}
          className="rounded-lg bg-cyan-600 px-4 py-1.5 text-sm font-medium text-white hover:bg-cyan-500 disabled:opacity-50"
        >
          Import Idempotently
        </button>
        {error && <div className="text-sm text-rose-300">{error}</div>}
        {result && (
          <div className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 p-3 text-xs text-emerald-200">
            Batch {result.batchId}: received {result.totalReceived}, inserted {result.insertedCount},
            duplicates skipped {result.duplicateCount}, errors {result.errorCount}
          </div>
        )}
      </form>

      <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-5">
        <h3 className="mb-3 text-sm font-semibold">Recent Ingestion Batches</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-800 text-slate-400">
              <tr>
                <th className="py-2 pr-3">Source</th>
                <th className="py-2 pr-3">Format</th>
                <th className="py-2 pr-3">Received</th>
                <th className="py-2 pr-3">Inserted</th>
                <th className="py-2 pr-3">Duplicates</th>
                <th className="py-2 pr-3">Errors</th>
                <th className="py-2">Ingested At</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {batches.map((b) => (
                <tr key={b._id}>
                  <td className="py-2 pr-3 font-mono">{b.source}</td>
                  <td className="py-2 pr-3 uppercase">{b.format}</td>
                  <td className="py-2 pr-3">{b.totalReceived}</td>
                  <td className="py-2 pr-3 text-emerald-300">{b.insertedCount}</td>
                  <td className="py-2 pr-3 text-amber-300">{b.duplicateCount}</td>
                  <td className="py-2 pr-3 text-rose-300">{b.errorCount}</td>
                  <td className="py-2 text-slate-400">{new Date(b.ingestedAt).toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
