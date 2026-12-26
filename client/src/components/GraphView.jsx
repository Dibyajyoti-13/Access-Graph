import { useMemo } from 'react';
import { ReactFlow, Background, Controls, MiniMap } from '@xyflow/react';
import '@xyflow/react/dist/style.css';

const COLUMN_X = {
  identity: 60,
  session: 330,
  resource: 620,
  finding: 900
};

const NODE_STYLE = {
  identity: { background: '#0f172a', color: '#e2e8f0', border: '1px solid #38bdf8' },
  session: { background: '#0f172a', color: '#cbd5e1', border: '1px solid #64748b' },
  resource: { background: '#0f172a', color: '#e2e8f0', border: '1px solid #22c55e' },
  finding: { background: '#451a03', color: '#fde68a', border: '2px dashed #f59e0b' }
};

export default function GraphView({ graph }) {
  const { flowNodes, flowEdges } = useMemo(() => {
    const counters = { identity: 0, session: 0, resource: 0, finding: 0 };
    const flowNodes = (graph?.nodes ?? []).map((n) => {
      const col = n.type in COLUMN_X ? n.type : 'resource';
      const idx = counters[col]++;
      return {
        id: n.id,
        position: { x: COLUMN_X[col], y: 40 + idx * 95 },
        data: { label: `${n.label}${n.sublabel ? ` (${n.sublabel})` : ''}` },
        style: {
          ...NODE_STYLE[col],
          borderRadius: 8,
          fontSize: 12,
          padding: '8px 10px',
          width: 210
        }
      };
    });

    const flowEdges = (graph?.edges ?? []).map((e) => {
      const stroke =
        e.kind === 'escalation'
          ? '#f43f5e'
          : e.kind === 'inferred'
            ? '#f59e0b'
            : e.kind === 'denied'
              ? '#fb923c'
              : '#475569';
      return {
        id: e.id,
        source: e.source,
        target: e.target,
        label: e.label,
        animated: e.kind === 'escalation' || e.kind === 'inferred',
        style: {
          stroke,
          strokeWidth: e.kind === 'escalation' ? 2 : 1.3,
          strokeDasharray: e.kind === 'inferred' ? '5 4' : undefined
        },
        labelStyle: { fill: '#94a3b8', fontSize: 10 }
      };
    });

    return { flowNodes, flowEdges };
  }, [graph]);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-900/60 px-4 py-3 text-xs">
        <div className="flex flex-wrap gap-4">
          <span className="text-sky-300">■ Identity</span>
          <span className="text-slate-300">■ Session</span>
          <span className="text-emerald-300">■ Resource</span>
          <span className="text-amber-300">⬚ Inferred Finding</span>
          <span className="text-rose-300">— Escalation</span>
        </div>
        <span className="text-slate-400">
          {flowNodes.length} nodes · {flowEdges.length} edges
        </span>
      </div>

      <div className="h-[560px] overflow-hidden rounded-xl border border-slate-800 bg-slate-950">
        <ReactFlow nodes={flowNodes} edges={flowEdges} fitView>
          <Background color="#1e293b" gap={20} />
          <Controls />
          <MiniMap nodeColor="#334155" maskColor="rgba(2, 6, 23, 0.7)" />
        </ReactFlow>
      </div>
    </div>
  );
}
