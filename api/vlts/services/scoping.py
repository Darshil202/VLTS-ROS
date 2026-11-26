"""
Row-level authorization: which ROWS a user may see.

The permission matrix (core/permissions.py) says whether a role may touch a resource at all;
these functions then narrow the query to the user's own data:

  admin / planner / monitoring_officer -> everything
  godown_manager / fci_personnel       -> only their own godown (users.godown_id)
  transporter                          -> only their own vehicles and trips (users.transporter_id)

Every function takes (user, select_statement) and returns the narrowed statement. If a user is
missing the id they are scoped by, they see NOTHING (never "everything").
"""
from sqlalchemy import false, or_, select
from sqlalchemy.sql import Select

from vlts.core.roles import ADMIN, FCI_PERSONNEL, GODOWN_MANAGER, MONITORING_OFFICER, PLANNER, TRANSPORTER
from vlts.models import Godown, OdPair, Transporter, Trip, Vehicle

FULL_VIEW = {ADMIN, PLANNER, MONITORING_OFFICER}
GODOWN_SCOPED = {GODOWN_MANAGER, FCI_PERSONNEL}


def no_scope(user, stmt: Select) -> Select:
    return stmt


def _touches_godown(godown_id):
    return or_(Trip.origin_godown_id == godown_id, Trip.destination_godown_id == godown_id)


def _transporter_vehicle_ids(transporter_id):
    return select(Vehicle.id).where(Vehicle.transporter_id == transporter_id)


def _trip_ids_for(user) -> Select | None:
    """Subquery of trip ids the user may see; None means 'all trips'."""
    if user.role in FULL_VIEW:
        return None
    if user.role in GODOWN_SCOPED and user.godown_id is not None:
        return select(Trip.id).where(Trip.is_deleted.is_(False), _touches_godown(user.godown_id))
    if user.role == TRANSPORTER and user.transporter_id is not None:
        return select(Trip.id).where(Trip.is_deleted.is_(False),
                                     Trip.vehicle_id.in_(_transporter_vehicle_ids(user.transporter_id)))
    return select(Trip.id).where(false())


def scope_trips(user, stmt: Select) -> Select:
    if user.role in FULL_VIEW:
        return stmt
    return stmt.where(Trip.id.in_(_trip_ids_for(user)))


def scope_by_trip(model):
    """For gps_points / trip_stops / geofence_events: visible when the parent trip is visible."""
    def _scope(user, stmt: Select) -> Select:
        ids = _trip_ids_for(user)
        return stmt if ids is None else stmt.where(model.trip_id.in_(ids))
    return _scope


def scope_godowns(user, stmt: Select) -> Select:
    if user.role in FULL_VIEW:
        return stmt
    if user.role in GODOWN_SCOPED:
        return stmt.where(Godown.id == user.godown_id) if user.godown_id is not None else stmt.where(false())
    if user.role == TRANSPORTER and user.transporter_id is not None:
        # a transporter may see the names of godowns their own trips start or end at
        ids = _trip_ids_for(user)
        origins = select(Trip.origin_godown_id).where(Trip.id.in_(ids))
        dests = select(Trip.destination_godown_id).where(Trip.id.in_(ids))
        return stmt.where(or_(Godown.id.in_(origins), Godown.id.in_(dests)))
    return stmt.where(false())


def scope_od_pairs(user, stmt: Select) -> Select:
    if user.role in FULL_VIEW:
        return stmt
    if user.role in GODOWN_SCOPED and user.godown_id is not None:
        return stmt.where(or_(OdPair.origin_godown_id == user.godown_id, OdPair.destination_godown_id == user.godown_id))
    return stmt.where(false())


def scope_transporters(user, stmt: Select) -> Select:
    if user.role in FULL_VIEW:
        return stmt
    if user.role == TRANSPORTER and user.transporter_id is not None:
        return stmt.where(Transporter.id == user.transporter_id)
    return stmt.where(false())


def scope_vehicles(user, stmt: Select) -> Select:
    if user.role in FULL_VIEW:
        return stmt
    if user.role == TRANSPORTER and user.transporter_id is not None:
        return stmt.where(Vehicle.transporter_id == user.transporter_id)
    if user.role in GODOWN_SCOPED and user.godown_id is not None:
        return stmt.where(Vehicle.id.in_(select(Trip.vehicle_id).where(_touches_godown(user.godown_id))))
    return stmt.where(false())
