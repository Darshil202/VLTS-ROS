"""Shared Pydantic pieces: read base, pagination, 'make every field optional' helper, validated types."""
import math
from datetime import datetime
from typing import Annotated, Any, Generic, Optional, TypeVar

from pydantic import AfterValidator, BaseModel, BeforeValidator, ConfigDict, StringConstraints, create_model

T = TypeVar("T")


class ORMModel(BaseModel):
    model_config = ConfigDict(from_attributes=True)


class Timestamped(ORMModel):
    id: int
    created_at: datetime
    updated_at: datetime


class SoftDeleted(BaseModel):
    is_deleted: bool = False


class Page(BaseModel, Generic[T]):
    items: list[T]
    total: int
    page: int
    page_size: int
    pages: int

    @classmethod
    def build(cls, items, total: int, page: int, page_size: int):
        return cls(items=items, total=total, page=page, page_size=page_size, pages=math.ceil(total / page_size) if total else 0)


class Message(BaseModel):
    detail: str


def make_optional(model: type[BaseModel], name: str) -> type[BaseModel]:
    """Builds the PATCH schema: same fields and validation rules, but every field optional."""
    fields: dict[str, Any] = {}
    for fname, f in model.model_fields.items():
        ann = Annotated[(f.annotation, *f.metadata)] if f.metadata else f.annotation
        fields[fname] = (Optional[ann], None)
    return create_model(name, **fields)


# ---------- validated field types ----------
def _check_geojson(v: dict) -> dict:
    allowed = {"Point", "LineString", "MultiLineString", "Polygon", "MultiPolygon", "GeometryCollection",
               "Feature", "FeatureCollection"}
    if v.get("type") not in allowed:
        raise ValueError("must be a GeoJSON object with a valid 'type'")
    if v["type"] not in ("Feature", "FeatureCollection", "GeometryCollection") and "coordinates" not in v:
        raise ValueError("GeoJSON geometry needs 'coordinates'")
    return v


def _lower(v):
    return v.lower().strip() if isinstance(v, str) else v


GeoJSON = Annotated[dict[str, Any], AfterValidator(_check_geojson)]
Email = Annotated[str, StringConstraints(strip_whitespace=True, to_lower=True, max_length=254,
                                         pattern=r"^[^@\s]+@[^@\s]+\.[^@\s]+$")]
Phone = Annotated[str, StringConstraints(strip_whitespace=True, max_length=20, pattern=r"^[+0-9()\-\s]{5,20}$")]
HHMM = Annotated[str, StringConstraints(pattern=r"^([01]\d|2[0-3]):[0-5]\d$")]
RegistrationNo = Annotated[str, StringConstraints(strip_whitespace=True, to_upper=True, min_length=4, max_length=20)]
Lowercase = BeforeValidator(_lower)
