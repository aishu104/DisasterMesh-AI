import type {
  AffectedLocation,
  DashboardData,
  FloodPredictionResult,
  MapDataResponse,
  RiskLevel,
  SafeRouteResponse,
  SyncResponse,
  TrustScoresResponse,
  Village,
} from './types';

const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const url = `${API_BASE}${path}`;
  const res = await fetch(url, {
    headers: {
      'Content-Type': 'application/json',
      ...(options?.headers || {}),
    },
    ...options,
  });

  if (!res.ok) {
    let detail = `Request failed (${res.status})`;
    try {
      const errBody = await res.json();
      if (errBody?.detail) {
        detail = typeof errBody.detail === 'string' ? errBody.detail : JSON.stringify(errBody.detail);
      }
    } catch {
      // ignore json parse error
    }
    throw new Error(detail);
  }
  return res.json() as Promise<T>;
}

export interface VillagePayload {
  name: string;
  district: string;
  state: string;
  lat: number;
  lng: number;
  population: number;
  rainfall_mm: number;
  water_level_m: number;
  shelters_available: number;
  shelter_capacity: number;
}

export interface AffectedLocationPayload {
  village_id: string;
  name: string;
  location_type: string;
  lat: number;
  lng: number;
  estimated_affected: number;
  vulnerable_population: number;
  flood_water_level_m: number;
  risk_level: RiskLevel;
  description: string;
}

export const api = {
  getDashboard: () => request<DashboardData>('/api/dashboard'),

  getVillages: () => request<{ villages: Village[]; count: number }>('/api/villages'),

  createVillage: (payload: VillagePayload) =>
    request<{ message: string; village: Village }>('/api/villages', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateVillage: (villageId: string, payload: Partial<VillagePayload>) =>
    request<{ message: string; village: Village }>(`/api/villages/${encodeURIComponent(villageId)}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  deleteVillage: (villageId: string) =>
    request<{ success: boolean; deleted_id: string; message: string }>(
      `/api/villages/${encodeURIComponent(villageId)}`,
      { method: 'DELETE' }
    ),

  getAffectedLocations: (villageId?: string) =>
    request<{ affected_locations: AffectedLocation[]; count: number }>(
      villageId
        ? `/api/affected-locations?village_id=${encodeURIComponent(villageId)}`
        : '/api/affected-locations'
    ),

  createAffectedLocation: (payload: AffectedLocationPayload) =>
    request<{ message: string; affected_location: AffectedLocation }>('/api/affected-locations', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateAffectedLocation: (locationId: string, payload: Partial<AffectedLocationPayload>) =>
    request<{ message: string; affected_location: AffectedLocation }>(
      `/api/affected-locations/${encodeURIComponent(locationId)}`,
      {
        method: 'PUT',
        body: JSON.stringify(payload),
      }
    ),

  deleteAffectedLocation: (locationId: string) =>
    request<{ success: boolean; deleted_id: string; message: string }>(
      `/api/affected-locations/${encodeURIComponent(locationId)}`,
      { method: 'DELETE' }
    ),

  getMapData: () => request<MapDataResponse>('/api/map-data'),

  predictFlood: (payload: {
    village_id?: string | null;
    rainfall_mm: number;
    water_level_m: number;
    river_rise_rate_mh: number;
    soil_moisture_pct: number;
    historical_flood_index: number;
  }) =>
    request<FloodPredictionResult>('/api/predict-flood', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  simulateNodeFailure: (node_id: string, reason: string) =>
    request<{ message: string }>('/api/nodes/simulate-failure', {
      method: 'POST',
      body: JSON.stringify({ node_id, reason }),
    }),

  recoverNode: (node_id: string) =>
    request<{ message: string }>('/api/nodes/recover', {
      method: 'POST',
      body: JSON.stringify({ node_id }),
    }),

  getRoutes: (origin_id: string, destination_id: string, algorithm: 'astar' | 'dijkstra') =>
    request<SafeRouteResponse>(
      `/api/routes?origin_id=${encodeURIComponent(origin_id)}&destination_id=${encodeURIComponent(
        destination_id
      )}&algorithm=${encodeURIComponent(algorithm)}`
    ),

  getTrustScores: () => request<TrustScoresResponse>('/api/trust-scores'),

  injectTrustConflict: (payload: {
    node_id: string;
    injected_rainfall_mm?: number;
    injected_water_level_m?: number;
  }) =>
    request<TrustScoresResponse>('/api/trust-scores/inject-conflict', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  acknowledgeAlert: (alertId: number) =>
    request<{ success: boolean }>(`/api/alerts/${alertId}/acknowledge`, {
      method: 'POST',
    }),

  updateSimulation: (payload: {
    internet_connected?: boolean;
    preset?: 'andhra_default' | 'extreme_cyclone' | 'normal_monsoon';
    villages?: {
      village_id: string;
      rainfall_mm?: number;
      water_level_m?: number;
      soil_moisture_pct?: number;
      shelters_available?: number;
    }[];
    clear_anomaly?: boolean;
  }) =>
    request<DashboardData>('/api/simulation/update', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  syncOfflineData: () =>
    request<SyncResponse>('/api/sync', {
      method: 'POST',
    }),
};
