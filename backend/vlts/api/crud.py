"""
Generic CRUD router factory: one Resource description -> list / get / create / patch / delete (/restore).

Every endpoint is protected by the permission matrix (core/permissions.py) and every query is narrowed
by the resource's scope function (services/scoping.py). Business rules go into the optional hooks.

NOTE: do not add `from __future__ import annotations` here - FastAPI needs real annotations.
"""
import inspect
import re
from dataclasses import dataclass, field
from datetime import datetime
from typing import Any, Callable, Optional, Sequence

from fastapi import APIRouter, Depends, HTTPException, Query, Request, Response
from sqlalchemy import Boolean, Float, Integer, func, or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from vlts.api.deps import require
from vlts.core.permissions import Action
from vlts.core.roles import ADMIN
from vlts.db.session import get_db
from vlts.schemas.common import Message, Page
from vlts.services import audit
from vlts.services.scoping import no_scope

HIDDEN_COLUMNS = {"password_hash", "token_hash"}


@dataclass
class Ctx:
    db: Session
    user: Any


@dataclass
class Resource:
    key: str                      # permission-matrix key, e.g. "trips"
    prefix: str                   # URL, e.g. "/trips"
    tag: str
    model: type
    read_schema: type
    create_schema: Optional[type] = None
    update_schema: Optional[type] = None
    singular: str = ""            # audit action names: create_<singular>
    scope: Callable = no_scope
    filter_fields: Sequence[str] = ()      # exact-match query params
    search_fields: Sequence[str] = ()      # `q` does a case-insensitive contains on these
    range_fields: Sequence[str] = ()       # adds <field>_from / <field>_to (datetime) params
    default_sort: str = "-id"
    audit: bool = True
    allow_delete: bool = True
    create_audit_action: Optional[str] = None
    # hooks: raise HTTPException to reject, return the (possibly modified) data dict
    before_create: Optional[Callable[[Ctx, dict], dict]] = None
    before_update: Optional[Callable[[Ctx, Any, dict], dict]] = None
    before_delete: Optional[Callable[[Ctx, Any], None]] = None
    after_delete: Optional[Callable[[Ctx, Any], None]] = None


@dataclass
class ListParams:
    page: int
    page_size: int
    sort: Optional[str]
    q: Optional[str]
    include_deleted: bool
    filters: dict[str, Any] = field(default_factory=dict)
    ranges: dict[str, tuple[Optional[datetime], Optional[datetime]]] = field(default_factory=dict)


def _annotation_for(col) -> type:
    t = col.type
    if isinstance(t, Boolean):
        return bool
    if isinstance(t, Integer):
        return int
    if isinstance(t, Float):
        return float
    return str


def _list_dependency(cfg: Resource):
    """Builds a dependency whose signature lists this resource's own filters, so Swagger shows them."""
    cols = cfg.model.__table__.c
    params = [
        inspect.Parameter("page", inspect.Parameter.KEYWORD_ONLY, default=Query(1, ge=1), annotation=int),
        inspect.Parameter("page_size", inspect.Parameter.KEYWORD_ONLY, default=Query(25, ge=1, le=500), annotation=int),
        inspect.Parameter("sort", inspect.Parameter.KEYWORD_ONLY,
                          default=Query(None, description="Comma separated, '-' prefix = descending, e.g. -created_at,name"),
                          annotation=Optional[str]),
        inspect.Parameter("q", inspect.Parameter.KEYWORD_ONLY,
                          default=Query(None, description=f"Search in: {', '.join(cfg.search_fields) or 'n/a'}"),
                          annotation=Optional[str]),
        inspect.Parameter("include_deleted", inspect.Parameter.KEYWORD_ONLY,
                          default=Query(False, description="Admin only"), annotation=bool),
    ]
    for f in cfg.filter_fields:
        params.append(inspect.Parameter(f, inspect.Parameter.KEYWORD_ONLY, default=Query(None),
                                        annotation=Optional[_annotation_for(cols[f])]))
    for f in cfg.range_fields:
        for suffix in ("from", "to"):
            params.append(inspect.Parameter(f"{f}_{suffix}", inspect.Parameter.KEYWORD_ONLY, default=Query(None),
                                            annotation=Optional[datetime]))

    def dependency(**kw) -> ListParams:
        return ListParams(
            page=kw["page"], page_size=kw["page_size"], sort=kw["sort"], q=kw["q"],
            include_deleted=kw["include_deleted"],
            filters={f: kw[f] for f in cfg.filter_fields if kw[f] is not None},
            ranges={f: (kw[f"{f}_from"], kw[f"{f}_to"]) for f in cfg.range_fields
                    if kw[f"{f}_from"] is not None or kw[f"{f}_to"] is not None},
        )

    dependency.__signature__ = inspect.Signature(params)
    return dependency


def _translate(exc: IntegrityError) -> HTTPException:
    msg = str(exc.orig)
    up = msg.upper()
    if "UNIQUE" in up:
        col = re.search(r"UNIQUE constraint failed: ([\w.,\s]+)", msg)
        return HTTPException(409, f"Already exists ({col.group(1) if col else 'unique field'}). "
                                  "If it was deleted earlier, restore it instead.")
    if "FOREIGN KEY" in up:
        return HTTPException(409, "Referenced record does not exist, or this record is still referenced by others")
    if "CHECK" in up:
        return HTTPException(422, "A value violates a database rule (see allowed values in /api/v1/meta/enums)")
    if "NOT NULL" in up:
        return HTTPException(422, "A required field is missing or null")
    return HTTPException(409, "Database constraint violated")


def commit_or_409(db: Session) -> None:
    """Commit, turning database constraint errors into clean 4xx answers."""
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise _translate(exc)


def flush_or_409(db: Session) -> None:
    try:
        db.flush()
    except IntegrityError as exc:
        db.rollback()
        raise _translate(exc)


def _apply_list_params(stmt, cfg: Resource, user, p: ListParams):
    model = cfg.model
    soft = hasattr(model, "is_deleted")
    if soft and not (p.include_deleted and user.role == ADMIN):
        stmt = stmt.where(model.is_deleted.is_(False))
    stmt = cfg.scope(user, stmt)
    for name, value in p.filters.items():
        stmt = stmt.where(getattr(model, name) == value)
    for name, (lo, hi) in p.ranges.items():
        if lo is not None:
            stmt = stmt.where(getattr(model, name) >= lo)
        if hi is not None:
            stmt = stmt.where(getattr(model, name) <= hi)
    if p.q and cfg.search_fields:
        needle = p.q.strip().lower()
        stmt = stmt.where(or_(*[func.lower(getattr(model, f)).contains(needle, autoescape=True)
                                for f in cfg.search_fields]))
    return stmt


def _apply_sort(stmt, cfg: Resource, sort: Optional[str]):
    valid = {c.name for c in cfg.model.__table__.c} - HIDDEN_COLUMNS
    order = []
    for part in (sort or cfg.default_sort).split(","):
        part = part.strip()
        if not part:
            continue
        desc = part.startswith("-")
        name = part.lstrip("-+")
        if name not in valid:
            raise HTTPException(422, f"Cannot sort by '{name}'. Allowed: {', '.join(sorted(valid))}")
        col = getattr(cfg.model, name)
        order.append(col.desc() if desc else col.asc())
    order.append(cfg.model.id.asc())  # stable paging
    return stmt.order_by(*order)


def fetch_one(db: Session, cfg: Resource, user, item_id: int, *, include_deleted: bool = False):
    """Loads one row through the user's scope. Rows outside the scope look exactly like missing rows (404)."""
    model = cfg.model
    stmt = select(model).where(model.id == item_id)
    if hasattr(model, "is_deleted") and not (include_deleted and user.role == ADMIN):
        stmt = stmt.where(model.is_deleted.is_(False))
    obj = db.scalars(cfg.scope(user, stmt)).first()
    if obj is None:
        raise HTTPException(404, f"{cfg.tag} not found")
    return obj


def build_crud_router(cfg: Resource) -> APIRouter:
    router = APIRouter(prefix=cfg.prefix, tags=[cfg.tag])
    model, ReadS = cfg.model, cfg.read_schema
    soft = hasattr(model, "is_deleted")
    list_dep = _list_dependency(cfg)
    singular = cfg.singular or cfg.key.rstrip("s")
    responses = {401: {"model": Message}, 403: {"model": Message}, 404: {"model": Message}}

    @router.get("", response_model=Page[ReadS], operation_id=f"{cfg.key}_list", responses=responses,
                summary=f"List {cfg.tag.lower()} (paginated, filterable)")
    def list_items(params: ListParams = Depends(list_dep), db: Session = Depends(get_db),
                   user=Depends(require(cfg.key, Action.READ))):
        stmt = _apply_list_params(select(model), cfg, user, params)
        total = db.scalar(select(func.count()).select_from(stmt.order_by(None).subquery())) or 0
        stmt = _apply_sort(stmt, cfg, params.sort).offset((params.page - 1) * params.page_size).limit(params.page_size)
        items = db.scalars(stmt).all()
        return Page.build(items, total, params.page, params.page_size)

    @router.get("/{item_id}", response_model=ReadS, operation_id=f"{cfg.key}_get", responses=responses,
                summary=f"Get one {singular.replace('_', ' ')}")
    def get_item(item_id: int, include_deleted: bool = Query(False, description="Admin only"),
                 db: Session = Depends(get_db), user=Depends(require(cfg.key, Action.READ))):
        return fetch_one(db, cfg, user, item_id, include_deleted=include_deleted)

    if cfg.create_schema is not None:
        CreateS = cfg.create_schema

        @router.post("", response_model=ReadS, status_code=201, operation_id=f"{cfg.key}_create", responses=responses,
                     summary=f"Create {singular.replace('_', ' ')}")
        def create_item(payload: CreateS, request: Request, db: Session = Depends(get_db),
                        user=Depends(require(cfg.key, Action.CREATE))):
            data = payload.model_dump()
            if cfg.before_create:
                data = cfg.before_create(Ctx(db, user), data)
            obj = model(**data)
            db.add(obj)
            flush_or_409(db)
            if cfg.audit:
                audit.record(db, user, cfg.create_audit_action or f"create_{singular}", cfg.key, obj.id, request)
            commit_or_409(db)
            db.refresh(obj)
            return obj

    if cfg.update_schema is not None:
        UpdateS = cfg.update_schema
        nullable = {c.name: c.nullable for c in model.__table__.c}

        @router.patch("/{item_id}", response_model=ReadS, operation_id=f"{cfg.key}_update", responses=responses,
                      summary=f"Update {singular.replace('_', ' ')} (only the fields you send)")
        def update_item(item_id: int, payload: UpdateS, request: Request, db: Session = Depends(get_db),
                        user=Depends(require(cfg.key, Action.UPDATE))):
            obj = fetch_one(db, cfg, user, item_id)
            data = payload.model_dump(exclude_unset=True)
            for name, value in data.items():
                if value is None and not nullable.get(name, True):
                    raise HTTPException(422, f"'{name}' cannot be null")
            if cfg.before_update:
                data = cfg.before_update(Ctx(db, user), obj, data)
            for name, value in data.items():
                setattr(obj, name, value)
            if cfg.audit:
                audit.record(db, user, f"update_{singular}", cfg.key, obj.id, request)
            commit_or_409(db)
            db.refresh(obj)
            return obj

    if not cfg.allow_delete:
        return router

    @router.delete("/{item_id}", status_code=204, operation_id=f"{cfg.key}_delete", responses=responses,
                   summary=f"Delete {singular.replace('_', ' ')}" + (" (soft delete)" if soft else ""))
    def delete_item(item_id: int, request: Request, db: Session = Depends(get_db),
                    user=Depends(require(cfg.key, Action.DELETE))):
        obj = fetch_one(db, cfg, user, item_id)
        ctx = Ctx(db, user)
        if cfg.before_delete:
            cfg.before_delete(ctx, obj)
        if soft:
            obj.is_deleted = True
        else:
            db.delete(obj)
        if cfg.after_delete:
            cfg.after_delete(ctx, obj)
        if cfg.audit:
            audit.record(db, user, f"delete_{singular}", cfg.key, item_id, request)
        commit_or_409(db)
        return Response(status_code=204)

    if soft:
        @router.post("/{item_id}/restore", response_model=ReadS, operation_id=f"{cfg.key}_restore", responses=responses,
                     summary=f"Restore a deleted {singular.replace('_', ' ')}")
        def restore_item(item_id: int, request: Request, db: Session = Depends(get_db),
                         user=Depends(require(cfg.key, Action.DELETE))):
            obj = fetch_one(db, cfg, user, item_id, include_deleted=True)
            obj.is_deleted = False
            if cfg.audit:
                audit.record(db, user, f"restore_{singular}", cfg.key, obj.id, request)
            commit_or_409(db)
            db.refresh(obj)
            return obj

    return router
