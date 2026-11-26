"""Business rules that go beyond field validation. Each hook receives Ctx(db, user) and returns the data to save."""
from fastapi import HTTPException
from sqlalchemy import func, select

from vlts.api.crud import Ctx
from vlts.api.deps import validate_role_scope
from vlts.core.roles import ADMIN
from vlts.core.security import hash_password
from vlts.models import Godown, OdPair, RefreshToken, Role, Transporter, Trip, User, Vehicle
from vlts.db.types import utcnow


def _get(db, model, id_, what):
    if id_ is None:
        return None
    obj = db.get(model, id_)
    if obj is None or getattr(obj, "is_deleted", False):
        raise HTTPException(422, f"{what} {id_} does not exist")
    return obj


# ---------------- users ----------------
def _other_active_admins(db, exclude_id: int) -> int:
    admin_role = db.scalar(select(Role.id).where(Role.name == ADMIN))
    return db.scalar(select(func.count()).select_from(User).where(
        User.role_id == admin_role, User.is_active.is_(True), User.is_deleted.is_(False), User.id != exclude_id)) or 0


def _revoke_sessions(db, user_id: int) -> None:
    for t in db.scalars(select(RefreshToken).where(RefreshToken.user_id == user_id, RefreshToken.revoked.is_(False))):
        t.revoked = True


def user_before_create(ctx: Ctx, data: dict) -> dict:
    role = _get(ctx.db, Role, data["role_id"], "Role")
    _get(ctx.db, Godown, data.get("godown_id"), "Godown")
    _get(ctx.db, Transporter, data.get("transporter_id"), "Transporter")
    validate_role_scope(role.name, data.get("godown_id"), data.get("transporter_id"))
    data["password_hash"] = hash_password(data.pop("password"))
    return data


def user_before_update(ctx: Ctx, obj: User, data: dict) -> dict:
    role_id = data.get("role_id", obj.role_id)
    role = _get(ctx.db, Role, role_id, "Role")
    godown_id = data.get("godown_id", obj.godown_id)
    transporter_id = data.get("transporter_id", obj.transporter_id)
    _get(ctx.db, Godown, godown_id, "Godown")
    _get(ctx.db, Transporter, transporter_id, "Transporter")
    validate_role_scope(role.name, godown_id, transporter_id)
    # never lock everybody out
    losing_admin = obj.role == ADMIN and (role.name != ADMIN or data.get("is_active") is False)
    if losing_admin:
        if obj.id == ctx.user.id:
            raise HTTPException(409, "You cannot remove your own admin access or deactivate yourself")
        if _other_active_admins(ctx.db, obj.id) == 0:
            raise HTTPException(409, "At least one active admin must remain")
    if data.get("is_active") is False or "role_id" in data:
        _revoke_sessions(ctx.db, obj.id)  # force a fresh login after deactivation / role change
    return data


def user_before_delete(ctx: Ctx, obj: User) -> None:
    if obj.id == ctx.user.id:
        raise HTTPException(409, "You cannot delete your own account")
    if obj.role == ADMIN and _other_active_admins(ctx.db, obj.id) == 0:
        raise HTTPException(409, "At least one active admin must remain")
    _revoke_sessions(ctx.db, obj.id)


# ---------------- godowns / od pairs ----------------
def od_pair_rules(ctx: Ctx, origin_id, dest_id) -> None:
    origin = _get(ctx.db, Godown, origin_id, "Origin godown")
    dest = _get(ctx.db, Godown, dest_id, "Destination godown")
    if origin_id == dest_id:
        raise HTTPException(422, "Origin and destination must be different godowns")
    if origin.type != "FCI" or dest.type != "GSCSCL":
        raise HTTPException(422, "An OD pair goes from an FCI godown (origin) to a GSCSCL godown (destination)")


def od_pair_before_create(ctx: Ctx, data: dict) -> dict:
    od_pair_rules(ctx, data["origin_godown_id"], data["destination_godown_id"])
    return data


def od_pair_before_update(ctx: Ctx, obj: OdPair, data: dict) -> dict:
    od_pair_rules(ctx, data.get("origin_godown_id", obj.origin_godown_id),
                  data.get("destination_godown_id", obj.destination_godown_id))
    return data


# ---------------- vehicles ----------------
def vehicle_before_create(ctx: Ctx, data: dict) -> dict:
    _get(ctx.db, Transporter, data["transporter_id"], "Transporter")
    return data


def vehicle_before_update(ctx: Ctx, obj: Vehicle, data: dict) -> dict:
    if "transporter_id" in data:
        _get(ctx.db, Transporter, data["transporter_id"], "Transporter")
    return data


# ---------------- trips ----------------
def _check_times(start, end, what="end_time"):
    if start and end and end < start:
        raise HTTPException(422, f"{what} cannot be before start_time")


def trip_before_create(ctx: Ctx, data: dict) -> dict:
    _get(ctx.db, Vehicle, data["vehicle_id"], "Vehicle")
    origin, dest = data["origin_godown_id"], data["destination_godown_id"]
    _get(ctx.db, Godown, origin, "Origin godown")
    _get(ctx.db, Godown, dest, "Destination godown")
    pair = ctx.db.scalar(select(OdPair).where(OdPair.origin_godown_id == origin,
                                              OdPair.destination_godown_id == dest, OdPair.is_deleted.is_(False)))
    if data.get("od_pair_id") is None:
        if pair is None:
            raise HTTPException(422, "No OD pair exists for this origin and destination - create it first")
        data["od_pair_id"] = pair.id
    else:
        given = _get(ctx.db, OdPair, data["od_pair_id"], "OD pair")
        if (given.origin_godown_id, given.destination_godown_id) != (origin, dest):
            raise HTTPException(422, "od_pair_id does not match origin_godown_id / destination_godown_id")
    _check_times(data.get("start_time"), data.get("end_time"))
    return data


def trip_before_update(ctx: Ctx, obj: Trip, data: dict) -> dict:
    _check_times(obj.start_time, data.get("end_time", obj.end_time))
    return data


# ---------------- child rows that point at trips ----------------
def needs_trip(ctx: Ctx, data: dict) -> dict:
    _get(ctx.db, Trip, data["trip_id"], "Trip")
    return data


def trip_stop_before_create(ctx: Ctx, data: dict) -> dict:
    needs_trip(ctx, data)
    _check_times(data.get("start_time"), data.get("end_time"))
    return data


def trip_stop_before_update(ctx: Ctx, obj, data: dict) -> dict:
    if "trip_id" in data:
        needs_trip(ctx, data)
    _check_times(data.get("start_time", obj.start_time), data.get("end_time", obj.end_time))
    return data


def geofence_before_create(ctx: Ctx, data: dict) -> dict:
    needs_trip(ctx, data)
    _get(ctx.db, Godown, data["godown_id"], "Godown")
    return data


def geofence_before_update(ctx: Ctx, obj, data: dict) -> dict:
    if "trip_id" in data:
        _get(ctx.db, Trip, data["trip_id"], "Trip")
    if "godown_id" in data:
        _get(ctx.db, Godown, data["godown_id"], "Godown")
    return data


# ---------------- recommendations / model runs ----------------
def recommendation_before_create(ctx: Ctx, data: dict) -> dict:
    _get(ctx.db, OdPair, data["od_pair_id"], "OD pair")
    data["requested_by"] = ctx.user.id   # always the logged-in user, never taken from the client
    data["requested_at"] = utcnow()
    return data


def model_run_before_create(ctx: Ctx, data: dict) -> dict:
    return data
