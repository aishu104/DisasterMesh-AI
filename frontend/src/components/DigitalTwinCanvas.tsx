import React from 'react';
import type { Village } from '../types';
import { RiskBadge } from './RiskBadge';

interface DigitalTwinCanvasProps {
  village: Village;
}

export const DigitalTwinCanvas: React.FC<DigitalTwinCanvasProps> = ({ village }) => {
  const waterPct = Math.min(100, Math.max(8, (village.water_level_m / 11.5) * 100));
  const rainDropsCount = Math.min(42, Math.max(4, Math.round(village.rainfall_mm / 7)));
  const lowlandSubmerged = village.water_level_m >= 6.4;
  const criticalSubmerged = village.water_level_m >= 8.0;

  return (
    <div className="rounded-xl border border-slate-800 bg-[#091426] p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h4 className="text-sm font-semibold text-white">{village.name} — Live Digital Twin</h4>
          <p className="text-xs text-slate-400">
            Rain: <span className="text-cyan-300 font-medium">{village.rainfall_mm.toFixed(0)} mm</span> · River:{' '}
            <span className="text-blue-300 font-medium">{village.water_level_m.toFixed(1)} m</span> · Vulnerable:{' '}
            <span className="text-amber-300 font-medium">{village.vulnerable_population}</span>
          </p>
        </div>
        <RiskBadge level={village.risk_level} size="md" />
      </div>

      {/* Interactive SVG Terrain Cross-Section + Topographic Twin */}
      <div className="relative overflow-hidden rounded-lg border border-slate-800/90 bg-gradient-to-b from-[#071122] via-[#0a1930] to-[#0d223f]">
        <svg viewBox="0 0 640 250" className="h-56 w-full">
          {/* Rain animation lines */}
          {Array.from({ length: rainDropsCount }).map((_, idx) => {
            const x = ((idx * 37) % 620) + 10;
            const y = ((idx * 53) % 120) + 5;
            return (
              <line
                key={idx}
                x1={x}
                y1={y}
                x2={x - 6}
                y2={y + 14}
                stroke="#38bdf8"
                strokeOpacity={village.rainfall_mm > 120 ? 0.55 : 0.3}
                strokeWidth="1.5"
              />
            );
          })}

          {/* High ground / Hilltop shelter zone (right) */}
          <path d="M 420 250 L 420 120 L 485 95 L 640 95 L 640 250 Z" fill="#132945" stroke="#23456e" />
          {/* Mid-elevation village residential zone (center) */}
          <path d="M 210 250 L 210 155 L 420 155 L 420 250 Z" fill="#10233b" stroke="#1e3a5f" />
          {/* Lowland vulnerable riverbank zone (left-center) */}
          <path d="M 110 250 L 110 185 L 210 185 L 210 250 Z" fill="#0d1e33" stroke="#1e3a5f" />
          {/* Riverbed channel (far left) */}
          <path d="M 0 250 L 0 212 L 110 212 L 110 250 Z" fill="#081526" />

          {/* Road network line */}
          <line
            x1="125"
            y1="184"
            x2="210"
            y2="154"
            stroke={lowlandSubmerged ? '#ef4444' : '#64748b'}
            strokeWidth="4"
            strokeDasharray={lowlandSubmerged ? '5 4' : undefined}
          />
          <line x1="210" y1="154" x2="420" y2="154" stroke={criticalSubmerged ? '#f59e0b' : '#475569'} strokeWidth="4" />
          <line x1="420" y1="154" x2="485" y2="95" stroke="#10b981" strokeWidth="4" />

          {/* Vulnerable Lowland Houses */}
          {[130, 168].map((hx, i) => (
            <g key={i}>
              <rect
                x={hx}
                y={162}
                width="22"
                height="22"
                rx="2"
                fill={lowlandSubmerged ? '#7f1d1d' : '#1e3a5f'}
                stroke={lowlandSubmerged ? '#f87171' : '#60a5fa'}
              />
              <polygon points={`${hx - 3},162 ${hx + 11},150 ${hx + 25},162`} fill={lowlandSubmerged ? '#dc2626' : '#3b82f6'} />
            </g>
          ))}

          {/* Main Village Houses */}
          {[245, 295, 345].map((hx, i) => (
            <g key={i}>
              <rect
                x={hx}
                y={131}
                width="24"
                height="23"
                rx="2"
                fill={criticalSubmerged ? '#78350f' : '#1e3a5f'}
                stroke={criticalSubmerged ? '#fbbf24' : '#60a5fa'}
              />
              <polygon points={`${hx - 3},131 ${hx + 12},118 ${hx + 27},131`} fill={criticalSubmerged ? '#d97706' : '#2563eb'} />
            </g>
          ))}

          {/* High-ground Emergency Shelter */}
          <g>
            <rect x="505" y="62" width="58" height="33" rx="3" fill="#065f46" stroke="#34d399" strokeWidth="1.5" />
            <polygon points="500,62 534,42 568,62" fill="#10b981" />
            <text x="534" y="83" textAnchor="middle" fill="#ecfdf5" fontSize="10" fontWeight="bold">
              SHELTER
            </text>
          </g>

          {/* Dynamic Rising River / Floodwater Overlay */}
          {(() => {
            // Maps water_level_m (1m..11m) to y-coordinate (212 down to 132)
            const waterTopY = Math.max(128, 224 - waterPct * 0.95);
            const floodWidth = village.water_level_m >= 6.4 ? 420 : village.water_level_m >= 5.0 ? 215 : 112;
            return (
              <g>
                <rect
                  x="0"
                  y={waterTopY}
                  width={floodWidth}
                  height={250 - waterTopY}
                  fill={criticalSubmerged ? '#dc2626' : lowlandSubmerged ? '#0284c7' : '#0369a1'}
                  fillOpacity="0.48"
                />
                <line
                  x1="0"
                  y1={waterTopY}
                  x2={floodWidth}
                  y2={waterTopY}
                  stroke={criticalSubmerged ? '#fca5a5' : '#38bdf8'}
                  strokeWidth="2"
                />
              </g>
            );
          })()}

          {/* Labels */}
          <text x="16" y="240" fill="#7dd3fc" fontSize="10" fontWeight="600">
            RIVER CHANNEL
          </text>
          <text x="120" y="240" fill={lowlandSubmerged ? '#fca5a5' : '#94a3b8'} fontSize="10" fontWeight="600">
            VULNERABLE ZONE {lowlandSubmerged ? '(FLOODED)' : ''}
          </text>
          <text x="265" y="240" fill="#94a3b8" fontSize="10" fontWeight="600">
            VILLAGE CORE
          </text>
          <text x="490" y="240" fill="#6ee7b7" fontSize="10" fontWeight="600">
            UPLAND SHELTERS ({village.shelters_available})
          </text>
        </svg>
      </div>
    </div>
  );
};
