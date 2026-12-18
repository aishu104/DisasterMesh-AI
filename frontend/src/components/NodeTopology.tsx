import React from 'react';
import type { VirtualNode } from '../types';

interface NodeTopologyProps {
  nodes: VirtualNode[];
  selectedNodeId: string;
  onSelectNode: (id: string) => void;
}

const POSITIONS: Record<string, { x: number; y: number; short: string }> = {
  rainfall_node: { x: 115, y: 65, short: 'Rainfall Node' },
  water_node: { x: 115, y: 205, short: 'Water-Level Node' },
  flood_node: { x: 320, y: 135, short: 'Flood Prediction Node' },
  rescue_node: { x: 525, y: 65, short: 'Safety & Rescue Node' },
  trust_node: { x: 525, y: 205, short: 'Trust Verification Node' },
};

const EDGES: [string, string][] = [
  ['rainfall_node', 'flood_node'],
  ['water_node', 'flood_node'],
  ['rainfall_node', 'trust_node'],
  ['water_node', 'trust_node'],
  ['flood_node', 'rescue_node'],
  ['rescue_node', 'trust_node'],
  ['flood_node', 'trust_node'],
];

export const NodeTopology: React.FC<NodeTopologyProps> = ({
  nodes,
  selectedNodeId,
  onSelectNode,
}) => {
  const byId = Object.fromEntries(nodes.map((n) => [n.id, n]));

  return (
    <div className="rounded-xl border border-slate-800 bg-[#091426] p-4">
      <div className="mb-2 flex items-center justify-between">
        <h3 className="text-sm font-semibold text-white">Decentralized Virtual Mesh Topology</h3>
        <span className="text-xs text-slate-400">Click any node to inspect input, logic, and history</span>
      </div>
      <svg viewBox="0 0 640 270" className="h-64 w-full rounded-lg border border-slate-800/80 bg-[#060f1e]">
        <defs>
          <marker id="arrowActive" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
            <path d="M0,0 L8,4 L0,8 Z" fill="#38bdf8" />
          </marker>
          <marker id="arrowMuted" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
            <path d="M0,0 L8,4 L0,8 Z" fill="#475569" />
          </marker>
        </defs>

        {EDGES.map(([u, v], idx) => {
          const p1 = POSITIONS[u];
          const p2 = POSITIONS[v];
          const uActive = byId[u]?.status === 'active';
          const vActive = byId[v]?.status === 'active';
          const linkAlive = uActive && vActive;

          // Shorten line slightly so arrowhead stops near node edge
          const dx = p2.x - p1.x;
          const dy = p2.y - p1.y;
          const len = Math.hypot(dx, dy);
          const pad = 42;
          const x1 = p1.x + (dx / len) * pad;
          const y1 = p1.y + (dy / len) * (pad * 0.55);
          const x2 = p2.x - (dx / len) * pad;
          const y2 = p2.y - (dy / len) * (pad * 0.55);

          return (
            <line
              key={idx}
              x1={x1}
              y1={y1}
              x2={x2}
              y2={y2}
              stroke={linkAlive ? '#0ea5e9' : '#334155'}
              strokeWidth={linkAlive ? 2 : 1.5}
              strokeDasharray={linkAlive ? undefined : '5 5'}
              markerEnd={linkAlive ? 'url(#arrowActive)' : 'url(#arrowMuted)'}
              strokeOpacity={linkAlive ? 0.8 : 0.6}
            />
          );
        })}

        {nodes.map((node) => {
          const pos = POSITIONS[node.id];
          if (!pos) return null;
          const isFailed = node.status !== 'active';
          const isSelected = node.id === selectedNodeId;

          return (
            <g
              key={node.id}
              onClick={() => onSelectNode(node.id)}
              className="cursor-pointer"
            >
              <rect
                x={pos.x - 78}
                y={pos.y - 28}
                width="156"
                height="56"
                rx="10"
                fill={isFailed ? '#2a0f18' : isSelected ? '#122b4d' : '#0f203c'}
                stroke={isFailed ? '#ef4444' : isSelected ? '#38bdf8' : '#1e3a5f'}
                strokeWidth={isSelected ? 2.5 : 1.5}
              />
              <circle
                cx={pos.x - 60}
                cy={pos.y - 8}
                r="5"
                fill={isFailed ? '#ef4444' : '#10b981'}
              />
              <text x={pos.x - 49} y={pos.y - 4} fill="#f8fafc" fontSize="11" fontWeight="600">
                {pos.short}
              </text>
              <text x={pos.x - 60} y={pos.y + 15} fill={isFailed ? '#fca5a5' : '#94a3b8'} fontSize="10">
                {isFailed ? 'FAILED (Failover Active)' : `Trust: ${node.trust_score.toFixed(1)}/100`}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
};
