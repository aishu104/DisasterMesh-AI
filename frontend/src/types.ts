export type RiskLevel = 'Low' | 'Moderate' | 'High' | 'Critical';
export type PriorityLevel = 'Low' | 'Medium' | 'High' | 'Critical';
export type NodeStatus = 'active' | 'failed' | 'degraded';

export interface Village {
  id: string;
  name: string;
  district: string;
  state: string;
  population: number;
  vulnerable_population: number;
  shelters_available: number;
  shelter_capacity: number;
  lat: number;
  lng: number;
  rainfall_mm: number;
  water_level_m: number;
  river_rise_rate_mh: number;
  soil_moisture_pct: number;
  historical_flood_index: number;
  risk_level: RiskLevel;
  risk_score: number;
  confidence: number;
  affected_people: number;
  sync_status?: 'synced' | 'pending_sync';
  affected_locations_count?: number;
  updated_at: string;
}

export interface AffectedLocation {
  id: string;
  village_id: string;
  village_name?: string;
  name: string;
  location_type: string;
  lat: number;
  lng: number;
  estimated_affected: number;
  vulnerable_population: number;
  flood_water_level_m: number;
  risk_level: RiskLevel;
  description: string;
  sync_status: 'synced' | 'pending_sync';
  created_at: string;
  updated_at: string;
}

export interface Shelter {
  id: string;
  name: string;
  village_id: string | null;
  lat: number;
  lng: number;
  elevation_m: number;
  capacity: number;
  status: string;
  updated_at: string;
}

export interface NodeCommItem {
  direction: 'IN' | 'OUT';
  peer: string;
  type: string;
  summary: string;
  accepted: boolean;
  timestamp: string;
}

export interface VirtualNode {
  id: string;
  name: string;
  role: string;
  status: NodeStatus;
  trust_score: number;
  processing_logic: string;
  last_input: Record<string, unknown>;
  last_output: Record<string, unknown>;
  communication_history: NodeCommItem[];
  failure_count: number;
  updated_at: string;
}

export interface NodeMessage {
  id: number;
  from_node: string;
  to_node: string;
  message_type: string;
  summary: string;
  payload: Record<string, unknown>;
  accepted: boolean;
  reason: string;
  timestamp: string;
}

export interface DisasterAlert {
  id: number;
  village_id: string;
  village_name: string;
  severity: RiskLevel;
  title: string;
  message: string;
  trust_verified: boolean;
  trust_score: number;
  sync_status: 'synced' | 'pending_sync';
  acknowledged: boolean;
  created_at: string;
}

export interface RescuePriority {
  village_id: string;
  village_name: string;
  district: string;
  priority_level: PriorityLevel;
  priority_score: number;
  risk_level: RiskLevel;
  affected_people: number;
  vulnerable_population: number;
  affected_locations_count?: number;
  shelters_available: number;
  shelter_capacity: number;
  shelter_deficit: number;
  recommended_shelter_id: string;
  rationale: string;
}

export interface MapNode {
  id: string;
  name: string;
  type: 'village' | 'junction' | 'shelter' | 'affected_location';
  location_type?: string;
  village_id?: string;
  lat: number;
  lng: number;
  elevation_m: number;
  capacity?: number;
  risk_level?: RiskLevel;
}

export interface RoadEdge {
  id: string;
  u: string;
  v: string;
  road_name: string;
  distance_km: number;
  status: 'safe' | 'caution' | 'flooded';
  road_risk: string;
  effective_weight: number;
  ref_water_level_m: number;
  coordinates: [number, number][];
}

export interface PathSegment {
  from: string;
  to: string;
  road_name: string;
  distance_km: number;
  status: 'safe' | 'caution' | 'flooded';
  coordinates: [number, number][];
}

export interface SafeRouteResponse {
  origin: MapNode;
  destination: MapNode;
  algorithm_used: string;
  path_node_ids: string[];
  path_coordinates: [number, number][];
  path_segments: PathSegment[];
  baseline_path_ids: string[];
  detour_active: boolean;
  total_distance_km: number;
  estimated_time_min: number;
  route_risk_level: RiskLevel;
  flooded_roads_avoided: string[];
  flooded_count: number;
  caution_count: number;
  all_nodes: MapNode[];
  all_edges: RoadEdge[];
}

export interface MapDataResponse {
  villages: Village[];
  affected_locations: AffectedLocation[];
  shelters: Shelter[];
  roads: RoadEdge[];
  internet_connected: boolean;
}

export interface SimulationState {
  internet_connected: boolean;
  scenario_name: string;
  network_health_pct: number;
  previous_network_health_pct: number;
  anomaly_node_id: string | null;
  anomaly_details: Record<string, unknown>;
  last_sync_at: string | null;
  pending_sync_count: number;
  updated_at: string;
}

export interface MLModelInfo {
  algorithm: string;
  training_samples: number;
  validation_accuracy_pct: number;
  feature_importances_pct: Record<string, number>;
  data_label: string;
}

export interface DashboardData {
  kpis: {
    total_villages_monitored: number;
    total_affected_locations: number;
    current_disaster_risk: RiskLevel;
    active_virtual_nodes: number;
    failed_nodes: number;
    people_affected: number;
    available_shelters: number;
    total_shelter_capacity: number;
    active_rescue_alerts: number;
    internet_connected: boolean;
    pending_sync_count: number;
    network_health_pct: number;
  };
  villages: Village[];
  affected_locations: AffectedLocation[];
  shelters: Shelter[];
  nodes: VirtualNode[];
  alerts: DisasterAlert[];
  messages: NodeMessage[];
  rescue_priorities: RescuePriority[];
  sample_safe_route: SafeRouteResponse;
  simulation: SimulationState;
  ml_model_info: MLModelInfo;
}

export interface FloodPredictionResult {
  village_id: string | null;
  risk_level: RiskLevel;
  risk_score: number;
  confidence: number;
  probabilities: Record<string, number>;
  contributing_factors: string[];
  model_info: MLModelInfo;
  data_label: string;
}

export interface TrustEvaluation {
  node_id: string;
  village_id: string;
  accepted: boolean;
  trust_score: number;
  reason: string;
}

export interface TrustScoresResponse {
  nodes: {
    id: string;
    name: string;
    status: NodeStatus;
    trust_score: number;
    failure_count: number;
  }[];
  evaluations: TrustEvaluation[];
  anomaly_active: string | null;
}

export interface SyncResponse {
  success: boolean;
  synced_count: number;
  remaining_pending: number;
  internet_connected: boolean;
  message: string;
  synced_at: string | null;
}

export type SectionId =
  | 'overview'
  | 'village-impact'
  | 'monitoring'
  | 'prediction'
  | 'network'
  | 'digital-twin'
  | 'routes'
  | 'rescue'
  | 'trust'
  | 'alerts'
  | 'settings';
