import React, { useState } from 'react';
import {
  Activity,
  CheckCircle2,
  Power,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { NodeTopology } from '../components/NodeTopology';
import type { NodeMessage, SimulationState, TrustScoresResponse, VirtualNode } from '../types';

interface NetworkProps {
  nodes: VirtualNode[];
  messages: NodeMessage[];
  simulation: SimulationState;
  onSimulateFailure: (nodeId: string) => Promise<void>;
  onRecoverNode: (nodeId: string) => Promise<void>;
  busy: boolean;
}

export const NetworkSection: React.FC<NetworkProps> = ({
  nodes,
  messages,
  simulation,
  onSimulateFailure,
  onRecoverNode,
  busy,
}) => {
  const [selectedId, setSelectedId] = useState<string>('rainfall_node');
  const selected = nodes.find((n) => n.id === selectedId) || nodes[0];

  const activeCount = nodes.filter((n) => n.status === 'active').length;

  return (
    <div className="space-y-6">
      {/* Self-Healing Network Health Header */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="rounded-xl border border-slate-800 bg-[#091426] p-4">
          <div className="text-xs text-slate-400">Active Virtual AI Nodes</div>
          <div className="mt-1 text-2xl font-bold text-white">{activeCount} / 5 Operational</div>
          <div className="mt-1 text-xs text-slate-400">
            {activeCount < 5
              ? 'Self-healing failover routing active across surviving nodes'
              : 'Full decentralized mesh consensus active'}
          </div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-[#091426] p-4">
          <div className="text-xs text-slate-400">Network Health (Before → After)</div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-lg text-slate-400">{simulation.previous_network_health_pct}%</span>
            <span className="text-slate-500">→</span>
            <span
              className={`text-2xl font-bold ${
                simulation.network_health_pct >= 85
                  ? 'text-emerald-400'
                  : simulation.network_health_pct >= 65
                  ? 'text-amber-400'
                  : 'text-red-400'
              }`}
            >
              {simulation.network_health_pct}%
            </span>
          </div>
          <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-800">
            <div
              className={`h-full transition-all ${
                simulation.network_health_pct >= 85 ? 'bg-emerald-500' : 'bg-amber-500'
              }`}
              style={{ width: `${simulation.network_health_pct}%` }}
            />
          </div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-[#091426] p-4">
          <div className="text-xs text-slate-400">Self-Healing Controls</div>
          <p className="mt-1 text-xs text-slate-300">
            Simulate failure on any node to verify mesh continuity, then recover it to restore 100% capacity.
          </p>
          {selected && (
            <div className="mt-2.5 flex gap-2">
              {selected.status === 'active' ? (
                <button
                  disabled={busy}
                  onClick={() => onSimulateFailure(selected.id)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-red-500/40 bg-red-600/20 px-3 py-1.5 text-xs font-semibold text-red-200 hover:bg-red-600/30 disabled:opacity-50"
                >
                  <Power className="h-3.5 w-3.5" /> Fail {selected.name.split(' ')[0]} Node
                </button>
              ) : (
                <button
                  disabled={busy}
                  onClick={() => onRecoverNode(selected.id)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-600/20 px-3 py-1.5 text-xs font-semibold text-emerald-200 hover:bg-emerald-600/30 disabled:opacity-50"
                >
                  <RotateCcw className="h-3.5 w-3.5" /> Recover {selected.name.split(' ')[0]} Node
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Interactive Node Graph */}
      <NodeTopology nodes={nodes} selectedNodeId={selectedId} onSelectNode={setSelectedId} />

      {/* 5 Nodes Cards + Selected Node Inspector */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <div className="space-y-2.5">
          <h3 className="text-sm font-semibold text-white">Virtual AI Nodes (5)</h3>
          {nodes.map((node) => {
            const isFailed = node.status !== 'active';
            return (
              <div
                key={node.id}
                onClick={() => setSelectedId(node.id)}
                className={`cursor-pointer rounded-xl border p-3 transition ${
                  node.id === selectedId
                    ? 'border-cyan-500 bg-[#102443]'
                    : 'border-slate-800 bg-[#091426] hover:border-slate-700'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className={`h-2.5 w-2.5 rounded-full ${
                        isFailed ? 'bg-red-500 animate-pulse' : 'bg-emerald-400'
                      }`}
                    />
                    <span className="text-xs font-semibold text-white">{node.name}</span>
                  </div>
                  <span className="text-[11px] font-medium text-cyan-300">
                    Trust {node.trust_score.toFixed(0)}
                  </span>
                </div>
                <p className="mt-1 text-[11px] text-slate-400">{node.role}</p>
                <div className="mt-2 flex items-center justify-between">
                  <span
                    className={`text-[10px] font-semibold uppercase ${
                      isFailed ? 'text-red-400' : 'text-emerald-400'
                    }`}
                  >
                    {node.status} · Failures: {node.failure_count}
                  </span>
                  {isFailed ? (
                    <button
                      disabled={busy}
                      onClick={(e) => {
                        e.stopPropagation();
                        onRecoverNode(node.id);
                      }}
                      className="rounded bg-emerald-600/30 px-2 py-0.5 text-[11px] font-medium text-emerald-200 hover:bg-emerald-600/50"
                    >
                      Recover
                    </button>
                  ) : (
                    <button
                      disabled={busy}
                      onClick={(e) => {
                        e.stopPropagation();
                        onSimulateFailure(node.id);
                      }}
                      className="rounded bg-red-600/25 px-2 py-0.5 text-[11px] font-medium text-red-200 hover:bg-red-600/40"
                    >
                      Simulate Fail
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Node Detailed Inspector */}
        {selected && (
          <div className="rounded-xl border border-slate-800 bg-[#091426] p-5 lg:col-span-2 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
              <div>
                <h3 className="text-base font-semibold text-white">{selected.name}</h3>
                <p className="text-xs text-slate-400">{selected.role}</p>
              </div>
              <span
                className={`rounded-full border px-3 py-1 text-xs font-semibold uppercase ${
                  selected.status === 'active'
                    ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                    : 'border-red-500/40 bg-red-500/15 text-red-300'
                }`}
              >
                {selected.status}
              </span>
            </div>

            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Processing Logic
              </div>
              <p className="mt-1 rounded-lg border border-slate-800 bg-[#060f1e] p-3 text-xs text-slate-200">
                {selected.processing_logic}
              </p>
            </div>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <div>
                <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Latest Input Payload
                </div>
                <pre className="mt-1 max-h-40 overflow-auto rounded-lg border border-slate-800 bg-[#060f1e] p-2.5 text-[11px] text-cyan-200">
                  {JSON.stringify(selected.last_input, null, 2)}
                </pre>
              </div>
              <div>
                <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Latest Output Payload
                </div>
                <pre className="mt-1 max-h-40 overflow-auto rounded-lg border border-slate-800 bg-[#060f1e] p-2.5 text-[11px] text-emerald-200">
                  {JSON.stringify(selected.last_output, null, 2)}
                </pre>
              </div>
            </div>

            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Node Communication History
              </div>
              <div className="mt-1.5 max-h-44 space-y-1.5 overflow-y-auto">
                {selected.communication_history.map((item, idx) => (
                  <div
                    key={idx}
                    className="flex items-start justify-between gap-2 rounded-lg border border-slate-800 bg-[#060f1e] px-3 py-2 text-xs"
                  >
                    <div>
                      <span className="font-semibold text-cyan-300">
                        [{item.direction}] {item.peer}
                      </span>{' '}
                      <span className="text-slate-400">({item.type})</span>
                      <p className="text-slate-300">{item.summary}</p>
                    </div>
                    <Activity className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-500" />
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Global Message Exchange Log */}
      <div className="rounded-xl border border-slate-800 bg-[#091426] p-4">
        <h3 className="mb-3 text-sm font-semibold text-white">Inter-Node Decentralized Exchange Log</h3>
        <div className="max-h-56 overflow-y-auto space-y-2">
          {messages.slice(0, 14).map((m) => (
            <div
              key={m.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-800 bg-[#060f1e] px-3 py-2 text-xs"
            >
              <div className="flex items-center gap-2">
                <span className="rounded bg-blue-500/20 px-2 py-0.5 font-mono text-[11px] text-blue-300">
                  {m.from_node} → {m.to_node}
                </span>
                <span className="text-slate-200">{m.summary}</span>
              </div>
              <span className={`text-[11px] ${m.accepted ? 'text-emerald-400' : 'text-red-400'}`}>
                {m.accepted ? 'Verified' : 'Rejected'}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

interface TrustProps {
  trustData: TrustScoresResponse | null;
  onInjectConflict: (nodeId: 'rainfall_node' | 'water_node') => Promise<void>;
  onClearAnomaly: () => Promise<void>;
  busy: boolean;
}

export const TrustSection: React.FC<TrustProps> = ({
  trustData,
  onInjectConflict,
  onClearAnomaly,
  busy,
}) => {
  const nodes = trustData?.nodes || [];
  const evaluations = trustData?.evaluations || [];

  const chartData = nodes.map((n) => ({
    name: n.name.replace(' Node', ''),
    trust_score: n.trust_score,
  }));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-[#091426] p-4">
        <div>
          <h2 className="text-base font-semibold text-white">Trust Verification & Anomaly Detection</h2>
          <p className="text-xs text-slate-400">
            Trust Node cross-checks rainfall, river gauge, and soil readings to penalize suspicious reports (0–100)
            and explain accept/reject decisions.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            disabled={busy}
            onClick={() => onInjectConflict('rainfall_node')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-red-500/40 bg-red-600/20 px-3 py-1.5 text-xs font-semibold text-red-200 hover:bg-red-600/30 disabled:opacity-50"
          >
            <ShieldAlert className="h-3.5 w-3.5" /> Inject Faulty Rainfall Spike
          </button>
          <button
            disabled={busy}
            onClick={() => onInjectConflict('water_node')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-orange-500/40 bg-orange-600/20 px-3 py-1.5 text-xs font-semibold text-orange-200 hover:bg-orange-600/30 disabled:opacity-50"
          >
            <ShieldAlert className="h-3.5 w-3.5" /> Inject Faulty River Spike
          </button>
          {trustData?.anomaly_active && (
            <button
              disabled={busy}
              onClick={onClearAnomaly}
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-600/20 px-3 py-1.5 text-xs font-semibold text-emerald-200 hover:bg-emerald-600/30 disabled:opacity-50"
            >
              <ShieldCheck className="h-3.5 w-3.5" /> Restore Clean Telemetry
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-800 bg-[#091426] p-4">
          <h3 className="mb-3 text-sm font-semibold text-white">Node Trust Scores (0 – 100)</h3>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="name" stroke="#94a3b8" fontSize={11} />
                <YAxis domain={[0, 100]} stroke="#94a3b8" fontSize={11} />
                <Tooltip contentStyle={{ backgroundColor: '#0f203c', borderColor: '#1e3a5f', color: '#fff' }} />
                <Bar dataKey="trust_score" name="Trust Score" fill="#10b981" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-[#091426] p-4 space-y-3">
          <h3 className="text-sm font-semibold text-white">Report Verification Audit</h3>
          {evaluations.map((ev, idx) => (
            <div
              key={idx}
              className={`rounded-lg border p-3 text-xs ${
                ev.accepted
                  ? 'border-emerald-500/30 bg-emerald-950/15'
                  : 'border-red-500/40 bg-red-950/20'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 font-semibold text-white">
                  {ev.accepted ? (
                    <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                  ) : (
                    <XCircle className="h-4 w-4 text-red-400" />
                  )}
                  {ev.accepted ? 'REPORT ACCEPTED' : 'REPORT REJECTED'} ({ev.village_id.toUpperCase()})
                </span>
                <span className="text-[11px] font-semibold text-cyan-300">
                  Trust Score: {ev.trust_score.toFixed(1)}
                </span>
              </div>
              <p className="mt-1.5 text-slate-300 leading-relaxed">{ev.reason}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
