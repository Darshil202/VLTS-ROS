"""Derived route data, tolls and reports."""
from datetime import date, datetime
from typing import Optional

from pydantic import BaseModel, Field

from vlts.core.enums import RoadCondition, RoadType, RouteType, WeatherCondition
from vlts.schemas.common import GeoJSON, SoftDeleted, Timestamped, make_optional


class RouteCreate(BaseModel):
    od_pair_id: int
    name: Optional[str] = Field(default=None, max_length=150)
    type: RouteType
    geometry_geojson: Optional[GeoJSON] = None
    distance_km: Optional[float] = Field(default=None, ge=0)
    is_preferred: bool = False
    version: int = Field(default=1, ge=1)
    source_run_id: Optional[int] = None


RouteUpdate = make_optional(RouteCreate, "RouteUpdate")


class RouteRead(RouteCreate, Timestamped, SoftDeleted):
    pass


class RouteStatCreate(BaseModel):
    route_id: int
    period_start: date
    period_end: date
    trip_count: Optional[int] = Field(default=None, ge=0)
    avg_speed: Optional[float] = Field(default=None, ge=0)
    avg_duration_min: Optional[float] = Field(default=None, ge=0)
    std_duration_min: Optional[float] = Field(default=None, ge=0)
    avg_distance_km: Optional[float] = Field(default=None, ge=0)
    avg_stops: Optional[float] = Field(default=None, ge=0)
    stops_per_day: Optional[float] = Field(default=None, ge=0)
    avg_delay_min: Optional[float] = None
    avg_deviation_pct: Optional[float] = Field(default=None, ge=0)
    efficiency: Optional[float] = Field(default=None, ge=0)
    reliability_score: Optional[float] = Field(default=None, ge=0, le=1)


RouteStatUpdate = make_optional(RouteStatCreate, "RouteStatUpdate")


class RouteStatRead(RouteStatCreate, Timestamped):
    pass


class RouteSegmentCreate(BaseModel):
    route_id: int
    sequence: int = Field(ge=0)
    road_name: Optional[str] = None
    road_type: Optional[RoadType] = None
    surface: Optional[str] = None
    condition: Optional[RoadCondition] = None
    lanes: Optional[int] = Field(default=None, ge=1)
    length_km: Optional[float] = Field(default=None, ge=0)
    toll_flag: bool = False
    risk_score: Optional[float] = Field(default=None, ge=0)


RouteSegmentUpdate = make_optional(RouteSegmentCreate, "RouteSegmentUpdate")


class RouteSegmentRead(RouteSegmentCreate, Timestamped):
    pass


class RouteWeatherStatCreate(BaseModel):
    route_id: int
    weather_condition: WeatherCondition
    trip_count: Optional[int] = Field(default=None, ge=0)
    avg_speed: Optional[float] = Field(default=None, ge=0)
    avg_duration_min: Optional[float] = Field(default=None, ge=0)
    avg_delay_min: Optional[float] = None
    avg_stops: Optional[float] = Field(default=None, ge=0)
    summary_text: Optional[str] = None


RouteWeatherStatUpdate = make_optional(RouteWeatherStatCreate, "RouteWeatherStatUpdate")


class RouteWeatherStatRead(RouteWeatherStatCreate, Timestamped):
    pass


class RouteTimeStatCreate(BaseModel):
    route_id: int
    hour_of_day: int = Field(ge=0, le=23)
    day_of_week: int = Field(ge=0, le=6)  # 0 = Monday
    avg_speed: Optional[float] = Field(default=None, ge=0)
    avg_duration_min: Optional[float] = Field(default=None, ge=0)
    traffic_index: Optional[float] = Field(default=None, ge=0)


RouteTimeStatUpdate = make_optional(RouteTimeStatCreate, "RouteTimeStatUpdate")


class RouteTimeStatRead(RouteTimeStatCreate, Timestamped):
    pass


class TollCreate(BaseModel):
    name: str = Field(min_length=1, max_length=150)
    latitude: Optional[float] = Field(default=None, ge=-90, le=90)
    longitude: Optional[float] = Field(default=None, ge=-180, le=180)
    cost_by_vehicle_type: Optional[dict[str, float]] = None  # e.g. {"10-wheeler": 410.0}


TollUpdate = make_optional(TollCreate, "TollUpdate")


class TollRead(TollCreate, Timestamped, SoftDeleted):
    pass


class RouteTollCreate(BaseModel):
    route_id: int
    toll_id: int
    sequence: Optional[int] = Field(default=None, ge=0)


RouteTollUpdate = make_optional(RouteTollCreate, "RouteTollUpdate")


class RouteTollRead(RouteTollCreate, Timestamped):
    pass


class RouteReportCreate(BaseModel):
    route_id: int
    report_text: str = Field(min_length=1)
    model_name: Optional[str] = None
    generated_at: Optional[datetime] = None
    source_run_id: Optional[int] = None


RouteReportUpdate = make_optional(RouteReportCreate, "RouteReportUpdate")


class RouteReportRead(RouteReportCreate, Timestamped, SoftDeleted):
    pass
