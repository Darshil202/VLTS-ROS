"""Endpoints that are not plain CRUD: GPS playback / bulk ingest, deviation tagging, meta, route planner."""
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query, Request
from sqlalchemy import select
from sqlalchemy.orm import Session

from vlts.api.crud import Resource, commit_or_409, fetch_one
from vlts.api.deps import get_current_user, require
from vlts.core.enums import enum_values
from vlts.core.permissions import Action
from vlts.core.roles import ALL_ROLES
from vlts.db.session import get_db
from vlts.models import GpsPoint, TripAnalysis, Trip
from vlts.schemas.analytics import DeviationReasonUpdate, TripAnalysisRead
from vlts.schemas.trips import GpsBulkCreate, GpsBulkResult, TrackPoint, TripTrack
from vlts.services import audit
from vlts.services.scoping import scope_by_trip, scope_trips

router = APIRouter()
_TRIPS = Resource(key="trips", prefix="/trips", tag="Trips", model=Trip, read_schema=TripAnalysisRead, scope=scope_trips)
_ANALYSIS = Resource(key="trip_analysis", prefix="/trip-analysis", tag="Trip analysis", model=TripAnalysis,
                     read_schema=TripAnalysisRead)

MAX_TRACK_POINTS = 20000


@router.get("/trips/{trip_id}/track", response_model=TripTrack, tags=["Trips"], operation_id="trips_track",
            summary="All GPS points of a trip in time order (for map playback)")
def trip_track(trip_id: int, include_outliers: bool = Query(False), db: Session = Depends(get_db),
               user=Depends(require("gps_points", Action.READ))):
    fetch_one(db, _TRIPS, user, trip_id)  # 404 if the trip is outside the user's scope
    stmt = select(GpsPoint).where(GpsPoint.trip_id == trip_id)
    if not include_outliers:
        stmt = stmt.where(GpsPoint.is_outlier.is_(False))
    rows = db.scalars(stmt.order_by(GpsPoint.timestamp, GpsPoint.id).limit(MAX_TRACK_POINTS + 1)).all()
    truncated = len(rows) > MAX_TRACK_POINTS
    rows = rows[:MAX_TRACK_POINTS]
    pts = [TrackPoint(t=r.timestamp, lat=r.lat, lon=r.lon, speed=r.speed, stopped=r.is_stopped) for r in rows]
    return TripTrack(trip_id=trip_id, count=len(pts), truncated=truncated, points=pts)


@router.post("/gps-points/bulk", response_model=GpsBulkResult, status_code=201, tags=["GPS points"],
             operation_id="gps_points_bulk_create", summary="Ingest up to 5000 GPS points for one trip")
def gps_bulk(body: GpsBulkCreate, request: Request, db: Session = Depends(get_db),
             user=Depends(require("gps_points", Action.CREATE))):
    fetch_one(db, _TRIPS, user, body.trip_id)
    db.add_all(GpsPoint(trip_id=body.trip_id, **p.model_dump()) for p in body.points)
    audit.record(db, user, "bulk_create_gps_points", "gps_points", body.trip_id, request)
    commit_or_409(db)
    return GpsBulkResult(trip_id=body.trip_id, inserted=len(body.points))


@router.patch("/trip-analysis/{analysis_id}/deviation-reason", response_model=TripAnalysisRead, tags=["Trip analysis"],
              operation_id="trip_analysis_tag_deviation",
              summary="Officials tag WHY a trip deviated (the only field they may change)")
def tag_deviation(analysis_id: int, body: DeviationReasonUpdate, request: Request, db: Session = Depends(get_db),
                  user=Depends(require("deviation_tagging", Action.UPDATE))):
    obj = fetch_one(db, _ANALYSIS, user, analysis_id)
    obj.deviation_reason = body.deviation_reason
    audit.record(db, user, "tag_deviation_reason", "trip_analysis", obj.id, request)
    commit_or_409(db)
    db.refresh(obj)
    return obj


@router.get("/meta/enums", tags=["Meta"], operation_id="meta_enums", summary="Allowed values for dropdowns")
def meta_enums(user=Depends(get_current_user)):
    return enum_values()


@router.get("/meta/roles", tags=["Meta"], operation_id="meta_roles", summary="Role slugs used by the system")
def meta_roles(user=Depends(get_current_user)):
    return list(ALL_ROLES)
