"""Authenticated route planner (OSRM + Ollama brief) using godowns from the database."""
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from vlts.api.crud import Resource, fetch_one
from vlts.api.deps import require
from vlts.core.permissions import Action
from vlts.db.session import get_db
from vlts.models import Godown
from vlts.schemas.reference import GodownRead
from vlts.services import osrm_planner

router = APIRouter(prefix="/route-planner", tags=["Route planner"])
_GODOWNS = Resource(key="godowns", prefix="/godowns", tag="Godown", model=Godown, read_schema=GodownRead)


def _endpoints(origin_godown_id: int = Query(...), destination_godown_id: int = Query(...),
                db: Session = Depends(get_db), user=Depends(require("route_planner", Action.READ))):
    # sync dependency (runs in a thread): load plain dicts so the async endpoint never touches the DB session
    if origin_godown_id == destination_godown_id:
        raise HTTPException(400, "Origin and destination must differ")
    a, b = (fetch_one(db, _GODOWNS, user, i) for i in (origin_godown_id, destination_godown_id))
    pack = lambda g: {"name": g.name, "lat": g.latitude, "lon": g.longitude}
    return pack(a), pack(b), (origin_godown_id, destination_godown_id)


@router.get("/routes", operation_id="route_planner_routes",
            summary="Up to 3 candidate routes between two godowns, scored, with an optional AI brief")
async def route_planner(brief: bool = True, ends=Depends(_endpoints)):
    a, b, key = ends
    return await osrm_planner.find_routes(key, a, b, brief)
