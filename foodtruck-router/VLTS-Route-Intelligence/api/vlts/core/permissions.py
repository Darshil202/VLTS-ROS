"""
THE permission matrix. Resource -> action -> roles allowed.

This is the single place to change who can do what. Row-level limits (a godown manager only
sees their own godown's trips, a transporter only their own vehicles...) live in vlts/services/scoping.py.
"""
from enum import Enum

from vlts.core.roles import (
    ADMIN, ALL_ROLES, FCI_PERSONNEL, GODOWN_MANAGER, MONITORING_OFFICER, PLANNER, TRANSPORTER,
)


class Action(str, Enum):
    READ = "read"
    CREATE = "create"
    UPDATE = "update"
    DELETE = "delete"


_ALL = set(ALL_ROLES)
_HQ = {ADMIN, PLANNER, MONITORING_OFFICER}  # head-office style users who see everything they are allowed to
_ADMIN = {ADMIN}
_ADMIN_PLANNER = {ADMIN, PLANNER}


def _p(read=(), write=(), *, create=None, update=None, delete=None) -> dict[Action, set[str]]:
    w = set(write)
    return {
        Action.READ: set(read),
        Action.CREATE: set(create) if create is not None else set(w),
        Action.UPDATE: set(update) if update is not None else set(w),
        Action.DELETE: set(delete) if delete is not None else set(w),
    }


PERMISSIONS: dict[str, dict[Action, set[str]]] = {
    # --- users, roles, audit ---
    "users": _p(read=_ADMIN, write=_ADMIN),
    "roles": _p(read=_ADMIN, update=_ADMIN),
    "audit_logs": _p(read=_ADMIN),
    # --- reference data ---
    "godowns": _p(read=_ALL, write=_ADMIN),                          # row-scoped
    "od_pairs": _p(read=_HQ | {GODOWN_MANAGER, FCI_PERSONNEL}, write=_ADMIN_PLANNER),
    "transporters": _p(read=_HQ | {TRANSPORTER}, write=_ADMIN),       # transporter sees only their own row
    "vehicles": _p(read=_ALL, write=_ADMIN),                          # row-scoped
    # --- raw data ---
    "trips": _p(read=_ALL, write=_ADMIN),                             # row-scoped
    "gps_points": _p(read=_ALL, create=_ADMIN, delete=_ADMIN),        # immutable: no update
    "trip_stops": _p(read=_ALL, write=_ADMIN),
    "geofence_events": _p(read=_ALL, write=_ADMIN),
    # --- derived route data ---
    "routes": _p(read=_HQ, write=_ADMIN_PLANNER),                     # monitoring officers need the recommended route to compare
    "route_stats": _p(read=_ADMIN_PLANNER, write=_ADMIN_PLANNER),
    "route_segments": _p(read=_ADMIN_PLANNER, write=_ADMIN_PLANNER),
    "route_weather_stats": _p(read=_ADMIN_PLANNER, write=_ADMIN_PLANNER),
    "route_time_stats": _p(read=_ADMIN_PLANNER, write=_ADMIN_PLANNER),
    "tolls": _p(read=_ADMIN_PLANNER, write=_ADMIN_PLANNER),
    "route_tolls": _p(read=_ADMIN_PLANNER, write=_ADMIN_PLANNER),
    "route_reports": _p(read=_ADMIN_PLANNER, write=_ADMIN_PLANNER),
    # --- recommendations, analysis, models ---
    "recommendations": _p(read=_HQ, create=_ADMIN_PLANNER, update=_ADMIN, delete=_ADMIN),
    "trip_analysis": _p(read=_HQ, write=_ADMIN),
    "deviation_tagging": _p(update=_HQ),                              # only the deviation_reason field of trip_analysis
    "deviation_segments": _p(read=_HQ, write=_ADMIN),
    "model_runs": _p(read=_ADMIN_PLANNER, write=_ADMIN),
    "performance_metrics": _p(read=_ADMIN_PLANNER, write=_ADMIN),
    "weather_observations": _p(read=_HQ, write=_ADMIN),
    # --- tools ---
    "route_planner": _p(read=_ADMIN_PLANNER),
}


def allowed_roles(resource: str, action: Action) -> set[str]:
    return PERMISSIONS[resource][action]


def permissions_for_role(role: str) -> dict[str, list[str]]:
    """What the frontend gets from /auth/me, to show or hide menu items and buttons."""
    out: dict[str, list[str]] = {}
    for resource, actions in PERMISSIONS.items():
        granted = [a.value for a, roles in actions.items() if role in roles]
        if granted:
            out[resource] = granted
    return out
