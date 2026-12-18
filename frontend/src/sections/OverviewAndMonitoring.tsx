import React, { useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Building2,
  CheckCircle2,
  CloudRain,
  Cpu,
  MapPin,
  RefreshCw,
  ServerCrash,
  Users,
  Waves,
  Wifi,
  WifiOff,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { RiskBadge } from '../components/RiskBadge';
import type { DashboardData, SectionId, Village } from '../types';

interface OverviewProps {
  data: DashboardData;
  onNavigate: (sec: SectionId) => void;
  onApplyPreset: (preset: 'andhra_default' | 'extreme_cyclone' | 'normal_monsoon') => Promise<void>;
  busy: boolean;
}

export const OverviewSection: React.FC<OverviewProps> = ({
  data,
  onNavigate,
  onApplyPreset,
  busy,
}) => {
  const { kpis, villages, messages, simulation } = data;

  const chartData = villages.map((v) => ({
    name: v.name.split(' - ')[0],
    Rainfall_mm: Number(v.rainfall_mm.toFixed(1)),
    WaterLevel_x10: Number((v.water_level_m * 10).toFixed(1)),
    RiskScore: Number(v.risk_score.toFixed(1)),
  }));

  const kpiCards = [
    {
      label: 'Villages Monitored',
      value: kpis.total_villages_monitored,
      sub: `${kpis.total_affected_locations} mapped impact zone(s)`,
      icon: MapPin,
      accent: 'text-cyan-400',
    },
    {
      label: 'Current Disaster Risk',
      value: kpis.current_disaster_risk,
      sub: simulation.scenario_name,
      icon: AlertTriangle,
      accent:
        kpis.current_disaster_risk === 'Critical'
          ? 'text-red-400'
          : kpis.current_disaster_risk === 'High'
          ? 'text-orange-400'
          : kpis.current_disaster_risk === 'Moderate'
          ? 'text-yellow-400'
          : 'text-emerald-400',
    },
    {
      label: 'Active Virtual Nodes',
      value: `${kpis.active_virtual_nodes} / 5`,
      sub: `Network Health ${kpis.network_health_pct}%`,
      icon: Cpu,
      accent: 'text-emerald-400',
    },
    {
      label: 'Failed Nodes',
      value: kpis.failed_nodes,
      sub: kpis.failed_nodes > 0 ? 'Self-healing failover active' : 'All nodes operational',
      icon: ServerCrash,
      accent: kpis.failed_nodes > 0 ? 'text-red-400' : 'text-slate-400',
    },
    {
      label: 'People Affected',
      value: kpis.people_affected.toLocaleString(),
      sub: 'Estimated evacuation scope',
      icon: Users,
      accent: 'text-orange-400',
    },
    {
      label: 'Available Shelters',
      value: kpis.available_shelters,
      sub: `${kpis.total_shelter_capacity.toLocaleString()} total capacity`,
      icon: Building2,
      accent: 'text-blue-400',
    },
    {
      label: 'Active Rescue Alerts',
      value: kpis.active_rescue_alerts,
      sub: 'Trust-verified warnings',
      icon: Activity,
      accent: 'text-amber-400',
    },
    {
      label: 'Connectivity Mode',
      value: kpis.internet_connected ? 'Internet Online' : 'Offline Mesh',
      sub:
        kpis.pending_sync_count > 0
          ? `${kpis.pending_sync_count} local record(s) queued`
          : 'SQLite local store synced',
      icon: kpis.internet_connected ? Wifi : WifiOff,
      accent: kpis.internet_connected ? 'text-emerald-400' : 'text-amber-400',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Quick scenario bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-[#091426] p-4">
        <div>
          <h2 className="text-base font-semibold text-white">
            Collaborative Offline-First Disaster Command Center
          </h2>
          <p className="text-xs text-slate-400">
            Active Scenario: <span className="text-cyan-300 font-medium">{simulation.scenario_name}</span> · All 5
            virtual AI nodes collaborate locally even when external internet is disconnected.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            disabled={busy}
            onClick={() => onApplyPreset('andhra_default')}
            className="rounded-lg border border-blue-500/40 bg-blue-600/20 px-3 py-1.5 text-xs font-medium text-blue-200 hover:bg-blue-600/30 disabled:opacity-50"
          >
            AP Flood Example
          </button>
          <button
            disabled={busy}
            onClick={() => onApplyPreset('extreme_cyclone')}
            className="rounded-lg border border-red-500/40 bg-red-600/20 px-3 py-1.5 text-xs font-medium text-red-200 hover:bg-red-600/30 disabled:opacity-50"
          >
            Severe Cyclone Surge
          </button>
          <button
            disabled={busy}
            onClick={() => onApplyPreset('normal_monsoon')}
            className="rounded-lg border border-emerald-500/40 bg-emerald-600/20 px-3 py-1.5 text-xs font-medium text-emerald-200 hover:bg-emerald-600/30 disabled:opacity-50"
          >
            Normal Monsoon
          </button>
        </div>
      </div>

      {/* 8 KPI Cards */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="rounded-xl border border-slate-800 bg-[#091426] p-4 transition hover:border-slate-700"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-400">{card.label}</span>
                <Icon className={`h-4 w-4 ${card.accent}`} />
              </div>
              <div className={`mt-2 text-2xl font-bold ${card.accent}`}>{card.value}</div>
              <div className="mt-1 text-[11px] text-slate-400">{card.sub}</div>
            </div>
          );
        })}
      </div>

      {/* Chart + 6-step Collaborative Pipeline Trace */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <div className="rounded-xl border border-slate-800 bg-[#091426] p-4 lg:col-span-2">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-white">Village Telemetry & ML Flood Risk Comparison</h3>
            <button
              onClick={() => onNavigate('monitoring')}
              className="text-xs font-medium text-cyan-400 hover:text-cyan-300"
            >
              Adjust Simulation Values →
            </button>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="name" stroke="#94a3b8" fontSize={12} />
                <YAxis stroke="#94a3b8" fontSize={12} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0f203c',
                    borderColor: '#1e3a5f',
                    borderRadius: '8px',
                    color: '#f8fafc',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="Rainfall_mm" name="Rainfall (mm)" fill="#38bdf8" radius={[4, 4, 0, 0]} />
                <Bar dataKey="WaterLevel_x10" name="Water Level (m ×10)" fill="#3b82f6" radius={[4, 4, 0, 0]} />
                <Bar dataKey="RiskScore" name="ML Risk Score (0-100)" fill="#f97316" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-[#091426] p-4">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-white">Live Node Collaboration Feed</h3>
            <button
              onClick={() => onNavigate('network')}
              className="text-xs font-medium text-cyan-400 hover:text-cyan-300"
            >
              Inspect Mesh →
            </button>
          </div>
          <div className="max-h-60 space-y-2.5 overflow-y-auto pr-1">
            {messages.slice(0, 7).map((msg) => (
              <div
                key={msg.id}
                className={`rounded-lg border p-2.5 text-xs ${
                  msg.accepted
                    ? 'border-slate-800 bg-[#060f1e]'
                    : 'border-red-500/40 bg-red-950/20'
                }`}
              >
                <div className="flex items-center justify-between font-semibold text-cyan-300">
                  <span>
                    {msg.from_node.replace('_node', '')} → {msg.to_node.replace('_node', '')}
                  </span>
                  <span
                    className={`rounded px-1.5 py-0.5 text-[10px] ${
                      msg.accepted ? 'bg-emerald-500/15 text-emerald-300' : 'bg-red-500/20 text-red-300'
                    }`}
                  >
                    {msg.message_type}
                  </span>
                </div>
                <p className="mt-1 text-slate-300 leading-relaxed">{msg.summary}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* 3 Villages Summary Cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {villages.map((v) => (
          <div key={v.id} className="rounded-xl border border-slate-800 bg-[#091426] p-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h4 className="text-sm font-semibold text-white">{v.name}</h4>
                <p className="text-xs text-slate-400">{v.district}, {v.state}</p>
              </div>
              <RiskBadge level={v.risk_level} />
            </div>
            <div className="mt-4 grid grid-cols-2 gap-2 text-xs">
              <div className="rounded-lg bg-[#060f1e] p-2">
                <span className="text-slate-400">Rainfall (24h)</span>
                <div className="mt-0.5 font-semibold text-cyan-300">{v.rainfall_mm.toFixed(1)} mm</div>
              </div>
              <div className="rounded-lg bg-[#060f1e] p-2">
                <span className="text-slate-400">River Level</span>
                <div className="mt-0.5 font-semibold text-blue-300">{v.water_level_m.toFixed(2)} m</div>
              </div>
              <div className="rounded-lg bg-[#060f1e] p-2">
                <span className="text-slate-400">ML Confidence</span>
                <div className="mt-0.5 font-semibold text-slate-100">{v.confidence.toFixed(1)}%</div>
              </div>
              <div className="rounded-lg bg-[#060f1e] p-2">
                <span className="text-slate-400">Affected Est.</span>
                <div className="mt-0.5 font-semibold text-orange-300">{v.affected_people.toLocaleString()}</div>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

interface MonitoringProps {
  villages: Village[];
  onUpdateVillages: (
    updates: { village_id: string; rainfall_mm: number; water_level_m: number; soil_moisture_pct: number }[]
  ) => Promise<void>;
  busy: boolean;
}

export const MonitoringSection: React.FC<MonitoringProps> = ({
  villages,
  onUpdateVillages,
  busy,
}) => {
  const [drafts, setDrafts] = useState<
    Record<string, { rainfall_mm: number; water_level_m: number; soil_moisture_pct: number }>
  >({});

  useEffect(() => {
    const next: Record<string, { rainfall_mm: number; water_level_m: number; soil_moisture_pct: number }> = {};
    villages.forEach((v) => {
      next[v.id] = {
        rainfall_mm: v.rainfall_mm,
        water_level_m: v.water_level_m,
        soil_moisture_pct: v.soil_moisture_pct,
      };
    });
    setDrafts(next);
  }, [villages]);

  const handleApplyAll = async () => {
    const payload = villages.map((v) => ({
      village_id: v.id,
      ...(drafts[v.id] || {
        rainfall_mm: v.rainfall_mm,
        water_level_m: v.water_level_m,
        soil_moisture_pct: v.soil_moisture_pct,
      }),
    }));
    await onUpdateVillages(payload);
  };

  const chartData = villages.map((v) => ({
    name: v.name.split(' - ')[0],
    Rainfall: drafts[v.id]?.rainfall_mm ?? v.rainfall_mm,
    SoilMoisture: drafts[v.id]?.soil_moisture_pct ?? v.soil_moisture_pct,
    WaterLevel_x10: Number(((drafts[v.id]?.water_level_m ?? v.water_level_m) * 10).toFixed(1)),
  }));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-[#091426] p-4">
        <div>
          <h2 className="text-base font-semibold text-white">Live Disaster Monitoring & Sensor Simulation</h2>
          <p className="text-xs text-slate-400">
            Adjust simulated rainfall, river levels, and soil saturation for the three Andhra Pradesh villages, then
            re-run the 5-node AI mesh.
          </p>
        </div>
        <button
          disabled={busy}
          onClick={handleApplyAll}
          className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-500 disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${busy ? 'animate-spin' : ''}`} />
          Run Collaborative Simulation
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {villages.map((v) => {
          const d = drafts[v.id] || {
            rainfall_mm: v.rainfall_mm,
            water_level_m: v.water_level_m,
            soil_moisture_pct: v.soil_moisture_pct,
          };
          return (
            <div key={v.id} className="rounded-xl border border-slate-800 bg-[#091426] p-4 space-y-4">
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="text-sm font-semibold text-white">{v.name}</h3>
                  <p className="text-xs text-slate-400">
                    Pop: {v.population.toLocaleString()} · Vulnerable: {v.vulnerable_population.toLocaleString()}
                  </p>
                </div>
                <RiskBadge level={v.risk_level} />
              </div>

              <div className="space-y-3 text-xs">
                <div>
                  <div className="flex justify-between text-slate-300">
                    <span className="flex items-center gap-1.5">
                      <CloudRain className="h-3.5 w-3.5 text-cyan-400" /> Rainfall (24h)
                    </span>
                    <span className="font-semibold text-cyan-300">{d.rainfall_mm.toFixed(0)} mm</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={320}
                    step={2}
                    value={d.rainfall_mm}
                    onChange={(e) =>
                      setDrafts((prev) => ({
                        ...prev,
                        [v.id]: { ...d, rainfall_mm: Number(e.target.value) },
                      }))
                    }
                    className="mt-1.5 w-full accent-cyan-400"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-slate-300">
                    <span className="flex items-center gap-1.5">
                      <Waves className="h-3.5 w-3.5 text-blue-400" /> River Water Level
                    </span>
                    <span className="font-semibold text-blue-300">{d.water_level_m.toFixed(1)} m</span>
                  </div>
                  <input
                    type="range"
                    min={1}
                    max={11.5}
                    step={0.1}
                    value={d.water_level_m}
                    onChange={(e) =>
                      setDrafts((prev) => ({
                        ...prev,
                        [v.id]: { ...d, water_level_m: Number(e.target.value) },
                      }))
                    }
                    className="mt-1.5 w-full accent-blue-500"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-slate-300">
                    <span>Soil Saturation</span>
                    <span className="font-semibold text-emerald-300">{d.soil_moisture_pct.toFixed(0)}%</span>
                  </div>
                  <input
                    type="range"
                    min={20}
                    max={100}
                    step={1}
                    value={d.soil_moisture_pct}
                    onChange={(e) =>
                      setDrafts((prev) => ({
                        ...prev,
                        [v.id]: { ...d, soil_moisture_pct: Number(e.target.value) },
                      }))
                    }
                    className="mt-1.5 w-full accent-emerald-400"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between border-t border-slate-800 pt-3 text-[11px] text-slate-400">
                <span>Affected: {v.affected_people.toLocaleString()}</span>
                <span className="flex items-center gap-1 text-emerald-400">
                  <CheckCircle2 className="h-3 w-3" /> Confidence {v.confidence.toFixed(1)}%
                </span>
              </div>
            </div>
          );
        })}
      </div>

      <div className="rounded-xl border border-slate-800 bg-[#091426] p-4">
        <h3 className="mb-3 text-sm font-semibold text-white">Live Hydrological Comparison Chart</h3>
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
              <XAxis dataKey="name" stroke="#94a3b8" fontSize={12} />
              <YAxis stroke="#94a3b8" fontSize={12} />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#0f203c',
                  borderColor: '#1e3a5f',
                  borderRadius: '8px',
                  color: '#f8fafc',
                }}
              />
              <Legend wrapperStyle={{ fontSize: '12px' }} />
              <Bar dataKey="Rainfall" name="Rainfall (mm)" fill="#38bdf8" radius={[4, 4, 0, 0]} />
              <Bar dataKey="WaterLevel_x10" name="Water Level (m ×10)" fill="#3b82f6" radius={[4, 4, 0, 0]} />
              <Bar dataKey="SoilMoisture" name="Soil Saturation (%)" fill="#10b981" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
};
