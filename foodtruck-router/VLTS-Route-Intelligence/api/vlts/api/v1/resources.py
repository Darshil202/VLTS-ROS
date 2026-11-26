"""
The registry: ONE entry per table -> full CRUD router. To add a table later, add a model, schemas and an entry here.
"""
from vlts.api import hooks
from vlts.api.crud import Resource, build_crud_router
from vlts.models import (
    AuditLog, DeviationSegment, Godown, GeofenceEventRow, GpsPoint, ModelRun, OdPair, PerformanceMetric,
    Recommendation, Role, Route, RouteReport, RouteSegment, RouteStat, RouteTimeStat, RouteToll,
    RouteWeatherStat, Toll, Transporter, Trip, TripAnalysis, TripStop, User, Vehicle, WeatherObservation,
)
from vlts.schemas import analytics as A, auth as AU, reference as R, routes as RT, trips as T
from vlts.services import scoping as S

RESOURCES: list[Resource] = [
    # ---- users, roles, audit ----
    Resource("users", "/users", "Users", User, AU.UserRead, AU.UserCreate, AU.UserUpdate, singular="user",
             filter_fields=("role_id", "godown_id", "transporter_id", "is_active"), search_fields=("name", "email"),
             before_create=hooks.user_before_create, before_update=hooks.user_before_update,
             before_delete=hooks.user_before_delete),
    Resource("roles", "/roles", "Roles", Role, AU.RoleRead, None, AU.RoleUpdate, singular="role", allow_delete=False,
             default_sort="id"),
    Resource("audit_logs", "/audit-logs", "Audit log", AuditLog, AU.AuditLogRead, singular="audit_log",
             allow_delete=False, audit=False, filter_fields=("user_id", "action", "entity", "entity_id"),
             range_fields=("timestamp",), default_sort="-timestamp"),
    # ---- reference data ----
    Resource("godowns", "/godowns", "Godowns", Godown, R.GodownRead, R.GodownCreate, R.GodownUpdate, singular="godown",
             scope=S.scope_godowns, filter_fields=("type", "status", "district", "state"),
             search_fields=("code", "name", "district", "taluka")),
    Resource("od_pairs", "/od-pairs", "OD pairs", OdPair, R.OdPairRead, R.OdPairCreate, R.OdPairUpdate,
             singular="od_pair", scope=S.scope_od_pairs,
             filter_fields=("origin_godown_id", "destination_godown_id", "is_active"),
             before_create=hooks.od_pair_before_create, before_update=hooks.od_pair_before_update),
    Resource("transporters", "/transporters", "Transporters", Transporter, R.TransporterRead, R.TransporterCreate,
             R.TransporterUpdate, singular="transporter", scope=S.scope_transporters, filter_fields=("status",),
             search_fields=("name",)),
    Resource("vehicles", "/vehicles", "Vehicles", Vehicle, R.VehicleRead, R.VehicleCreate, R.VehicleUpdate,
             singular="vehicle", scope=S.scope_vehicles, filter_fields=("transporter_id", "vehicle_type"),
             search_fields=("registration_no", "gps_device_id"),
             before_create=hooks.vehicle_before_create, before_update=hooks.vehicle_before_update),
    # ---- raw data ----
    Resource("trips", "/trips", "Trips", Trip, T.TripRead, T.TripCreate, T.TripLifecycleUpdate, singular="trip",
             scope=S.scope_trips,
             filter_fields=("vehicle_id", "origin_godown_id", "destination_godown_id", "od_pair_id", "status",
                            "commodity", "data_source"),
             range_fields=("start_time",), default_sort="-start_time",
             before_create=hooks.trip_before_create, before_update=hooks.trip_before_update),
    Resource("gps_points", "/gps-points", "GPS points", GpsPoint, T.GpsPointRead, T.GpsPointCreate, None,
             singular="gps_point", scope=S.scope_by_trip(GpsPoint), audit=False,
             filter_fields=("trip_id", "is_outlier", "is_stopped"), range_fields=("timestamp",),
             default_sort="timestamp", before_create=hooks.needs_trip),
    Resource("trip_stops", "/trip-stops", "Trip stops", TripStop, T.TripStopRead, T.TripStopCreate, T.TripStopUpdate,
             singular="trip_stop", scope=S.scope_by_trip(TripStop), filter_fields=("trip_id", "stop_type"),
             default_sort="start_time", before_create=hooks.trip_stop_before_create,
             before_update=hooks.trip_stop_before_update),
    Resource("geofence_events", "/geofence-events", "Geofence events", GeofenceEventRow, T.GeofenceEventRead,
             T.GeofenceEventCreate, T.GeofenceEventUpdate, singular="geofence_event",
             scope=S.scope_by_trip(GeofenceEventRow), filter_fields=("trip_id", "godown_id", "event"),
             range_fields=("timestamp",), default_sort="timestamp", before_create=hooks.geofence_before_create,
             before_update=hooks.geofence_before_update),
    # ---- derived route data ----
    Resource("routes", "/routes", "Routes", Route, RT.RouteRead, RT.RouteCreate, RT.RouteUpdate, singular="route",
             filter_fields=("od_pair_id", "type", "is_preferred", "version", "source_run_id"), search_fields=("name",)),
    Resource("route_stats", "/route-stats", "Route statistics", RouteStat, RT.RouteStatRead, RT.RouteStatCreate,
             RT.RouteStatUpdate, singular="route_stat", filter_fields=("route_id",), default_sort="-period_start"),
    Resource("route_segments", "/route-segments", "Route segments", RouteSegment, RT.RouteSegmentRead,
             RT.RouteSegmentCreate, RT.RouteSegmentUpdate, singular="route_segment",
             filter_fields=("route_id", "road_type", "condition"), default_sort="sequence"),
    Resource("route_weather_stats", "/route-weather-stats", "Route weather statistics", RouteWeatherStat,
             RT.RouteWeatherStatRead, RT.RouteWeatherStatCreate, RT.RouteWeatherStatUpdate,
             singular="route_weather_stat", filter_fields=("route_id", "weather_condition")),
    Resource("route_time_stats", "/route-time-stats", "Route time statistics", RouteTimeStat, RT.RouteTimeStatRead,
             RT.RouteTimeStatCreate, RT.RouteTimeStatUpdate, singular="route_time_stat",
             filter_fields=("route_id", "hour_of_day", "day_of_week"), default_sort="day_of_week"),
    Resource("tolls", "/tolls", "Tolls", Toll, RT.TollRead, RT.TollCreate, RT.TollUpdate, singular="toll",
             search_fields=("name",)),
    Resource("route_tolls", "/route-tolls", "Route tolls", RouteToll, RT.RouteTollRead, RT.RouteTollCreate,
             RT.RouteTollUpdate, singular="route_toll", filter_fields=("route_id", "toll_id"), default_sort="sequence"),
    Resource("route_reports", "/route-reports", "Route reports", RouteReport, RT.RouteReportRead, RT.RouteReportCreate,
             RT.RouteReportUpdate, singular="route_report", filter_fields=("route_id",), default_sort="-generated_at"),
    # ---- recommendations, analysis, models ----
    Resource("recommendations", "/recommendations", "Recommendations", Recommendation, A.RecommendationRead,
             A.RecommendationCreate, A.RecommendationUpdate, singular="recommendation",
             filter_fields=("od_pair_id", "requested_by", "vehicle_type", "recommended_route_id", "model_run_id"),
             range_fields=("requested_at",), default_sort="-requested_at",
             before_create=hooks.recommendation_before_create),
    Resource("trip_analysis", "/trip-analysis", "Trip analysis", TripAnalysis, A.TripAnalysisRead, A.TripAnalysisCreate,
             A.TripAnalysisUpdate, singular="trip_analysis", filter_fields=("trip_id", "recommendation_id", "anomaly_flag")),
    Resource("deviation_segments", "/deviation-segments", "Deviation segments", DeviationSegment,
             A.DeviationSegmentRead, A.DeviationSegmentCreate, A.DeviationSegmentUpdate, singular="deviation_segment",
             filter_fields=("trip_analysis_id",)),
    Resource("model_runs", "/model-runs", "Model runs", ModelRun, A.ModelRunRead, A.ModelRunCreate, A.ModelRunUpdate,
             singular="model_run", filter_fields=("status", "version"), default_sort="-id",
             create_audit_action="trigger_retraining", before_create=hooks.model_run_before_create),
    Resource("performance_metrics", "/performance-metrics", "Performance metrics", PerformanceMetric,
             A.PerformanceMetricRead, A.PerformanceMetricCreate, A.PerformanceMetricUpdate, singular="performance_metric",
             filter_fields=("od_pair_id", "model_run_id"), default_sort="-period_start"),
    Resource("weather_observations", "/weather-observations", "Weather observations", WeatherObservation,
             A.WeatherObservationRead, A.WeatherObservationCreate, A.WeatherObservationUpdate,
             singular="weather_observation", filter_fields=("condition",), range_fields=("timestamp",),
             default_sort="-timestamp"),
]


def build_routers():
    return [build_crud_router(r) for r in RESOURCES]
