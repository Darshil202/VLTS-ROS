"""The two ORIGINAL public endpoints (/api/godowns, /api/route) so web/index.html keeps working while Angular is built.
They are NOT authenticated. Set ENABLE_LEGACY_ENDPOINTS=false in .env once the Angular app replaces index.html."""
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from vlts.db.session import get_db
from vlts.models import Godown
from vlts.services import osrm_planner

router = APIRouter(prefix="/api", tags=["Legacy (public, to be removed)"], deprecated=True)


@router.get("/godowns", operation_id="legacy_godowns")
def godowns(db: Session = Depends(get_db)):
    rows = db.scalars(select(Godown).where(Godown.is_deleted.is_(False), Godown.status == "active").order_by(Godown.id))
    return [{"id": g.code, "name": g.name, "lat": g.latitude, "lon": g.longitude} for g in rows]


@router.get("/route", operation_id="legacy_route")
async def route(from_id: str, to_id: str, brief: bool = True, db: Session = Depends(get_db)):
    by_code = {g.code: g for g in db.scalars(select(Godown).where(Godown.is_deleted.is_(False)))}
    if from_id not in by_code or to_id not in by_code or from_id == to_id:
        raise HTTPException(400, "Invalid godown ids")
    pack = lambda g: {"name": g.name, "lat": g.latitude, "lon": g.longitude}
    return await osrm_planner.find_routes((from_id, to_id), pack(by_code[from_id]), pack(by_code[to_id]), brief)
