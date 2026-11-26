"""Recommendations, trip analysis, model tracking, weather."""
from datetime import date, datetime
from typing import Any, Optional

from pydantic import BaseModel, Field

from vlts.core.enums import ModelRunStatus, WeatherCondition
from vlts.schemas.common import GeoJSON, SoftDeleted, Timestamped, make_optional


class RecommendationCreate(BaseModel):
    """requested_by and requested_at are set by the server from the logged-in user."""
    od_pair_id: int
    vehicle_type: Optional[str] = Field(default=None, max_length=40)
    recommended_route_id: Optional[int] = None
    predicted_distance_km: Optional[float] = Field(default=None, ge=0)
    predicted_duration_min: Optional[float] = Field(default=None, ge=0)
    alternatives_json: Optional[list[dict[str, Any]]] = None
    explanation_text: Optional[str] = None
    latency_ms: Optional[int] = Field(default=None, ge=0)
    model_run_id: Optional[int] = None


RecommendationUpdate = make_optional(RecommendationCreate, "RecommendationUpdate")


class RecommendationRead(RecommendationCreate, Timestamped, SoftDeleted):
    requested_by: Optional[int]
    requested_at: datetime


class TripAnalysisCreate(BaseModel):
    trip_id: int
    recommendation_id: Optional[int] = None
    actual_distance_km: Optional[float] = Field(default=None, ge=0)
    recommended_distance_km: Optional[float] = Field(default=None, ge=0)
    actual_duration_min: Optional[float] = Field(default=None, ge=0)
    extra_km: Optional[float] = None
    extra_time_min: Optional[float] = None
    overlap_pct: Optional[float] = Field(default=None, ge=0, le=100)
    deviation_pct: Optional[float] = Field(default=None, ge=0, le=100)
    efficiency: Optional[float] = Field(default=None, ge=0)
    anomaly_flag: bool = False
    anomaly_reason: Optional[str] = None
    deviation_reason: Optional[str] = None


TripAnalysisUpdate = make_optional(TripAnalysisCreate, "TripAnalysisUpdate")


class TripAnalysisRead(TripAnalysisCreate, Timestamped, SoftDeleted):
    pass


class DeviationReasonUpdate(BaseModel):
    deviation_reason: Optional[str] = Field(default=None, max_length=1000)


class DeviationSegmentCreate(BaseModel):
    trip_analysis_id: int
    geometry_geojson: Optional[GeoJSON] = None
    length_km: Optional[float] = Field(default=None, ge=0)


DeviationSegmentUpdate = make_optional(DeviationSegmentCreate, "DeviationSegmentUpdate")


class DeviationSegmentRead(DeviationSegmentCreate, Timestamped):
    pass


class ModelRunCreate(BaseModel):
    version: str = Field(min_length=1, max_length=40)
    trained_at: Optional[datetime] = None
    data_from: Optional[date] = None
    data_to: Optional[date] = None
    train_count: Optional[int] = Field(default=None, ge=0)
    metrics_json: Optional[dict[str, Any]] = None
    status: ModelRunStatus = "running"
    artifact_path: Optional[str] = Field(default=None, max_length=300)


ModelRunUpdate = make_optional(ModelRunCreate, "ModelRunUpdate")


class ModelRunRead(ModelRunCreate, Timestamped, SoftDeleted):
    pass


class PerformanceMetricCreate(BaseModel):
    period_start: date
    period_end: date
    od_pair_id: Optional[int] = None  # null = overall
    baseline_avg_distance_km: Optional[float] = Field(default=None, ge=0)
    recommended_avg_distance_km: Optional[float] = Field(default=None, ge=0)
    baseline_avg_duration_min: Optional[float] = Field(default=None, ge=0)
    recommended_avg_duration_min: Optional[float] = Field(default=None, ge=0)
    deviation_reduction_pct: Optional[float] = None
    efficiency_gain_pct: Optional[float] = None
    accuracy: Optional[float] = Field(default=None, ge=0, le=1)
    avg_latency_ms: Optional[float] = Field(default=None, ge=0)
    model_run_id: Optional[int] = None


PerformanceMetricUpdate = make_optional(PerformanceMetricCreate, "PerformanceMetricUpdate")


class PerformanceMetricRead(PerformanceMetricCreate, Timestamped):
    pass


class WeatherObservationCreate(BaseModel):
    timestamp: datetime
    lat: float = Field(ge=-90, le=90)
    lon: float = Field(ge=-180, le=180)
    condition: Optional[WeatherCondition] = None
    rainfall_mm: Optional[float] = Field(default=None, ge=0)
    temperature_c: Optional[float] = Field(default=None, ge=-60, le=70)
    visibility_m: Optional[float] = Field(default=None, ge=0)


WeatherObservationUpdate = make_optional(WeatherObservationCreate, "WeatherObservationUpdate")


class WeatherObservationRead(WeatherObservationCreate, Timestamped):
    pass
