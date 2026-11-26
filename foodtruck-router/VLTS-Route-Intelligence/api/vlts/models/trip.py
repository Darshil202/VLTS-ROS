from datetime import datetime
from typing import Optional

from sqlalchemy import Boolean, CheckConstraint, Float, ForeignKey, Index, Integer, String, text
from sqlalchemy.orm import Mapped, mapped_column

from vlts.core.enums import ActiveStatus, Commodity, DataSource, GeofenceEvent, StopType, TripStatus, check_in
from vlts.db.base import Base, IdMixin, SoftDeleteMixin, TimestampMixin
from vlts.db.types import UTCDateTime


class Transporter(IdMixin, TimestampMixin, SoftDeleteMixin, Base):
    __tablename__ = "transporters"
    name: Mapped[str] = mapped_column(String(150), nullable=False)
    contact_phone: Mapped[Optional[str]] = mapped_column(String(20))
    contact_email: Mapped[Optional[str]] = mapped_column(String(254))
    status: Mapped[str] = mapped_column(String(10), nullable=False, default="active")

    __table_args__ = (check_in("status", ActiveStatus, "transporters"),)


class Vehicle(IdMixin, TimestampMixin, SoftDeleteMixin, Base):
    __tablename__ = "vehicles"
    registration_no: Mapped[str] = mapped_column(String(20), unique=True, nullable=False)
    transporter_id: Mapped[int] = mapped_column(ForeignKey("transporters.id"), nullable=False, index=True)
    vehicle_type: Mapped[Optional[str]] = mapped_column(String(40))
    capacity_tonnes: Mapped[Optional[float]] = mapped_column(Float)
    axles: Mapped[Optional[int]] = mapped_column(Integer)
    gps_device_id: Mapped[Optional[str]] = mapped_column(String(60), unique=True)
    # NOTE: driver identity is deliberately not stored (schema section 10, privacy).


class Trip(IdMixin, TimestampMixin, SoftDeleteMixin, Base):
    __tablename__ = "trips"
    vehicle_id: Mapped[int] = mapped_column(ForeignKey("vehicles.id"), nullable=False, index=True)
    origin_godown_id: Mapped[int] = mapped_column(ForeignKey("godowns.id"), nullable=False, index=True)
    destination_godown_id: Mapped[int] = mapped_column(ForeignKey("godowns.id"), nullable=False, index=True)
    od_pair_id: Mapped[int] = mapped_column(ForeignKey("od_pairs.id"), nullable=False)
    start_time: Mapped[Optional[datetime]] = mapped_column(UTCDateTime)
    end_time: Mapped[Optional[datetime]] = mapped_column(UTCDateTime)
    status: Mapped[str] = mapped_column(String(12), nullable=False, default="ongoing")
    commodity: Mapped[Optional[str]] = mapped_column(String(10))
    load_tonnes: Mapped[Optional[float]] = mapped_column(Float)
    verified_weight: Mapped[Optional[float]] = mapped_column(Float)
    epod_time: Mapped[Optional[datetime]] = mapped_column(UTCDateTime)
    data_source: Mapped[str] = mapped_column(String(10), nullable=False)  # no default on purpose: always label honestly

    __table_args__ = (
        check_in("status", TripStatus, "trips"),
        check_in("commodity", Commodity, "trips"),
        check_in("data_source", DataSource, "trips"),
        Index("ix_trips_od_pair_start", "od_pair_id", "start_time"),
    )


class GpsPoint(IdMixin, TimestampMixin, Base):
    __tablename__ = "gps_points"
    trip_id: Mapped[int] = mapped_column(ForeignKey("trips.id", ondelete="CASCADE"), nullable=False)
    timestamp: Mapped[datetime] = mapped_column(UTCDateTime, nullable=False)
    lat: Mapped[float] = mapped_column(Float, nullable=False)
    lon: Mapped[float] = mapped_column(Float, nullable=False)
    speed: Mapped[Optional[float]] = mapped_column(Float)
    heading: Mapped[Optional[float]] = mapped_column(Float)
    is_outlier: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    is_stopped: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)

    __table_args__ = (Index("ix_gps_points_trip_ts", "trip_id", "timestamp"),)


class TripStop(IdMixin, TimestampMixin, Base):
    __tablename__ = "trip_stops"
    trip_id: Mapped[int] = mapped_column(ForeignKey("trips.id", ondelete="CASCADE"), nullable=False, index=True)
    start_time: Mapped[Optional[datetime]] = mapped_column(UTCDateTime)
    end_time: Mapped[Optional[datetime]] = mapped_column(UTCDateTime)
    duration_min: Mapped[Optional[float]] = mapped_column(Float)
    lat: Mapped[Optional[float]] = mapped_column(Float)
    lon: Mapped[Optional[float]] = mapped_column(Float)
    stop_type: Mapped[str] = mapped_column(String(12), nullable=False, default="unknown")

    __table_args__ = (check_in("stop_type", StopType, "trip_stops"),)


class GeofenceEventRow(IdMixin, TimestampMixin, Base):
    __tablename__ = "geofence_events"
    trip_id: Mapped[int] = mapped_column(ForeignKey("trips.id", ondelete="CASCADE"), nullable=False, index=True)
    godown_id: Mapped[int] = mapped_column(ForeignKey("godowns.id"), nullable=False)
    event: Mapped[str] = mapped_column(String(12), nullable=False)
    timestamp: Mapped[datetime] = mapped_column(UTCDateTime, nullable=False)

    __table_args__ = (check_in("event", GeofenceEvent, "geofence_events"),)
