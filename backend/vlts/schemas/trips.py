"""Trips and the raw data that hangs off them."""
from datetime import datetime
from typing import Optional

from pydantic import BaseModel, Field

from vlts.core.enums import Commodity, DataSource, GeofenceEvent, StopType, TripStatus
from vlts.schemas.common import Lowercase, ORMModel, SoftDeleted, Timestamped, make_optional
from typing import Annotated


class TripCreate(BaseModel):
    vehicle_id: int
    origin_godown_id: int
    destination_godown_id: int
    od_pair_id: Optional[int] = None  # looked up from origin + destination when omitted
    start_time: Optional[datetime] = None
    end_time: Optional[datetime] = None
    status: TripStatus = "ongoing"
    commodity: Optional[Annotated[Commodity, Lowercase]] = None
    load_tonnes: Optional[float] = Field(default=None, ge=0)
    verified_weight: Optional[float] = Field(default=None, ge=0)
    epod_time: Optional[datetime] = None
    data_source: DataSource  # required: always labelled real or synthetic


class TripLifecycleUpdate(BaseModel):
    """Raw trips are never rewritten: only fields that naturally change during/after a trip can be patched."""
    end_time: Optional[datetime] = None
    status: Optional[TripStatus] = None
    verified_weight: Optional[float] = Field(default=None, ge=0)
    epod_time: Optional[datetime] = None


class TripRead(TripCreate, Timestamped, SoftDeleted):
    od_pair_id: int


class GpsPointCreate(BaseModel):
    trip_id: int
    timestamp: datetime
    lat: float = Field(ge=-90, le=90)
    lon: float = Field(ge=-180, le=180)
    speed: Optional[float] = Field(default=None, ge=0, le=300)
    heading: Optional[float] = Field(default=None, ge=0, le=360)
    is_outlier: bool = False
    is_stopped: bool = False


class GpsPointRead(GpsPointCreate, Timestamped):
    pass


class GpsPointInline(BaseModel):
    timestamp: datetime
    lat: float = Field(ge=-90, le=90)
    lon: float = Field(ge=-180, le=180)
    speed: Optional[float] = Field(default=None, ge=0, le=300)
    heading: Optional[float] = Field(default=None, ge=0, le=360)
    is_outlier: bool = False
    is_stopped: bool = False


class GpsBulkCreate(BaseModel):
    trip_id: int
    points: list[GpsPointInline] = Field(min_length=1, max_length=5000)


class GpsBulkResult(BaseModel):
    trip_id: int
    inserted: int


class TrackPoint(BaseModel):
    t: datetime
    lat: float
    lon: float
    speed: Optional[float]
    stopped: bool


class TripTrack(BaseModel):
    trip_id: int
    count: int
    truncated: bool
    points: list[TrackPoint]


class TripStopCreate(BaseModel):
    trip_id: int
    start_time: Optional[datetime] = None
    end_time: Optional[datetime] = None
    duration_min: Optional[float] = Field(default=None, ge=0)
    lat: Optional[float] = Field(default=None, ge=-90, le=90)
    lon: Optional[float] = Field(default=None, ge=-180, le=180)
    stop_type: StopType = "unknown"


TripStopUpdate = make_optional(TripStopCreate, "TripStopUpdate")


class TripStopRead(TripStopCreate, Timestamped):
    pass


class GeofenceEventCreate(BaseModel):
    trip_id: int
    godown_id: int
    event: GeofenceEvent
    timestamp: datetime


GeofenceEventUpdate = make_optional(GeofenceEventCreate, "GeofenceEventUpdate")


class GeofenceEventRead(GeofenceEventCreate, Timestamped):
    pass
