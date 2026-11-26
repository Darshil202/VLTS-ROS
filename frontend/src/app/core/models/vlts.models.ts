export type PermissionAction = 'read' | 'create' | 'update' | 'delete';
export type PermissionsMap = Record<string, PermissionAction[]>;

export type RoleSlug =
  | 'admin'
  | 'planner'
  | 'monitoring_officer'
  | 'godown_manager'
  | 'fci_personnel'
  | 'transporter';

export type GodownType = 'FCI' | 'GSCSCL';
export type ActiveStatus = 'active' | 'inactive';
export type TripStatus = 'ongoing' | 'completed' | 'cancelled';
export type DataSource = 'real' | 'synthetic';
export type Commodity = 'rice' | 'wheat';
export type StopType = 'rest' | 'loading' | 'breakdown' | 'unknown';
export type GeofenceEventType = 'enter' | 'exit' | 'trip_start' | 'trip_end';
export type RouteType = 'historical' | 'recommended' | 'alternative';
export type RoadType = 'NH' | 'SH' | 'district' | 'village';
export type RoadCondition = 'good' | 'fair' | 'poor';
export type WeatherCondition = 'clear' | 'rain' | 'fog' | 'heat';
export type ModelRunStatus = 'running' | 'success' | 'failed';

export interface GeoJsonObject {
  type: string;
  coordinates?: unknown;
  geometries?: unknown[];
  geometry?: GeoJsonObject;
  features?: unknown[];
  properties?: Record<string, unknown>;
}

export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  page_size: number;
  pages: number;
}

export interface ApiMessage {
  detail: string;
}

export interface User {
  id: number;
  name: string;
  email: string;
  phone: string | null;
  role: RoleSlug;
  role_id: number;
  godown_id: number | null;
  transporter_id: number | null;
  is_active: boolean;
  is_deleted: boolean;
  last_login: string | null;
  created_at: string;
  updated_at: string;
}

export interface UserCreate {
  name: string;
  email: string;
  phone?: string | null;
  password: string;
  role_id: number;
  godown_id?: number | null;
  transporter_id?: number | null;
  is_active?: boolean;
}

export interface UserUpdate {
  name?: string | null;
  email?: string | null;
  phone?: string | null;
  role_id?: number | null;
  godown_id?: number | null;
  transporter_id?: number | null;
  is_active?: boolean | null;
}

export interface TokenResponse {
  access_token: string;
  refresh_token: string;
  token_type: string;
  expires_in: number;
  user: User;
}

export interface MeResponse {
  user: User;
  permissions: PermissionsMap;
}

export interface Role {
  id: number;
  name: RoleSlug;
  description: string | null;
  created_at: string;
  updated_at: string;
}

export interface UserSession {
  id: number;
  created_at: string;
  expires_at: string;
  revoked: boolean;
}

export interface AuditLog {
  id: number;
  user_id: number | null;
  action: string;
  entity: string | null;
  entity_id: number | null;
  timestamp: string;
  ip: string | null;
}

export interface Godown {
  id: number;
  code: string;
  name: string;
  type: GodownType;
  status: ActiveStatus;
  address: string | null;
  taluka: string | null;
  district: string | null;
  state: string | null;
  pincode: string | null;
  latitude: number;
  longitude: number;
  geofence_geojson: GeoJsonObject | null;
  geofence_radius_m: number | null;
  storage_capacity_mt: number | null;
  loading_bays: number | null;
  commodities: string | null;
  opening_time: string | null;
  closing_time: string | null;
  weekly_off: string | null;
  avg_loading_time_min: number | null;
  manager_name: string | null;
  manager_phone: string | null;
  manager_email: string | null;
  nearest_highway: string | null;
  truck_restrictions: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
  is_deleted: boolean;
}

export type GodownCreate = Omit<Godown, 'id' | 'created_at' | 'updated_at' | 'is_deleted'>;

export interface OdPair {
  id: number;
  origin_godown_id: number;
  destination_godown_id: number;
  standard_distance_km: number | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  is_deleted: boolean;
}

export interface OdPairCreate {
  origin_godown_id: number;
  destination_godown_id: number;
  standard_distance_km?: number | null;
  is_active?: boolean;
}

export interface Transporter {
  id: number;
  name: string;
  contact_phone: string | null;
  contact_email: string | null;
  status: ActiveStatus;
  created_at: string;
  updated_at: string;
  is_deleted: boolean;
}

export interface TransporterCreate {
  name: string;
  contact_phone?: string | null;
  contact_email?: string | null;
  status?: ActiveStatus;
}

export interface Vehicle {
  id: number;
  registration_no: string;
  transporter_id: number;
  vehicle_type: string | null;
  capacity_tonnes: number | null;
  axles: number | null;
  gps_device_id: string | null;
  created_at: string;
  updated_at: string;
  is_deleted: boolean;
}

export interface VehicleCreate {
  registration_no: string;
  transporter_id: number;
  vehicle_type?: string | null;
  capacity_tonnes?: number | null;
  axles?: number | null;
  gps_device_id?: string | null;
}

export interface Trip {
  id: number;
  vehicle_id: number;
  origin_godown_id: number;
  destination_godown_id: number;
  od_pair_id: number;
  start_time: string | null;
  end_time: string | null;
  status: TripStatus;
  commodity: Commodity | null;
  load_tonnes: number | null;
  verified_weight: number | null;
  epod_time: string | null;
  data_source: DataSource;
  created_at: string;
  updated_at: string;
  is_deleted: boolean;
}

export interface TripCreate {
  vehicle_id: number;
  origin_godown_id: number;
  destination_godown_id: number;
  od_pair_id?: number | null;
  start_time?: string | null;
  end_time?: string | null;
  status?: TripStatus;
  commodity?: Commodity | null;
  load_tonnes?: number | null;
  verified_weight?: number | null;
  epod_time?: string | null;
  data_source: DataSource;
}

export interface TripLifecycleUpdate {
  end_time?: string | null;
  status?: TripStatus;
  verified_weight?: number | null;
  epod_time?: string | null;
}

export interface TrackPoint {
  t: string;
  lat: number;
  lon: number;
  speed: number | null;
  stopped: boolean;
}

export interface TripTrack {
  trip_id: number;
  count: number;
  truncated: boolean;
  points: TrackPoint[];
}

export interface TripStop {
  id: number;
  trip_id: number;
  start_time: string | null;
  end_time: string | null;
  duration_min: number | null;
  lat: number | null;
  lon: number | null;
  stop_type: StopType;
  created_at: string;
  updated_at: string;
}

export interface GeofenceEventRow {
  id: number;
  trip_id: number;
  godown_id: number;
  event: GeofenceEventType;
  timestamp: string;
  created_at: string;
  updated_at: string;
}

export interface Route {
  id: number;
  od_pair_id: number;
  name: string | null;
  type: RouteType;
  geometry_geojson: GeoJsonObject | null;
  distance_km: number | null;
  is_preferred: boolean;
  version: number;
  source_run_id: number | null;
  created_at: string;
  updated_at: string;
  is_deleted: boolean;
}

export interface RouteSegment {
  id: number;
  route_id: number;
  sequence: number;
  road_name: string | null;
  road_type: RoadType | null;
  surface: string | null;
  condition: RoadCondition | null;
  lanes: number | null;
  length_km: number | null;
  toll_flag: boolean;
  risk_score: number | null;
  created_at: string;
  updated_at: string;
}

export interface RouteStat {
  id: number;
  route_id: number;
  period_start: string;
  period_end: string;
  trip_count: number | null;
  avg_speed: number | null;
  avg_duration_min: number | null;
  std_duration_min: number | null;
  avg_distance_km: number | null;
  avg_stops: number | null;
  stops_per_day: number | null;
  avg_delay_min: number | null;
  avg_deviation_pct: number | null;
  efficiency: number | null;
  reliability_score: number | null;
  created_at: string;
  updated_at: string;
}

export interface Toll {
  id: number;
  name: string;
  latitude: number | null;
  longitude: number | null;
  cost_by_vehicle_type: Record<string, number> | null;
  created_at: string;
  updated_at: string;
  is_deleted: boolean;
}

export interface Recommendation {
  id: number;
  od_pair_id: number;
  requested_by: number | null;
  requested_at: string;
  vehicle_type: string | null;
  recommended_route_id: number | null;
  predicted_distance_km: number | null;
  predicted_duration_min: number | null;
  alternatives_json: Record<string, unknown>[] | null;
  explanation_text: string | null;
  latency_ms: number | null;
  model_run_id: number | null;
  created_at: string;
  updated_at: string;
  is_deleted: boolean;
}

export interface RecommendationCreate {
  od_pair_id: number;
  vehicle_type?: string | null;
  recommended_route_id?: number | null;
  predicted_distance_km?: number | null;
  predicted_duration_min?: number | null;
  alternatives_json?: Record<string, unknown>[] | null;
  explanation_text?: string | null;
  latency_ms?: number | null;
  model_run_id?: number | null;
}

export interface TripAnalysis {
  id: number;
  trip_id: number;
  recommendation_id: number | null;
  actual_distance_km: number | null;
  recommended_distance_km: number | null;
  actual_duration_min: number | null;
  extra_km: number | null;
  extra_time_min: number | null;
  overlap_pct: number | null;
  deviation_pct: number | null;
  efficiency: number | null;
  anomaly_flag: boolean;
  anomaly_reason: string | null;
  deviation_reason: string | null;
  created_at: string;
  updated_at: string;
  is_deleted: boolean;
}

export interface DeviationSegment {
  id: number;
  trip_analysis_id: number;
  geometry_geojson: GeoJsonObject | null;
  length_km: number | null;
  created_at: string;
  updated_at: string;
}

export interface ModelRun {
  id: number;
  version: string;
  trained_at: string | null;
  data_from: string | null;
  data_to: string | null;
  train_count: number | null;
  metrics_json: Record<string, unknown> | null;
  status: ModelRunStatus;
  artifact_path: string | null;
  created_at: string;
  updated_at: string;
  is_deleted: boolean;
}

export interface PerformanceMetric {
  id: number;
  period_start: string;
  period_end: string;
  od_pair_id: number | null;
  baseline_avg_distance_km: number | null;
  recommended_avg_distance_km: number | null;
  baseline_avg_duration_min: number | null;
  recommended_avg_duration_min: number | null;
  deviation_reduction_pct: number | null;
  efficiency_gain_pct: number | null;
  accuracy: number | null;
  avg_latency_ms: number | null;
  model_run_id: number | null;
  created_at: string;
  updated_at: string;
}

export interface PlannedRouteOption {
  label: string;
  best: boolean;
  minutes: number;
  km: number;
  score: number;
  main_roads: string[];
  geometry: GeoJsonObject;
}

export interface RoutePlannerResponse {
  from: string;
  to: string;
  routes: PlannedRouteOption[];
  brief: string | null;
}

export type EnumMap = Record<string, string[]>;
