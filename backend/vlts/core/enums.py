"""Allowed values from section 9 of the schema document. One place, used by DB CHECKs, Pydantic and /meta/enums."""
from typing import Literal, get_args

from sqlalchemy import CheckConstraint

GodownType = Literal["FCI", "GSCSCL"]
ActiveStatus = Literal["active", "inactive"]
TripStatus = Literal["ongoing", "completed", "cancelled"]
DataSource = Literal["real", "synthetic"]
Commodity = Literal["rice", "wheat"]
StopType = Literal["rest", "loading", "breakdown", "unknown"]
GeofenceEvent = Literal["enter", "exit", "trip_start", "trip_end"]
RouteType = Literal["historical", "recommended", "alternative"]
RoadType = Literal["NH", "SH", "district", "village"]
RoadCondition = Literal["good", "fair", "poor"]
WeatherCondition = Literal["clear", "rain", "fog", "heat"]
ModelRunStatus = Literal["running", "success", "failed"]

ENUMS = {
    "godowns.type": GodownType,
    "godowns.status": ActiveStatus,
    "transporters.status": ActiveStatus,
    "trips.status": TripStatus,
    "trips.data_source": DataSource,
    "trips.commodity": Commodity,
    "trip_stops.stop_type": StopType,
    "geofence_events.event": GeofenceEvent,
    "routes.type": RouteType,
    "route_segments.road_type": RoadType,
    "route_segments.condition": RoadCondition,
    "weather_condition": WeatherCondition,
    "model_runs.status": ModelRunStatus,
}


def enum_values() -> dict[str, list[str]]:
    return {k: list(get_args(v)) for k, v in ENUMS.items()}


def check_in(column: str, literal, table: str) -> CheckConstraint:
    values = ", ".join(f"'{v}'" for v in get_args(literal))
    return CheckConstraint(f"{column} IN ({values})", name=f"ck_{table}_{column}")
