import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  Check,
  Navigation,
  RefreshCw,
  Route,
  Shield,
  Siren,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { api } from '../api';
import { LeafletMap } from '../components/LeafletMap';
import { RiskBadge } from '../components/RiskBadge';
import type {
  AffectedLocation,
  DisasterAlert,
  RescuePriority,
  SafeRouteResponse,
  Shelter,
  SimulationState,
  SyncResponse,
  Village,
} from '../types';

interface RoutesProps {
  internetConnected: boolean;
  refreshTick: number;
  villages: Village[];
  affectedLocations: AffectedLocation[];
  shelters: Shelter[];
  initialOriginId?: string;
  initialDestId?: string;
}

export const SafeRouteSection: React.FC<RoutesProps> = ({
  internetConnected,
  refreshTick,
  villages,
  affectedLocations,
  shelters,
  initialOriginId,
  initialDestId,
}) => {
  const [originId, setOriginId] = useState(initialOriginId || villages[0]?.id || 'village_a');
  const [destId, setDestId] = useState(initialDestId || shelters[0]?.id || 'shelter_hub_1');
  const [algorithm, setAlgorithm] = useState<'astar' | 'dijkstra'>('astar');
  const [routeData, setRouteData] = useState<SafeRouteResponse | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (initialOriginId) setOriginId(initialOriginId);
  }, [initialOriginId]);

  useEffect(() => {
    if (initialDestId) setDestId(initialDestId);
  }, [initialDestId]);

  const loadRoute = async (orig = originId, dest = destId, algo = algorithm) => {
    setLoading(true);
    try {
      const res = await api.getRoutes(orig, dest, algo);
      setRouteData(res);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRoute();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [originId, destId, algorithm, refreshTick]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 rounded-xl border border-slate-800 bg-[#091426] p-4">
        <div className="flex flex-wrap gap-3 text-xs">
          <label className="space-y-1">
            <span className="text-slate-400">Origin (Village or Affected Location)</span>
            <select
              value={originId}
              onChange={(e) => setOriginId(e.target.value)}
              className="block rounded-lg border border-slate-700 bg-[#060f1e] px-3 py-2 text-white"
            >
              <optgroup label="Registered Villages">
                {villages.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.name} ({v.risk_level})
                  </option>
                ))}
              </optgroup>
              {affectedLocations.length > 0 && (
                <optgroup label="Affected Locations">
                  {affectedLocations.map((loc) => (
                    <option key={loc.id} value={loc.id}>
                      {loc.name} — {loc.location_type} ({loc.risk_level})
                    </option>
                  ))}
                </optgroup>
              )}
            </select>
          </label>

          <label className="space-y-1">
            <span className="text-slate-400">Target Relief Shelter</span>
            <select
              value={destId}
              onChange={(e) => setDestId(e.target.value)}
              className="block rounded-lg border border-slate-700 bg-[#060f1e] px-3 py-2 text-white"
            >
              {shelters.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} (Cap: {s.capacity.toLocaleString()})
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1">
            <span className="text-slate-400">Graph Algorithm</span>
            <select
              value={algorithm}
              onChange={(e) => setAlgorithm(e.target.value as 'astar' | 'dijkstra')}
              className="block rounded-lg border border-slate-700 bg-[#060f1e] px-3 py-2 text-white"
            >
              <option value="astar">A* (A-Star Heuristic)</option>
              <option value="dijkstra">Dijkstra Shortest Safe Path</option>
            </select>
          </label>
        </div>

        <button
          disabled={loading}
          onClick={() => loadRoute()}
          className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-500 disabled:opacity-50"
        >
          <Navigation className="h-3.5 w-3.5" /> Recalculate Safe Route
        </button>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <LeafletMap routeData={routeData} internetConnected={internetConnected} />
        </div>

        {routeData && (
          <div className="rounded-xl border border-slate-800 bg-[#091426] p-4 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="flex items-center gap-2 text-sm font-semibold text-white">
                <Route className="h-4 w-4 text-cyan-400" /> Route Telemetry
              </h3>
              <RiskBadge level={routeData.route_risk_level} />
            </div>

            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <div className="rounded-lg bg-[#060f1e] p-2.5">
                <span className="text-slate-400">Safe Distance</span>
                <div className="mt-0.5 text-base font-bold text-cyan-300">
                  {routeData.total_distance_km} km
                </div>
              </div>
              <div className="rounded-lg bg-[#060f1e] p-2.5">
                <span className="text-slate-400">Convoy ETA</span>
                <div className="mt-0.5 text-base font-bold text-white">
                  {routeData.estimated_time_min} min
                </div>
              </div>
            </div>

            {routeData.detour_active && (
              <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-2.5 text-xs text-amber-200">
                Direct lowland road submerged — automatically rerouted around{' '}
                <strong>{routeData.flooded_count} flooded road(s)</strong>.
              </div>
            )}

            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Turn-by-Turn Safe Segments
              </div>
              <div className="mt-2 space-y-2">
                {routeData.path_segments.map((seg, i) => (
                  <div
                    key={i}
                    className="rounded-lg border border-slate-800 bg-[#060f1e] p-2.5 text-xs"
                  >
                    <div className="flex items-center justify-between font-semibold text-white">
                      <span>{seg.road_name}</span>
                      <span className="text-cyan-300">{seg.distance_km} km</span>
                    </div>
                    <div className="mt-0.5 text-[11px] text-slate-400">
                      {seg.from} → {seg.to} ·{' '}
                      <span
                        className={
                          seg.status === 'safe'
                            ? 'text-emerald-400'
                            : seg.status === 'caution'
                            ? 'text-amber-400'
                            : 'text-red-400'
                        }
                      >
                        {seg.status.toUpperCase()}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {routeData.flooded_roads_avoided.length > 0 && (
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wider text-red-400">
                  Blocked / Flooded Roads Avoided
                </div>
                <ul className="mt-1 list-disc pl-4 text-xs text-slate-300">
                  {routeData.flooded_roads_avoided.map((r) => (
                    <li key={r}>{r}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

interface RescueProps {
  priorities: RescuePriority[];
  onOpenRoute: (originId: string, shelterId: string) => void;
}

export const RescueSection: React.FC<RescueProps> = ({ priorities, onOpenRoute }) => {
  const [dispatched, setDispatched] = useState<Record<string, boolean>>({});

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-slate-800 bg-[#091426] p-4">
        <h2 className="text-base font-semibold text-white">Intelligent Rescue Prioritization Queue</h2>
        <p className="text-xs text-slate-400">
          Ranked dynamically by affected population, ML flood risk, vulnerable citizens, and shelter availability.
        </p>
      </div>

      <div className="space-y-3">
        {priorities.map((p, index) => (
          <div
            key={p.village_id}
            className="rounded-xl border border-slate-800 bg-[#091426] p-4 transition hover:border-slate-700"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600/20 text-sm font-bold text-cyan-300">
                  #{index + 1}
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-white">{p.village_name}</h3>
                  <p className="text-xs text-slate-400">{p.district}</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-400">Priority Score:</span>
                <span className="text-sm font-bold text-white">{p.priority_score}</span>
                <RiskBadge level={p.priority_level} size="md" />
              </div>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4 text-xs">
              <div className="rounded-lg bg-[#060f1e] p-2.5">
                <span className="text-slate-400">Affected People</span>
                <div className="mt-0.5 font-semibold text-orange-300">
                  {p.affected_people.toLocaleString()}
                </div>
              </div>
              <div className="rounded-lg bg-[#060f1e] p-2.5">
                <span className="text-slate-400">Vulnerable Pop.</span>
                <div className="mt-0.5 font-semibold text-amber-300">
                  {p.vulnerable_population.toLocaleString()}
                </div>
              </div>
              <div className="rounded-lg bg-[#060f1e] p-2.5">
                <span className="text-slate-400">Flood Risk</span>
                <div className="mt-0.5 font-semibold text-white">{p.risk_level}</div>
              </div>
              <div className="rounded-lg bg-[#060f1e] p-2.5">
                <span className="text-slate-400">Shelters Available</span>
                <div className="mt-0.5 font-semibold text-emerald-300">
                  {p.shelters_available} ({p.shelter_capacity.toLocaleString()} cap)
                </div>
              </div>
            </div>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 pt-3">
              <p className="text-xs text-slate-300">{p.rationale}</p>
              <div className="flex gap-2">
                <button
                  onClick={() => onOpenRoute(p.village_id, p.recommended_shelter_id)}
                  className="rounded-lg border border-slate-700 bg-[#060f1e] px-3 py-1.5 text-xs font-medium text-cyan-300 hover:border-cyan-500"
                >
                  View Safe Route
                </button>
                <button
                  onClick={() => setDispatched((prev) => ({ ...prev, [p.village_id]: true }))}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold ${
                    dispatched[p.village_id]
                      ? 'bg-emerald-600/25 text-emerald-300 border border-emerald-500/40'
                      : 'bg-blue-600 text-white hover:bg-blue-500'
                  }`}
                >
                  <Siren className="h-3.5 w-3.5" />
                  {dispatched[p.village_id] ? 'Rescue Unit Dispatched' : 'Dispatch Rescue Team'}
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

interface AlertsProps {
  alerts: DisasterAlert[];
  simulation: SimulationState;
  onAcknowledge: (id: number) => Promise<void>;
  onSync: () => Promise<void>;
  busy: boolean;
}

export const AlertsSection: React.FC<AlertsProps> = ({
  alerts,
  simulation,
  onAcknowledge,
  onSync,
  busy,
}) => {
  const [filter, setFilter] = useState<'all' | 'active' | 'pending_sync'>('all');

  const visible = alerts.filter((a) => {
    if (filter === 'active') return !a.acknowledged;
    if (filter === 'pending_sync') return a.sync_status === 'pending_sync';
    return true;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-[#091426] p-4">
        <div>
          <h2 className="flex items-center gap-2 text-base font-semibold text-white">
            <Bell className="h-4 w-4 text-amber-400" /> Combined Disaster Alert Center
          </h2>
          <p className="text-xs text-slate-400">
            Alerts are generated by Trust Verification consensus and queued locally in SQLite when offline.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {(['all', 'active', 'pending_sync'] as const).map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`rounded-lg border px-3 py-1.5 text-xs font-medium capitalize ${
                filter === f
                  ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200'
                  : 'border-slate-700 bg-[#060f1e] text-slate-300'
              }`}
            >
              {f.replace('_', ' ')}
            </button>
          ))}
          {simulation.pending_sync_count > 0 && (
            <button
              disabled={busy || !simulation.internet_connected}
              onClick={onSync}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
            >
              <RefreshCw className="h-3.5 w-3.5" /> Sync ({simulation.pending_sync_count})
            </button>
          )}
        </div>
      </div>

      <div className="space-y-3">
        {visible.length === 0 ? (
          <div className="rounded-xl border border-slate-800 bg-[#091426] p-8 text-center text-xs text-slate-400">
            No alerts matching the selected filter.
          </div>
        ) : (
          visible.map((alert) => (
            <div
              key={alert.id}
              className={`rounded-xl border p-4 ${
                alert.acknowledged
                  ? 'border-slate-800 bg-[#071020] opacity-70'
                  : 'border-slate-700 bg-[#091426]'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <AlertTriangle
                    className={`h-4 w-4 ${
                      alert.severity === 'Critical'
                        ? 'text-red-400'
                        : alert.severity === 'High'
                        ? 'text-orange-400'
                        : 'text-yellow-400'
                    }`}
                  />
                  <h3 className="text-sm font-semibold text-white">{alert.title}</h3>
                  <RiskBadge level={alert.severity} />
                </div>

                <div className="flex items-center gap-2 text-[11px]">
                  <span
                    className={`rounded-full px-2.5 py-0.5 font-medium ${
                      alert.sync_status === 'synced'
                        ? 'bg-emerald-500/15 text-emerald-300'
                        : 'bg-amber-500/20 text-amber-300'
                    }`}
                  >
                    {alert.sync_status === 'synced' ? 'Synced' : 'Stored Locally (Offline)'}
                  </span>
                  {alert.trust_verified && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-cyan-500/15 px-2.5 py-0.5 text-cyan-300">
                      <Shield className="h-3 w-3" /> Trust {alert.trust_score}
                    </span>
                  )}
                  {!alert.acknowledged && (
                    <button
                      disabled={busy}
                      onClick={() => onAcknowledge(alert.id)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-[#060f1e] px-2.5 py-1 text-xs text-slate-200 hover:border-emerald-500"
                    >
                      <Check className="h-3 w-3" /> Acknowledge
                    </button>
                  )}
                </div>
              </div>
              <p className="mt-2 text-xs text-slate-300">{alert.message}</p>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

interface SettingsProps {
  simulation: SimulationState;
  onToggleInternet: (connected: boolean) => Promise<void>;
  onSync: () => Promise<SyncResponse | void>;
  onApplyPreset: (preset: 'andhra_default' | 'extreme_cyclone' | 'normal_monsoon') => Promise<void>;
  lastSyncResult: SyncResponse | null;
  busy: boolean;
}

export const SettingsSection: React.FC<SettingsProps> = ({
  simulation,
  onToggleInternet,
  onSync,
  onApplyPreset,
  lastSyncResult,
  busy,
}) => {
  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-slate-800 bg-[#091426] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-white">
              Offline Simulation Mode & Synchronization Control
            </h2>
            <p className="text-xs text-slate-400">
              Simulates external internet outage. Virtual nodes continue processing locally using SQLite storage,
              and queued events synchronize once connectivity returns.
            </p>
          </div>
          <button
            disabled={busy}
            onClick={() => onToggleInternet(!simulation.internet_connected)}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition ${
              simulation.internet_connected
                ? 'bg-emerald-600/20 text-emerald-300 border border-emerald-500/40 hover:bg-emerald-600/30'
                : 'bg-amber-600/20 text-amber-300 border border-amber-500/40 hover:bg-amber-600/30'
            }`}
          >
            {simulation.internet_connected ? (
              <>
                <Wifi className="h-4 w-4" /> Internet Connected (Click to Disconnect)
              </>
            ) : (
              <>
                <WifiOff className="h-4 w-4" /> Internet Disconnected (Click to Reconnect)
              </>
            )}
          </button>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-3 text-xs">
          <div className="rounded-lg border border-slate-800 bg-[#060f1e] p-3">
            <span className="text-slate-400">Simulation Link State</span>
            <div className="mt-1 font-semibold text-white">
              {simulation.internet_connected ? 'Online — Live Cloud Sync' : 'Offline — Local Mesh Only'}
            </div>
          </div>
          <div className="rounded-lg border border-slate-800 bg-[#060f1e] p-3">
            <span className="text-slate-400">Pending SQLite Sync Queue</span>
            <div className="mt-1 font-semibold text-amber-300">
              {simulation.pending_sync_count} record(s) awaiting sync
            </div>
          </div>
          <div className="rounded-lg border border-slate-800 bg-[#060f1e] p-3">
            <span className="text-slate-400">Last Successful Sync</span>
            <div className="mt-1 font-semibold text-cyan-300">
              {simulation.last_sync_at ? new Date(simulation.last_sync_at).toLocaleTimeString() : 'Never'}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            disabled={busy}
            onClick={() => onSync()}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-500 disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${busy ? 'animate-spin' : ''}`} />
            Synchronize Offline Queue Now
          </button>
          {lastSyncResult && (
            <span
              className={`text-xs ${lastSyncResult.success ? 'text-emerald-300' : 'text-amber-300'}`}
            >
              {lastSyncResult.message}
            </span>
          )}
        </div>
      </div>

      <div className="rounded-xl border border-slate-800 bg-[#091426] p-5 space-y-3">
        <h3 className="text-sm font-semibold text-white">Simulation Presets & Reset</h3>
        <p className="text-xs text-slate-400">
          Note: Offline mode is a local simulation inside this application; a cloud-hosted website requires initial
          loading over the internet before local/offline edge execution.
        </p>
        <div className="flex flex-wrap gap-2">
          <button
            disabled={busy}
            onClick={() => onApplyPreset('andhra_default')}
            className="rounded-lg border border-slate-700 bg-[#060f1e] px-3 py-2 text-xs font-medium text-white hover:border-blue-500"
          >
            Reset to Andhra Pradesh 3-Village Default
          </button>
          <button
            disabled={busy}
            onClick={() => onApplyPreset('extreme_cyclone')}
            className="rounded-lg border border-slate-700 bg-[#060f1e] px-3 py-2 text-xs font-medium text-red-300 hover:border-red-500"
          >
            Trigger Extreme Cyclone Scenario
          </button>
          <button
            disabled={busy}
            onClick={() => onApplyPreset('normal_monsoon')}
            className="rounded-lg border border-slate-700 bg-[#060f1e] px-3 py-2 text-xs font-medium text-emerald-300 hover:border-emerald-500"
          >
            Trigger Calm Normal Monsoon
          </button>
        </div>
      </div>
    </div>
  );
};
