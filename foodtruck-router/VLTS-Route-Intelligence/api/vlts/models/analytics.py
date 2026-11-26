from datetime import date, datetime
from typing import Any, Optional

from sqlalchemy import Boolean, Date, Float, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from vlts.core.enums import ModelRunStatus, WeatherCondition, check_in
from vlts.db.base import Base, IdMixin, SoftDeleteMixin, TimestampMixin
from vlts.db.types import JSONText, UTCDateTime, utcnow


class ModelRun(IdMixin, TimestampMixin, SoftDeleteMixin, Base):
    __tablename__ = "model_runs"
    version: Mapped[str] = mapped_column(String(40), nullable=False)
    trained_at: Mapped[Optional[datetime]] = mapped_column(UTCDateTime)  # null while still running
    data_from: Mapped[Optional[date]] = mapped_column(Date)
    data_to: Mapped[Optional[date]] = mapped_column(Date)
    train_count: Mapped[Optional[int]] = mapped_column(Integer)
    metrics_json: Mapped[Optional[Any]] = mapped_column(JSONText)
    status: Mapped[str] = mapped_column(String(10), nullable=False, default="running")
    artifact_path: Mapped[Optional[str]] = mapped_column(String(300))

    __table_args__ = (check_in("status", ModelRunStatus, "model_runs"),)


class Recommendation(IdMixin, TimestampMixin, SoftDeleteMixin, Base):
    __tablename__ = "recommendations"
    od_pair_id: Mapped[int] = mapped_column(ForeignKey("od_pairs.id"), nullable=False, index=True)
    requested_by: Mapped[Optional[int]] = mapped_column(ForeignKey("users.id"))
    requested_at: Mapped[datetime] = mapped_column(UTCDateTime, default=utcnow, nullable=False)
    vehicle_type: Mapped[Optional[str]] = mapped_column(String(40))
    recommended_route_id: Mapped[Optional[int]] = mapped_column(ForeignKey("routes.id"))
    predicted_distance_km: Mapped[Optional[float]] = mapped_column(Float)
    predicted_duration_min: Mapped[Optional[float]] = mapped_column(Float)
    alternatives_json: Mapped[Optional[Any]] = mapped_column(JSONText)
    explanation_text: Mapped[Optional[str]] = mapped_column(Text)
    latency_ms: Mapped[Optional[int]] = mapped_column(Integer)
    model_run_id: Mapped[Optional[int]] = mapped_column(ForeignKey("model_runs.id"))


class TripAnalysis(IdMixin, TimestampMixin, SoftDeleteMixin, Base):
    __tablename__ = "trip_analysis"
    trip_id: Mapped[int] = mapped_column(ForeignKey("trips.id"), nullable=False, index=True)
    recommendation_id: Mapped[Optional[int]] = mapped_column(ForeignKey("recommendations.id"))
    actual_distance_km: Mapped[Optional[float]] = mapped_column(Float)
    recommended_distance_km: Mapped[Optional[float]] = mapped_column(Float)
    actual_duration_min: Mapped[Optional[float]] = mapped_column(Float)
    extra_km: Mapped[Optional[float]] = mapped_column(Float)
    extra_time_min: Mapped[Optional[float]] = mapped_column(Float)
    overlap_pct: Mapped[Optional[float]] = mapped_column(Float)
    deviation_pct: Mapped[Optional[float]] = mapped_column(Float)
    efficiency: Mapped[Optional[float]] = mapped_column(Float)
    anomaly_flag: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    anomaly_reason: Mapped[Optional[str]] = mapped_column(Text)
    deviation_reason: Mapped[Optional[str]] = mapped_column(Text)


class DeviationSegment(IdMixin, TimestampMixin, Base):
    __tablename__ = "deviation_segments"
    trip_analysis_id: Mapped[int] = mapped_column(
        ForeignKey("trip_analysis.id", ondelete="CASCADE"), nullable=False, index=True
    )
    geometry_geojson: Mapped[Optional[Any]] = mapped_column(JSONText)
    length_km: Mapped[Optional[float]] = mapped_column(Float)


class PerformanceMetric(IdMixin, TimestampMixin, Base):
    __tablename__ = "performance_metrics"
    period_start: Mapped[date] = mapped_column(Date, nullable=False)
    period_end: Mapped[date] = mapped_column(Date, nullable=False)
    od_pair_id: Mapped[Optional[int]] = mapped_column(ForeignKey("od_pairs.id"))  # null = overall
    baseline_avg_distance_km: Mapped[Optional[float]] = mapped_column(Float)
    recommended_avg_distance_km: Mapped[Optional[float]] = mapped_column(Float)
    baseline_avg_duration_min: Mapped[Optional[float]] = mapped_column(Float)
    recommended_avg_duration_min: Mapped[Optional[float]] = mapped_column(Float)
    deviation_reduction_pct: Mapped[Optional[float]] = mapped_column(Float)
    efficiency_gain_pct: Mapped[Optional[float]] = mapped_column(Float)
    accuracy: Mapped[Optional[float]] = mapped_column(Float)
    avg_latency_ms: Mapped[Optional[float]] = mapped_column(Float)
    model_run_id: Mapped[Optional[int]] = mapped_column(ForeignKey("model_runs.id"))


class WeatherObservation(IdMixin, TimestampMixin, Base):
    __tablename__ = "weather_observations"
    timestamp: Mapped[datetime] = mapped_column(UTCDateTime, nullable=False, index=True)
    lat: Mapped[float] = mapped_column(Float, nullable=False)
    lon: Mapped[float] = mapped_column(Float, nullable=False)
    condition: Mapped[Optional[str]] = mapped_column(String(10))
    rainfall_mm: Mapped[Optional[float]] = mapped_column(Float)
    temperature_c: Mapped[Optional[float]] = mapped_column(Float)
    visibility_m: Mapped[Optional[float]] = mapped_column(Float)

    __table_args__ = (check_in("condition", WeatherCondition, "weather_observations"),)
