import React, { useState } from 'react';
import {
  Crosshair,
  Edit3,
  MapPin,
  Navigation,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { ImpactMap } from '../components/ImpactMap';
import { RiskBadge } from '../components/RiskBadge';
import type { AffectedLocationPayload, VillagePayload } from '../api';
import type {
  AffectedLocation,
  RiskLevel,
  RoadEdge,
  Shelter,
  Village,
} from '../types';

interface VillageImpactProps {
  villages: Village[];
  affectedLocations: AffectedLocation[];
  shelters: Shelter[];
  roads: RoadEdge[];
  internetConnected: boolean;
  busy: boolean;
  onCreateVillage: (payload: VillagePayload) => Promise<void>;
  onUpdateVillage: (id: string, payload: Partial<VillagePayload>) => Promise<void>;
  onDeleteVillage: (id: string) => Promise<void>;
  onCreateLocation: (payload: AffectedLocationPayload) => Promise<void>;
  onUpdateLocation: (id: string, payload: Partial<AffectedLocationPayload>) => Promise<void>;
  onDeleteLocation: (id: string) => Promise<void>;
  onNavigateToSafeRoute: (originId: string, destinationId: string) => void;
}

const LOCATION_TYPES = [
  'Residential Area',
  'Riverside Settlement',
  'School',
  'Hospital',
  'Bridge',
  'Road',
  'Agricultural Land',
  'Relief Staging Point',
  'Other',
];

const emptyVillageForm = (): VillagePayload => ({
  name: '',
  district: '',
  state: 'Andhra Pradesh',
  lat: 16.82,
  lng: 81.15,
  population: 3000,
  rainfall_mm: 140,
  water_level_m: 6.2,
  shelters_available: 2,
  shelter_capacity: 900,
});

const emptyLocationForm = (defaultVillageId: string): AffectedLocationPayload => ({
  village_id: defaultVillageId,
  name: '',
  location_type: 'Residential Area',
  lat: 16.825,
  lng: 81.155,
  estimated_affected: 350,
  vulnerable_population: 85,
  flood_water_level_m: 6.0,
  risk_level: 'High',
  description: '',
});

export const VillageImpactManagementSection: React.FC<VillageImpactProps> = ({
  villages,
  affectedLocations,
  shelters,
  roads,
  internetConnected,
  busy,
  onCreateVillage,
  onUpdateVillage,
  onDeleteVillage,
  onCreateLocation,
  onUpdateLocation,
  onDeleteLocation,
  onNavigateToSafeRoute,
}) => {
  const [villageModalOpen, setVillageModalOpen] = useState(false);
  const [editingVillageId, setEditingVillageId] = useState<string | null>(null);
  const [villageForm, setVillageForm] = useState<VillagePayload>(emptyVillageForm);

  const [locationModalOpen, setLocationModalOpen] = useState(false);
  const [editingLocationId, setEditingLocationId] = useState<string | null>(null);
  const [locationForm, setLocationForm] = useState<AffectedLocationPayload>(() =>
    emptyLocationForm(villages[0]?.id || '')
  );

  const [filterVillageId, setFilterVillageId] = useState<string>('all');
  const [pickTarget, setPickTarget] = useState<'none' | 'village' | 'location'>('none');
  const [pickedCoords, setPickedCoords] = useState<{ lat: number; lng: number } | null>(null);

  const openAddVillage = () => {
    setEditingVillageId(null);
    setVillageForm({
      ...emptyVillageForm(),
      ...(pickedCoords ? { lat: pickedCoords.lat, lng: pickedCoords.lng } : {}),
    });
    setLocationModalOpen(false);
    setVillageModalOpen(true);
  };

  const openEditVillage = (v: Village) => {
    setEditingVillageId(v.id);
    setVillageForm({
      name: v.name,
      district: v.district,
      state: v.state || 'Andhra Pradesh',
      lat: v.lat,
      lng: v.lng,
      population: v.population,
      rainfall_mm: v.rainfall_mm,
      water_level_m: v.water_level_m,
      shelters_available: v.shelters_available,
      shelter_capacity: v.shelter_capacity,
    });
    setLocationModalOpen(false);
    setVillageModalOpen(true);
  };

  const openAddLocation = (parentVillageId?: string) => {
    const vid = parentVillageId || villages[0]?.id || '';
    const parent = villages.find((v) => v.id === vid);
    setEditingLocationId(null);
    setLocationForm({
      ...emptyLocationForm(vid),
      lat: pickedCoords?.lat ?? (parent ? Number((parent.lat + 0.005).toFixed(4)) : 16.82),
      lng: pickedCoords?.lng ?? (parent ? Number((parent.lng + 0.005).toFixed(4)) : 81.15),
    });
    setVillageModalOpen(false);
    setLocationModalOpen(true);
  };

  const openEditLocation = (loc: AffectedLocation) => {
    setEditingLocationId(loc.id);
    setLocationForm({
      village_id: loc.village_id,
      name: loc.name,
      location_type: loc.location_type,
      lat: loc.lat,
      lng: loc.lng,
      estimated_affected: loc.estimated_affected,
      vulnerable_population: loc.vulnerable_population,
      flood_water_level_m: loc.flood_water_level_m,
      risk_level: loc.risk_level,
      description: loc.description,
    });
    setVillageModalOpen(false);
    setLocationModalOpen(true);
  };

  const handleMapPick = (lat: number, lng: number) => {
    setPickedCoords({ lat, lng });
    if (pickTarget === 'village') {
      setVillageForm((prev) => ({ ...prev, lat, lng }));
    } else if (pickTarget === 'location') {
      setLocationForm((prev) => ({ ...prev, lat, lng }));
    }
    setPickTarget('none');
  };

  const submitVillage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (editingVillageId) {
      await onUpdateVillage(editingVillageId, villageForm);
    } else {
      await onCreateVillage(villageForm);
    }
    setVillageModalOpen(false);
    setPickTarget('none');
  };

  const submitLocation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (editingLocationId) {
      await onUpdateLocation(editingLocationId, locationForm);
    } else {
      await onCreateLocation(locationForm);
    }
    setLocationModalOpen(false);
    setPickTarget('none');
  };

  const visibleLocations =
    filterVillageId === 'all'
      ? affectedLocations
      : affectedLocations.filter((l) => l.village_id === filterVillageId);

  const findNearestShelterId = (lat: number, lng: number) => {
    if (!shelters.length) return 'shelter_hub_1';
    return shelters.reduce((best, curr) => {
      const d1 = Math.hypot(lat - curr.lat, lng - curr.lng);
      const d2 = Math.hypot(lat - best.lat, lng - best.lng);
      return d1 < d2 ? curr : best;
    }).id;
  };

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-[#091426] p-4">
        <div>
          <h2 className="text-base font-semibold text-white">
            Village & Affected Location Management
          </h2>
          <p className="text-xs text-slate-400">
            Register simulated villages and localized impact zones. Updates immediately flow into all 5 AI nodes,
            rescue priorities, charts, and safe route finding.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            disabled={busy}
            onClick={openAddVillage}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-500 disabled:opacity-50"
          >
            <Plus className="h-3.5 w-3.5" /> Add Village
          </button>
          <button
            disabled={busy || villages.length === 0}
            onClick={() => openAddLocation()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/40 bg-cyan-600/20 px-3.5 py-2 text-xs font-semibold text-cyan-200 hover:bg-cyan-600/30 disabled:opacity-50"
          >
            <MapPin className="h-3.5 w-3.5" /> Add Affected Location
          </button>
        </div>
      </div>

      {/* Add / Edit Village Form Panel */}
      {villageModalOpen && (
        <form
          onSubmit={submitVillage}
          className="rounded-xl border border-blue-500/40 bg-[#0a1830] p-5 space-y-4"
        >
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <h3 className="text-sm font-semibold text-white">
              {editingVillageId ? 'Edit Village Record' : 'Register New Village (Simulated / Sample Data)'}
            </h3>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPickTarget(pickTarget === 'village' ? 'none' : 'village')}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium ${
                  pickTarget === 'village'
                    ? 'border-cyan-400 bg-cyan-500/25 text-cyan-200'
                    : 'border-slate-700 bg-[#060f1e] text-slate-200 hover:border-cyan-500'
                }`}
              >
                <Crosshair className="h-3.5 w-3.5" />
                {pickTarget === 'village' ? 'Click on Map Below...' : 'Pick Coordinates on Map'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setVillageModalOpen(false);
                  setPickTarget('none');
                }}
                className="text-slate-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5 text-xs">
            <label className="space-y-1 sm:col-span-2">
              <span className="text-slate-300">Village Name *</span>
              <input
                required
                value={villageForm.name}
                onChange={(e) => setVillageForm({ ...villageForm, name: e.target.value })}
                placeholder="e.g., Amalapuram Delta Ward"
                className="w-full rounded-lg border border-slate-700 bg-[#060f1e] px-3 py-2 text-white"
              />
            </label>
            <label className="space-y-1">
              <span className="text-slate-300">District *</span>
              <input
                required
                value={villageForm.district}
                onChange={(e) => setVillageForm({ ...villageForm, district: e.target.value })}
                placeholder="e.g., Konaseema"
                className="w-full rounded-lg border border-slate-700 bg-[#060f1e] px-3 py-2 text-white"
              />
            </label>
            <label className="space-y-1">
              <span className="text-slate-300">State *</span>
              <input
                required
                value={villageForm.state}
                onChange={(e) => setVillageForm({ ...villageForm, state: e.target.value })}
                className="w-full rounded-lg border border-slate-700 bg-[#060f1e] px-3 py-2 text-white"
              />
            </label>
            <label className="space-y-1">
              <span className="text-slate-300">Total Population *</span>
              <input
                required
                type="number"
                min={1}
                value={villageForm.population}
                onChange={(e) => setVillageForm({ ...villageForm, population: Number(e.target.value) })}
                className="w-full rounded-lg border border-slate-700 bg-[#060f1e] px-3 py-2 text-white"
              />
            </label>

            <label className="space-y-1">
              <span className="text-slate-300">Latitude *</span>
              <input
                required
                type="number"
                step="0.0001"
                value={villageForm.lat}
                onChange={(e) => setVillageForm({ ...villageForm, lat: Number(e.target.value) })}
                className="w-full rounded-lg border border-slate-700 bg-[#060f1e] px-3 py-2 text-white"
              />
            </label>
            <label className="space-y-1">
              <span className="text-slate-300">Longitude *</span>
              <input
                required
                type="number"
                step="0.0001"
                value={villageForm.lng}
                onChange={(e) => setVillageForm({ ...villageForm, lng: Number(e.target.value) })}
                className="w-full rounded-lg border border-slate-700 bg-[#060f1e] px-3 py-2 text-white"
              />
            </label>
            <label className="space-y-1">
              <span className="text-slate-300">Rainfall (mm) *</span>
              <input
                required
                type="number"
                min={0}
                max={600}
                step="0.5"
                value={villageForm.rainfall_mm}
                onChange={(e) => setVillageForm({ ...villageForm, rainfall_mm: Number(e.target.value) })}
                className="w-full rounded-lg border border-slate-700 bg-[#060f1e] px-3 py-2 text-white"
              />
            </label>
            <label className="space-y-1">
              <span className="text-slate-300">River Water Level (m) *</span>
              <input
                required
                type="number"
                min={0}
                max={25}
                step="0.1"
                value={villageForm.water_level_m}
                onChange={(e) => setVillageForm({ ...villageForm, water_level_m: Number(e.target.value) })}
                className="w-full rounded-lg border border-slate-700 bg-[#060f1e] px-3 py-2 text-white"
              />
            </label>
            <label className="space-y-1">
              <span className="text-slate-300">Available Shelters *</span>
              <input
                required
                type="number"
                min={0}
                value={villageForm.shelters_available}
                onChange={(e) =>
                  setVillageForm({ ...villageForm, shelters_available: Number(e.target.value) })
                }
                className="w-full rounded-lg border border-slate-700 bg-[#060f1e] px-3 py-2 text-white"
              />
            </label>
            <label className="space-y-1">
              <span className="text-slate-300">Shelter Capacity *</span>
              <input
                required
                type="number"
                min={0}
                value={villageForm.shelter_capacity}
                onChange={(e) =>
                  setVillageForm({ ...villageForm, shelter_capacity: Number(e.target.value) })
                }
                className="w-full rounded-lg border border-slate-700 bg-[#060f1e] px-3 py-2 text-white"
              />
            </label>
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                setVillageModalOpen(false);
                setPickTarget('none');
              }}
              className="rounded-lg border border-slate-700 px-4 py-2 text-xs text-slate-300 hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-500 disabled:opacity-50"
            >
              {editingVillageId ? 'Save Village Changes' : 'Save Village & Run AI Nodes'}
            </button>
          </div>
        </form>
      )}

      {/* Add / Edit Affected Location Form Panel */}
      {locationModalOpen && (
        <form
          onSubmit={submitLocation}
          className="rounded-xl border border-cyan-500/40 bg-[#0a1830] p-5 space-y-4"
        >
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <h3 className="text-sm font-semibold text-white">
              {editingLocationId
                ? 'Edit Affected Location'
                : 'Add Affected Location Inside Village (Sample Data)'}
            </h3>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPickTarget(pickTarget === 'location' ? 'none' : 'location')}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium ${
                  pickTarget === 'location'
                    ? 'border-cyan-400 bg-cyan-500/25 text-cyan-200'
                    : 'border-slate-700 bg-[#060f1e] text-slate-200 hover:border-cyan-500'
                }`}
              >
                <Crosshair className="h-3.5 w-3.5" />
                {pickTarget === 'location' ? 'Click on Map Below...' : 'Pick Coordinates on Map'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setLocationModalOpen(false);
                  setPickTarget('none');
                }}
                className="text-slate-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4 text-xs">
            <label className="space-y-1">
              <span className="text-slate-300">Location Name *</span>
              <input
                required
                value={locationForm.name}
                onChange={(e) => setLocationForm({ ...locationForm, name: e.target.value })}
                placeholder="e.g., Riverside Primary School"
                className="w-full rounded-lg border border-slate-700 bg-[#060f1e] px-3 py-2 text-white"
              />
            </label>
            <label className="space-y-1">
              <span className="text-slate-300">Parent Village *</span>
              <select
                required
                value={locationForm.village_id}
                onChange={(e) => setLocationForm({ ...locationForm, village_id: e.target.value })}
                className="w-full rounded-lg border border-slate-700 bg-[#060f1e] px-3 py-2 text-white"
              >
                {villages.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-1">
              <span className="text-slate-300">Location Type *</span>
              <select
                value={locationForm.location_type}
                onChange={(e) => setLocationForm({ ...locationForm, location_type: e.target.value })}
                className="w-full rounded-lg border border-slate-700 bg-[#060f1e] px-3 py-2 text-white"
              >
                {LOCATION_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-1">
              <span className="text-slate-300">Risk Level *</span>
              <select
                value={locationForm.risk_level}
                onChange={(e) =>
                  setLocationForm({ ...locationForm, risk_level: e.target.value as RiskLevel })
                }
                className="w-full rounded-lg border border-slate-700 bg-[#060f1e] px-3 py-2 text-white"
              >
                {(['Low', 'Moderate', 'High', 'Critical'] as RiskLevel[]).map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1">
              <span className="text-slate-300">Latitude *</span>
              <input
                required
                type="number"
                step="0.0001"
                value={locationForm.lat}
                onChange={(e) => setLocationForm({ ...locationForm, lat: Number(e.target.value) })}
                className="w-full rounded-lg border border-slate-700 bg-[#060f1e] px-3 py-2 text-white"
              />
            </label>
            <label className="space-y-1">
              <span className="text-slate-300">Longitude *</span>
              <input
                required
                type="number"
                step="0.0001"
                value={locationForm.lng}
                onChange={(e) => setLocationForm({ ...locationForm, lng: Number(e.target.value) })}
                className="w-full rounded-lg border border-slate-700 bg-[#060f1e] px-3 py-2 text-white"
              />
            </label>
            <label className="space-y-1">
              <span className="text-slate-300">Estimated Affected Pop. *</span>
              <input
                required
                type="number"
                min={0}
                value={locationForm.estimated_affected}
                onChange={(e) =>
                  setLocationForm({ ...locationForm, estimated_affected: Number(e.target.value) })
                }
                className="w-full rounded-lg border border-slate-700 bg-[#060f1e] px-3 py-2 text-white"
              />
            </label>
            <label className="space-y-1">
              <span className="text-slate-300">Vulnerable Population *</span>
              <input
                required
                type="number"
                min={0}
                value={locationForm.vulnerable_population}
                onChange={(e) =>
                  setLocationForm({ ...locationForm, vulnerable_population: Number(e.target.value) })
                }
                className="w-full rounded-lg border border-slate-700 bg-[#060f1e] px-3 py-2 text-white"
              />
            </label>

            <label className="space-y-1">
              <span className="text-slate-300">Flood Water Level (m) *</span>
              <input
                required
                type="number"
                min={0}
                max={25}
                step="0.1"
                value={locationForm.flood_water_level_m}
                onChange={(e) =>
                  setLocationForm({ ...locationForm, flood_water_level_m: Number(e.target.value) })
                }
                className="w-full rounded-lg border border-slate-700 bg-[#060f1e] px-3 py-2 text-white"
              />
            </label>
            <label className="space-y-1 sm:col-span-3">
              <span className="text-slate-300">Description</span>
              <input
                value={locationForm.description}
                onChange={(e) => setLocationForm({ ...locationForm, description: e.target.value })}
                placeholder="Notes on local flooding, structural impact, or evacuation needs"
                className="w-full rounded-lg border border-slate-700 bg-[#060f1e] px-3 py-2 text-white"
              />
            </label>
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                setLocationModalOpen(false);
                setPickTarget('none');
              }}
              className="rounded-lg border border-slate-700 px-4 py-2 text-xs text-slate-300 hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className="rounded-lg bg-cyan-600 px-4 py-2 text-xs font-semibold text-white hover:bg-cyan-500 disabled:opacity-50"
            >
              {editingLocationId ? 'Save Location Changes' : 'Save Affected Location'}
            </button>
          </div>
        </form>
      )}

      {/* Interactive OpenStreetMap + Coordinate Picker */}
      <div className="rounded-xl border border-slate-800 bg-[#091426] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-white">
              Interactive OpenStreetMap — Villages, Impact Zones & Shelters
            </h3>
            <p className="text-xs text-slate-400">
              Click any marker for details & shelter routing, or activate coordinate picking inside a form.
            </p>
          </div>
          {pickedCoords && (
            <span className="rounded-full border border-cyan-500/40 bg-cyan-500/15 px-3 py-1 text-[11px] font-medium text-cyan-300">
              Last Picked: {pickedCoords.lat}, {pickedCoords.lng}
            </span>
          )}
        </div>
        <ImpactMap
          villages={villages}
          affectedLocations={affectedLocations}
          shelters={shelters}
          roads={roads}
          internetConnected={internetConnected}
          pickMode={pickTarget !== 'none'}
          pickedCoords={pickedCoords}
          onPickCoordinates={handleMapPick}
          onRouteFromLocation={onNavigateToSafeRoute}
        />
      </div>

      {/* Registered Villages Grid */}
      <div className="space-y-3">
        <h3 className="text-sm font-semibold text-white">
          Registered Villages ({villages.length})
        </h3>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {villages.map((v) => {
            const locCount = affectedLocations.filter((l) => l.village_id === v.id).length;
            const nearestShelter = findNearestShelterId(v.lat, v.lng);
            return (
              <div
                key={v.id}
                className="rounded-xl border border-slate-800 bg-[#091426] p-4 space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <h4 className="text-sm font-semibold text-white">{v.name}</h4>
                      {v.sync_status === 'pending_sync' && (
                        <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] text-amber-300">
                          Offline Queued
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-400">
                      {v.district}, {v.state} · ({v.lat.toFixed(3)}, {v.lng.toFixed(3)})
                    </p>
                  </div>
                  <RiskBadge level={v.risk_level} />
                </div>

                <div className="grid grid-cols-3 gap-2 text-[11px]">
                  <div className="rounded-lg bg-[#060f1e] p-2">
                    <span className="text-slate-400">Pop / Affected</span>
                    <div className="font-semibold text-white">
                      {v.population.toLocaleString()} / {v.affected_people.toLocaleString()}
                    </div>
                  </div>
                  <div className="rounded-lg bg-[#060f1e] p-2">
                    <span className="text-slate-400">Rain / River</span>
                    <div className="font-semibold text-cyan-300">
                      {v.rainfall_mm}mm / {v.water_level_m}m
                    </div>
                  </div>
                  <div className="rounded-lg bg-[#060f1e] p-2">
                    <span className="text-slate-400">Shelters / Zones</span>
                    <div className="font-semibold text-emerald-300">
                      {v.shelters_available} ({v.shelter_capacity}) · {locCount}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 pt-2.5">
                  <button
                    onClick={() => openAddLocation(v.id)}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-cyan-300 hover:underline"
                  >
                    <Plus className="h-3 w-3" /> Add Location
                  </button>
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => onNavigateToSafeRoute(v.id, nearestShelter)}
                      className="rounded border border-slate-700 bg-[#060f1e] px-2 py-1 text-[11px] text-slate-200 hover:border-cyan-500"
                      title="Calculate safe route"
                    >
                      <Navigation className="h-3 w-3" />
                    </button>
                    <button
                      disabled={busy}
                      onClick={() => openEditVillage(v)}
                      className="rounded border border-slate-700 bg-[#060f1e] px-2 py-1 text-[11px] text-blue-300 hover:border-blue-500"
                      title="Edit village"
                    >
                      <Edit3 className="h-3 w-3" />
                    </button>
                    <button
                      disabled={busy}
                      onClick={() => onDeleteVillage(v.id)}
                      className="rounded border border-slate-700 bg-[#060f1e] px-2 py-1 text-[11px] text-red-400 hover:border-red-500"
                      title="Delete village"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Affected Locations Table */}
      <div className="rounded-xl border border-slate-800 bg-[#091426] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-white">
            Affected Locations ({visibleLocations.length})
          </h3>
          <div className="flex items-center gap-2 text-xs">
            <span className="text-slate-400">Filter by Village:</span>
            <select
              value={filterVillageId}
              onChange={(e) => setFilterVillageId(e.target.value)}
              className="rounded-lg border border-slate-700 bg-[#060f1e] px-3 py-1.5 text-white"
            >
              <option value="all">All Villages ({affectedLocations.length})</option>
              {villages.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {visibleLocations.length === 0 ? (
          <div className="rounded-lg border border-slate-800 bg-[#060f1e] p-6 text-center text-xs text-slate-400">
            No affected locations registered for this filter yet. Click "Add Affected Location" to add one.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-800 text-[11px] uppercase text-slate-400">
                <tr>
                  <th className="py-2 pr-3">Location</th>
                  <th className="py-2 pr-3">Parent Village</th>
                  <th className="py-2 pr-3">Type</th>
                  <th className="py-2 pr-3">Affected / Vuln</th>
                  <th className="py-2 pr-3">Water</th>
                  <th className="py-2 pr-3">Risk</th>
                  <th className="py-2 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80">
                {visibleLocations.map((loc) => {
                  const nearestShelter = findNearestShelterId(loc.lat, loc.lng);
                  return (
                    <tr key={loc.id} className="hover:bg-slate-800/30">
                      <td className="py-2.5 pr-3">
                        <div className="font-semibold text-white">
                          {loc.name}
                          {loc.sync_status === 'pending_sync' && (
                            <span className="ml-2 rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] text-amber-300">
                              Offline Queued
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-400">
                          {loc.lat.toFixed(4)}, {loc.lng.toFixed(4)}
                          {loc.description ? ` · ${loc.description}` : ''}
                        </div>
                      </td>
                      <td className="py-2.5 pr-3 text-slate-300">
                        {loc.village_name || loc.village_id}
                      </td>
                      <td className="py-2.5 pr-3 text-cyan-300">{loc.location_type}</td>
                      <td className="py-2.5 pr-3 text-slate-200">
                        {loc.estimated_affected.toLocaleString()} /{' '}
                        {loc.vulnerable_population.toLocaleString()}
                      </td>
                      <td className="py-2.5 pr-3 text-blue-300">
                        {loc.flood_water_level_m.toFixed(1)} m
                      </td>
                      <td className="py-2.5 pr-3">
                        <RiskBadge level={loc.risk_level} />
                      </td>
                      <td className="py-2.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            onClick={() => onNavigateToSafeRoute(loc.id, nearestShelter)}
                            className="inline-flex items-center gap-1 rounded border border-cyan-500/40 bg-cyan-500/15 px-2 py-1 text-[11px] text-cyan-200 hover:bg-cyan-500/25"
                            title="Calculate safe route to shelter"
                          >
                            <Navigation className="h-3 w-3" /> Safe Route
                          </button>
                          <button
                            disabled={busy}
                            onClick={() => openEditLocation(loc)}
                            className="rounded border border-slate-700 bg-[#060f1e] px-2 py-1 text-blue-300 hover:border-blue-500"
                            title="Edit affected location"
                          >
                            <Edit3 className="h-3 w-3" />
                          </button>
                          <button
                            disabled={busy}
                            onClick={() => onDeleteLocation(loc.id)}
                            className="rounded border border-slate-700 bg-[#060f1e] px-2 py-1 text-red-400 hover:border-red-500"
                            title="Delete affected location"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
