from datetime import date, datetime
from typing import Any, Optional

from sqlalchemy import Boolean, CheckConstraint, Date, Float, ForeignKey, Integer, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from vlts.core.enums import RoadCondition, RoadType, RouteType, WeatherCondition, check_in
from vlts.db.base import Base, IdMixin, SoftDeleteMixin, TimestampMixin
from vlts.db.types import JSONText, UTCDateTime


class Route(IdMixin, TimestampMixin, SoftDeleteMixin, Base):
    __tablename__ = "routes"
    od_pair_id: Mapped[int] = mapped_column(ForeignKey("od_pairs.id"), nullable=False, index=True)
    name: Mapped[Optional[str]] = mapped_column(String(150))
    type: Mapped[str] = mapped_column(String(12), nullable=False)
    geometry_geojson: Mapped[Optional[Any]] = mapped_column(JSONText)
    distance_km: Mapped[Optional[float]] = mapped_column(Float)
    is_preferred: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    version: Mapped[int] = mapped_column(Integer, default=1, nullable=False)
    source_run_id: Mapped[Optional[int]] = mapped_column(ForeignKey("model_runs.id"))

    __table_args__ = (check_in("type", RouteType, "routes"),)


class RouteStat(IdMixin, TimestampMixin, Base):
    __tablename__ = "route_stats"
    route_id: Mapped[int] = mapped_column(ForeignKey("routes.id", ondelete="CASCADE"), nullable=False, index=True)
    period_start: Mapped[date] = mapped_column(Date, nullable=False)
    period_end: Mapped[date] = mapped_column(Date, nullable=False)
    trip_count: Mapped[Optional[int]] = mapped_column(Integer)
    avg_speed: Mapped[Optional[float]] = mapped_column(Float)
    avg_duration_min: Mapped[Optional[float]] = mapped_column(Float)
    std_duration_min: Mapped[Optional[float]] = mapped_column(Float)
    avg_distance_km: Mapped[Optional[float]] = mapped_column(Float)
    avg_stops: Mapped[Optional[float]] = mapped_column(Float)
    stops_per_day: Mapped[Optional[float]] = mapped_column(Float)
    avg_delay_min: Mapped[Optional[float]] = mapped_column(Float)
    avg_deviation_pct: Mapped[Optional[float]] = mapped_column(Float)
    efficiency: Mapped[Optional[float]] = mapped_column(Float)
    reliability_score: Mapped[Optional[float]] = mapped_column(Float)

    __table_args__ = (
        UniqueConstraint("route_id", "period_start", "period_end", name="uq_route_stats_period"),
        CheckConstraint("period_end >= period_start", name="ck_route_stats_period"),
    )


class RouteSegment(IdMixin, TimestampMixin, Base):
    __tablename__ = "route_segments"
    route_id: Mapped[int] = mapped_column(ForeignKey("routes.id", ondelete="CASCADE"), nullable=False, index=True)
    sequence: Mapped[int] = mapped_column(Integer, nullable=False)
    road_name: Mapped[Optional[str]] = mapped_column(String(150))
    road_type: Mapped[Optional[str]] = mapped_column(String(10))
    surface: Mapped[Optional[str]] = mapped_column(String(30))
    condition: Mapped[Optional[str]] = mapped_column(String(10))
    lanes: Mapped[Optional[int]] = mapped_column(Integer)
    length_km: Mapped[Optional[float]] = mapped_column(Float)
    toll_flag: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    risk_score: Mapped[Optional[float]] = mapped_column(Float)

    __table_args__ = (
        UniqueConstraint("route_id", "sequence", name="uq_route_segments_seq"),
        check_in("road_type", RoadType, "route_segments"),
        check_in("condition", RoadCondition, "route_segments"),
    )


class RouteWeatherStat(IdMixin, TimestampMixin, Base):
    __tablename__ = "route_weather_stats"
    route_id: Mapped[int] = mapped_column(ForeignKey("routes.id", ondelete="CASCADE"), nullable=False, index=True)
    weather_condition: Mapped[str] = mapped_column(String(10), nullable=False)
    trip_count: Mapped[Optional[int]] = mapped_column(Integer)
    avg_speed: Mapped[Optional[float]] = mapped_column(Float)
    avg_duration_min: Mapped[Optional[float]] = mapped_column(Float)
    avg_delay_min: Mapped[Optional[float]] = mapped_column(Float)
    avg_stops: Mapped[Optional[float]] = mapped_column(Float)
    summary_text: Mapped[Optional[str]] = mapped_column(Text)

    __table_args__ = (
        UniqueConstraint("route_id", "weather_condition", name="uq_route_weather"),
        check_in("weather_condition", WeatherCondition, "route_weather_stats"),
    )


class RouteTimeStat(IdMixin, TimestampMixin, Base):
    __tablename__ = "route_time_stats"
    route_id: Mapped[int] = mapped_column(ForeignKey("routes.id", ondelete="CASCADE"), nullable=False, index=True)
    hour_of_day: Mapped[int] = mapped_column(Integer, nullable=False)
    day_of_week: Mapped[int] = mapped_column(Integer, nullable=False)
    avg_speed: Mapped[Optional[float]] = mapped_column(Float)
    avg_duration_min: Mapped[Optional[float]] = mapped_column(Float)
    traffic_index: Mapped[Optional[float]] = mapped_column(Float)

    __table_args__ = (
        UniqueConstraint("route_id", "hour_of_day", "day_of_week", name="uq_route_time"),
        CheckConstraint("hour_of_day BETWEEN 0 AND 23", name="ck_route_time_hour"),
        CheckConstraint("day_of_week BETWEEN 0 AND 6", name="ck_route_time_dow"),
    )


class Toll(IdMixin, TimestampMixin, SoftDeleteMixin, Base):
    __tablename__ = "tolls"
    name: Mapped[str] = mapped_column(String(150), nullable=False)
    latitude: Mapped[Optional[float]] = mapped_column(Float)
    longitude: Mapped[Optional[float]] = mapped_column(Float)
    cost_by_vehicle_type: Mapped[Optional[Any]] = mapped_column(JSONText)


class RouteToll(IdMixin, TimestampMixin, Base):
    """The schema doc lists no id here; a surrogate id is used so it behaves like every other table."""
    __tablename__ = "route_tolls"
    route_id: Mapped[int] = mapped_column(ForeignKey("routes.id", ondelete="CASCADE"), nullable=False, index=True)
    toll_id: Mapped[int] = mapped_column(ForeignKey("tolls.id"), nullable=False)
    sequence: Mapped[Optional[int]] = mapped_column(Integer)

    __table_args__ = (UniqueConstraint("route_id", "toll_id", name="uq_route_tolls"),)


class RouteReport(IdMixin, TimestampMixin, SoftDeleteMixin, Base):
    __tablename__ = "route_reports"
    route_id: Mapped[int] = mapped_column(ForeignKey("routes.id", ondelete="CASCADE"), nullable=False, index=True)
    report_text: Mapped[str] = mapped_column(Text, nullable=False)
    model_name: Mapped[Optional[str]] = mapped_column(String(80))
    generated_at: Mapped[Optional[datetime]] = mapped_column(UTCDateTime)
    source_run_id: Mapped[Optional[int]] = mapped_column(ForeignKey("model_runs.id"))
