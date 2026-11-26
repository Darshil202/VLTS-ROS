from typing import Any, Optional

from sqlalchemy import Boolean, CheckConstraint, ForeignKey, Integer, Float, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from vlts.core.enums import ActiveStatus, GodownType, check_in
from vlts.db.base import Base, IdMixin, SoftDeleteMixin, TimestampMixin
from vlts.db.types import JSONText


class Godown(IdMixin, TimestampMixin, SoftDeleteMixin, Base):
    __tablename__ = "godowns"
    code: Mapped[str] = mapped_column(String(30), unique=True, nullable=False)
    name: Mapped[str] = mapped_column(String(150), nullable=False)
    type: Mapped[str] = mapped_column(String(10), nullable=False)
    status: Mapped[str] = mapped_column(String(10), nullable=False, default="active")
    address: Mapped[Optional[str]] = mapped_column(Text)
    taluka: Mapped[Optional[str]] = mapped_column(String(80))
    district: Mapped[Optional[str]] = mapped_column(String(80))
    state: Mapped[Optional[str]] = mapped_column(String(80))
    pincode: Mapped[Optional[str]] = mapped_column(String(10))
    latitude: Mapped[float] = mapped_column(Float, nullable=False)
    longitude: Mapped[float] = mapped_column(Float, nullable=False)
    geofence_geojson: Mapped[Optional[Any]] = mapped_column(JSONText)
    geofence_radius_m: Mapped[Optional[float]] = mapped_column(Float)
    storage_capacity_mt: Mapped[Optional[float]] = mapped_column(Float)
    loading_bays: Mapped[Optional[int]] = mapped_column(Integer)
    commodities: Mapped[Optional[str]] = mapped_column(String(120))
    opening_time: Mapped[Optional[str]] = mapped_column(String(5))
    closing_time: Mapped[Optional[str]] = mapped_column(String(5))
    weekly_off: Mapped[Optional[str]] = mapped_column(String(20))
    avg_loading_time_min: Mapped[Optional[float]] = mapped_column(Float)  # derived from trips
    manager_name: Mapped[Optional[str]] = mapped_column(String(120))
    manager_phone: Mapped[Optional[str]] = mapped_column(String(20))
    manager_email: Mapped[Optional[str]] = mapped_column(String(254))
    nearest_highway: Mapped[Optional[str]] = mapped_column(String(120))
    truck_restrictions: Mapped[Optional[str]] = mapped_column(Text)
    notes: Mapped[Optional[str]] = mapped_column(Text)

    __table_args__ = (check_in("type", GodownType, "godowns"), check_in("status", ActiveStatus, "godowns"))


class OdPair(IdMixin, TimestampMixin, SoftDeleteMixin, Base):
    __tablename__ = "od_pairs"
    origin_godown_id: Mapped[int] = mapped_column(ForeignKey("godowns.id"), nullable=False)
    destination_godown_id: Mapped[int] = mapped_column(ForeignKey("godowns.id"), nullable=False)
    standard_distance_km: Mapped[Optional[float]] = mapped_column(Float)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)

    __table_args__ = (
        UniqueConstraint("origin_godown_id", "destination_godown_id", name="uq_od_pairs_origin_dest"),
        CheckConstraint("origin_godown_id <> destination_godown_id", name="ck_od_pairs_distinct"),
    )
