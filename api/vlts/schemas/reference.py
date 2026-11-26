"""Godowns, OD pairs, transporters, vehicles."""
from typing import Optional

from pydantic import BaseModel, Field

from vlts.core.enums import ActiveStatus, GodownType
from vlts.schemas.common import (
    GeoJSON, HHMM, Email, Phone, RegistrationNo, SoftDeleted, Timestamped, make_optional,
)


class GodownCreate(BaseModel):
    code: str = Field(min_length=1, max_length=30)
    name: str = Field(min_length=1, max_length=150)
    type: GodownType
    status: ActiveStatus = "active"
    address: Optional[str] = None
    taluka: Optional[str] = None
    district: Optional[str] = None
    state: Optional[str] = None
    pincode: Optional[str] = Field(default=None, pattern=r"^\d{6}$")
    latitude: float = Field(ge=-90, le=90)
    longitude: float = Field(ge=-180, le=180)
    geofence_geojson: Optional[GeoJSON] = None
    geofence_radius_m: Optional[float] = Field(default=None, ge=0)
    storage_capacity_mt: Optional[float] = Field(default=None, ge=0)
    loading_bays: Optional[int] = Field(default=None, ge=0)
    commodities: Optional[str] = None
    opening_time: Optional[HHMM] = None
    closing_time: Optional[HHMM] = None
    weekly_off: Optional[str] = None
    avg_loading_time_min: Optional[float] = Field(default=None, ge=0)
    manager_name: Optional[str] = None
    manager_phone: Optional[Phone] = None
    manager_email: Optional[Email] = None
    nearest_highway: Optional[str] = None
    truck_restrictions: Optional[str] = None
    notes: Optional[str] = None


GodownUpdate = make_optional(GodownCreate, "GodownUpdate")


class GodownRead(GodownCreate, Timestamped, SoftDeleted):
    pass


class OdPairCreate(BaseModel):
    origin_godown_id: int
    destination_godown_id: int
    standard_distance_km: Optional[float] = Field(default=None, ge=0)
    is_active: bool = True


OdPairUpdate = make_optional(OdPairCreate, "OdPairUpdate")


class OdPairRead(OdPairCreate, Timestamped, SoftDeleted):
    pass


class TransporterCreate(BaseModel):
    name: str = Field(min_length=1, max_length=150)
    contact_phone: Optional[Phone] = None
    contact_email: Optional[Email] = None
    status: ActiveStatus = "active"


TransporterUpdate = make_optional(TransporterCreate, "TransporterUpdate")


class TransporterRead(TransporterCreate, Timestamped, SoftDeleted):
    pass


class VehicleCreate(BaseModel):
    registration_no: RegistrationNo
    transporter_id: int
    vehicle_type: Optional[str] = Field(default=None, max_length=40)
    capacity_tonnes: Optional[float] = Field(default=None, ge=0)
    axles: Optional[int] = Field(default=None, ge=1)
    gps_device_id: Optional[str] = Field(default=None, max_length=60)


VehicleUpdate = make_optional(VehicleCreate, "VehicleUpdate")


class VehicleRead(VehicleCreate, Timestamped, SoftDeleted):
    pass
