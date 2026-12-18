import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  Bell,
  Brain,
  Cpu,
  LayoutDashboard,
  Map,
  MapPin,
  Menu,
  Network,
  RefreshCw,
  Settings,
  ShieldCheck,
  Siren,
  Waves,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { api } from './api';
import { RiskBadge } from './components/RiskBadge';
import { NetworkSection, TrustSection } from './sections/NetworkAndTrust';
import { MonitoringSection, OverviewSection } from './sections/OverviewAndMonitoring';
import { DigitalTwinSection, PredictionSection } from './sections/PredictionAndTwin';
import {
  AlertsSection,
  RescueSection,
  SafeRouteSection,
  SettingsSection,
} from './sections/RoutesRescueAlertsSettings';
import { VillageImpactManagementSection } from './sections/VillageImpactManagement';
import type {
  DashboardData,
  MapDataResponse,
  SectionId,
  SyncResponse,
  TrustScoresResponse,
} from './types';

const NAV_ITEMS: { id: SectionId; label: string; icon: React.FC<{ className?: string }> }[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'village-impact', label: 'Village & Impact Management', icon: MapPin },
  { id: 'monitoring', label: 'Live Disaster Monitoring', icon: Activity },
  { id: 'prediction', label: 'AI Flood Prediction', icon: Brain },
  { id: 'network', label: 'Virtual Node Network', icon: Network },
  { id: 'digital-twin', label: 'Digital Twin Village', icon: Waves },
  { id: 'routes', label: 'Safe Route Finder', icon: Map },
  { id: 'rescue', label: 'Rescue Prioritization', icon: Siren },
  { id: 'trust', label: 'Trust Verification', icon: ShieldCheck },
  { id: 'alerts', label: 'Alert Center', icon: Bell },
  { id: 'settings', label: 'Simulation Settings', icon: Settings },
];

export default function App() {
  const [section, setSection] = useState<SectionId>('overview');
  const [dashboard, setDashboard] = useState<DashboardData | null>(null);
  const [trustData, setTrustData] = useState<TrustScoresResponse | null>(null);
  const [mapData, setMapData] = useState<MapDataResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [lastSyncResult, setLastSyncResult] = useState<SyncResponse | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [refreshTick, setRefreshTick] = useState(0);
  const [routeSelection, setRouteSelection] = useState<{ originId?: string; destId?: string }>({});

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 4000);
  };

  const fetchAll = useCallback(async () => {
    try {
      const [dash, trust, mData] = await Promise.all([
        api.getDashboard(),
        api.getTrustScores(),
        api.getMapData(),
      ]);
      setDashboard(dash);
      setTrustData(trust);
      setMapData(mData);
      setError(null);
      setRefreshTick((t) => t + 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reach DisasterMesh AI backend.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  const runAction = async (fn: () => Promise<void>, successMsg?: string) => {
    setBusy(true);
    try {
      await fn();
      await fetchAll();
      if (successMsg) showToast(successMsg);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Operation failed');
    } finally {
      setBusy(false);
    }
  };

  const handleToggleInternet = (connected: boolean) =>
    runAction(
      async () => {
        await api.updateSimulation({ internet_connected: connected });
      },
      connected ? 'Internet link restored. Ready to sync queued records.' : 'Switched to Offline Mesh Simulation Mode.'
    );

  const handleSync = async () => {
    setBusy(true);
    try {
      const res = await api.syncOfflineData();
      setLastSyncResult(res);
      await fetchAll();
      showToast(res.message);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Sync failed');
    } finally {
      setBusy(false);
    }
  };

  const openRouteFor = (originId: string, destId: string) => {
    setRouteSelection({ originId, destId });
    setSection('routes');
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#050b16] text-slate-200">
        <div className="flex flex-col items-center gap-3">
          <Cpu className="h-8 w-8 animate-pulse text-cyan-400" />
          <p className="text-sm font-medium">Booting DisasterMesh AI Virtual Nodes...</p>
        </div>
      </div>
    );
  }

  if (error || !dashboard) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#050b16] p-6 text-slate-200">
        <div className="max-w-md rounded-xl border border-red-500/40 bg-[#091426] p-6 text-center space-y-3">
          <h1 className="text-lg font-bold text-red-400">Backend Connection Error</h1>
          <p className="text-xs text-slate-300">{error || 'Dashboard state unavailable'}</p>
          <button
            onClick={fetchAll}
            className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-500"
          >
            Retry Connection
          </button>
        </div>
      </div>
    );
  }

  const {
    kpis,
    villages,
    affected_locations,
    shelters,
    nodes,
    alerts,
    messages,
    rescue_priorities,
    simulation,
    ml_model_info,
  } = dashboard;

  return (
    <div className="flex min-h-screen bg-[#050b16] text-slate-100">
      {/* Sidebar Navigation */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-64 transform border-r border-slate-800/90 bg-[#071020] transition-transform lg:static lg:translate-x-0 ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-slate-800 px-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-blue-500 to-cyan-400 text-slate-950 font-bold">
              DM
            </div>
            <div>
              <div className="text-sm font-bold tracking-tight text-white">DisasterMesh AI</div>
              <div className="text-[10px] text-cyan-400">Offline Mesh Command</div>
            </div>
          </div>
          <button className="lg:hidden text-slate-400" onClick={() => setMobileMenuOpen(false)}>
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="space-y-1 p-3">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = section === item.id;
            return (
              <button
                key={item.id}
                onClick={() => {
                  setSection(item.id);
                  setMobileMenuOpen(false);
                }}
                className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-xs font-medium transition ${
                  active
                    ? 'bg-blue-600/20 text-cyan-300 border border-blue-500/40'
                    : 'text-slate-300 hover:bg-slate-800/60 hover:text-white border border-transparent'
                }`}
              >
                <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-cyan-400' : 'text-slate-400'}`} />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="mx-3 mt-4 rounded-xl border border-slate-800 bg-[#091426] p-3 text-[11px]">
          <div className="flex items-center justify-between text-slate-400">
            <span>Mesh Health</span>
            <span className="font-semibold text-emerald-300">{kpis.network_health_pct}%</span>
          </div>
          <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
            <div
              className="h-full bg-gradient-to-r from-blue-500 to-emerald-400"
              style={{ width: `${kpis.network_health_pct}%` }}
            />
          </div>
          <div className="mt-2 text-slate-400">
            Villages: {kpis.total_villages_monitored} · Zones: {kpis.total_affected_locations}
          </div>
          <div className="text-slate-400">
            Nodes: {kpis.active_virtual_nodes}/5 active · Alerts: {kpis.active_rescue_alerts}
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex flex-1 flex-col min-w-0">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-slate-800/90 bg-[#071020]/90 px-4 backdrop-blur lg:px-6">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMobileMenuOpen(true)}
              className="rounded-lg border border-slate-800 p-1.5 text-slate-300 lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div>
              <h1 className="text-sm font-semibold text-white sm:text-base">
                {NAV_ITEMS.find((n) => n.id === section)?.label}
              </h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="hidden sm:flex items-center gap-1.5 rounded-full border border-slate-800 bg-[#091426] px-3 py-1 text-xs">
              <span className="text-slate-400">Global Risk:</span>
              <RiskBadge level={kpis.current_disaster_risk} />
            </div>

            <button
              disabled={busy}
              onClick={() => handleToggleInternet(!simulation.internet_connected)}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition ${
                simulation.internet_connected
                  ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25'
                  : 'border-amber-500/50 bg-amber-500/15 text-amber-300 hover:bg-amber-500/25'
              }`}
              title="Toggle Internet Connected / Disconnected simulation"
            >
              {simulation.internet_connected ? (
                <>
                  <Wifi className="h-3.5 w-3.5" /> Internet Connected
                </>
              ) : (
                <>
                  <WifiOff className="h-3.5 w-3.5" /> Offline Mode ({simulation.pending_sync_count} queued)
                </>
              )}
            </button>

            {simulation.pending_sync_count > 0 && simulation.internet_connected && (
              <button
                disabled={busy}
                onClick={handleSync}
                className="inline-flex items-center gap-1.5 rounded-full bg-blue-600 px-3 py-1 text-xs font-semibold text-white hover:bg-blue-500"
              >
                <RefreshCw className="h-3 w-3" /> Sync ({simulation.pending_sync_count})
              </button>
            )}
          </div>
        </header>

        {/* Toast Notification */}
        {toast && (
          <div className="fixed bottom-5 right-5 z-50 rounded-lg border border-cyan-500/40 bg-[#0f203c] px-4 py-2.5 text-xs font-medium text-cyan-200 shadow-lg">
            {toast}
          </div>
        )}

        {/* Active Section Body */}
        <main className="flex-1 p-4 lg:p-6">
          {section === 'overview' && (
            <OverviewSection
              data={dashboard}
              onNavigate={setSection}
              busy={busy}
              onApplyPreset={(preset) =>
                runAction(async () => {
                  await api.updateSimulation({ preset });
                }, `Applied preset: ${preset}`)
              }
            />
          )}

          {section === 'village-impact' && (
            <VillageImpactManagementSection
              villages={villages}
              affectedLocations={affected_locations}
              shelters={shelters}
              roads={mapData?.roads || []}
              internetConnected={simulation.internet_connected}
              busy={busy}
              onCreateVillage={(payload) =>
                runAction(async () => {
                  await api.createVillage(payload);
                }, `Registered village '${payload.name}' and updated AI nodes.`)
              }
              onUpdateVillage={(id, payload) =>
                runAction(async () => {
                  await api.updateVillage(id, payload);
                }, 'Updated village record and re-ran AI predictions.')
              }
              onDeleteVillage={(id) =>
                runAction(async () => {
                  await api.deleteVillage(id);
                }, 'Deleted village and its linked impact zones.')
              }
              onCreateLocation={(payload) =>
                runAction(async () => {
                  await api.createAffectedLocation(payload);
                }, `Added affected location '${payload.name}'.`)
              }
              onUpdateLocation={(id, payload) =>
                runAction(async () => {
                  await api.updateAffectedLocation(id, payload);
                }, 'Updated affected location.')
              }
              onDeleteLocation={(id) =>
                runAction(async () => {
                  await api.deleteAffectedLocation(id);
                }, 'Deleted affected location.')
              }
              onNavigateToSafeRoute={openRouteFor}
            />
          )}

          {section === 'monitoring' && (
            <MonitoringSection
              villages={villages}
              busy={busy}
              onUpdateVillages={(updates) =>
                runAction(async () => {
                  await api.updateSimulation({ villages: updates });
                }, 'Updated village telemetry and re-ran 5-node collaboration.')
              }
            />
          )}

          {section === 'prediction' && (
            <PredictionSection villages={villages} modelInfo={ml_model_info} />
          )}

          {section === 'network' && (
            <NetworkSection
              nodes={nodes}
              messages={messages}
              simulation={simulation}
              busy={busy}
              onSimulateFailure={(nodeId) =>
                runAction(async () => {
                  await api.simulateNodeFailure(nodeId, 'Simulated hardware/link failure');
                }, `Simulated failure on ${nodeId}; self-healing active.`)
              }
              onRecoverNode={(nodeId) =>
                runAction(async () => {
                  await api.recoverNode(nodeId);
                }, `Recovered ${nodeId} and restored mesh consensus.`)
              }
            />
          )}

          {section === 'digital-twin' && (
            <DigitalTwinSection
              villages={villages}
              busy={busy}
              onUpdateVillage={(updates) =>
                runAction(async () => {
                  await api.updateSimulation({ villages: updates });
                }, 'Digital Twin state committed to DisasterMesh AI.')
              }
            />
          )}

          {section === 'routes' && (
            <SafeRouteSection
              internetConnected={simulation.internet_connected}
              refreshTick={refreshTick}
              villages={villages}
              affectedLocations={affected_locations}
              shelters={shelters}
              initialOriginId={routeSelection.originId}
              initialDestId={routeSelection.destId}
            />
          )}

          {section === 'rescue' && (
            <RescueSection
              priorities={rescue_priorities}
              onOpenRoute={openRouteFor}
            />
          )}

          {section === 'trust' && (
            <TrustSection
              trustData={trustData}
              busy={busy}
              onInjectConflict={(nodeId) =>
                runAction(async () => {
                  await api.injectTrustConflict({ node_id: nodeId });
                }, `Injected contradictory sensor spike on ${nodeId}. Check Trust Node rejection log.`)
              }
              onClearAnomaly={() =>
                runAction(async () => {
                  await api.updateSimulation({ clear_anomaly: true });
                }, 'Restored clean corroborated telemetry.')
              }
            />
          )}

          {section === 'alerts' && (
            <AlertsSection
              alerts={alerts}
              simulation={simulation}
              busy={busy}
              onAcknowledge={(id) =>
                runAction(async () => {
                  await api.acknowledgeAlert(id);
                }, 'Alert acknowledged.')
              }
              onSync={handleSync}
            />
          )}

          {section === 'settings' && (
            <SettingsSection
              simulation={simulation}
              busy={busy}
              lastSyncResult={lastSyncResult}
              onToggleInternet={handleToggleInternet}
              onSync={handleSync}
              onApplyPreset={(preset) =>
                runAction(async () => {
                  await api.updateSimulation({ preset });
                }, `Scenario updated to ${preset}.`)
              }
            />
          )}
        </main>
      </div>
    </div>
  );
}
