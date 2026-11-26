# Backend guide

FastAPI + SQLAlchemy 2 + SQLite. Python 3.12 in Docker (3.10+ works locally).

```
backend/
├── main.py                 app assembly: CORS, security headers, /api/health, routers
├── init_db.py              create tables/indexes   (--reset drops everything, dev only)
├── seed_data.py            roles, first admin, godowns.json, optional demo data (--demo)
├── verify_db.py            health check: tables, columns, indexes, SQLite pragmas, roles, admin
├── godowns.json            starting godown list
├── docker-entrypoint.sh    secrets → init → seed → verify → uvicorn
├── tests/                  pytest suite
└── vlts/
    ├── core/               config, security (argon2 + JWT), roles, permission matrix, enums
    ├── db/                 engine + SQLite pragmas, ISO-8601 / JSON column types
    ├── models/             one SQLAlchemy model per table
    ├── schemas/            Pydantic request/response models
    ├── services/           row scoping, audit log, login rate limit, OSRM planner
    └── api/
        ├── crud.py         generic list/get/create/patch/delete/restore router factory
        ├── hooks.py        business rules
        ├── deps.py         auth + permission dependencies
        └── v1/             auth, users, special endpoints, planner, legacy, and resources.py (the registry)
```

Interactive API docs while running: http://localhost:8000/api/docs. Endpoint list: [API.md](API.md).

## Permissions

Two layers; a request must pass both.

**1. Which roles may use a resource at all** — `vlts/core/permissions.py`:

```python
"vehicles": _p(read=_ALL, write=_ADMIN),          # everyone reads, only admin writes
"routes":   _p(read=_HQ,  write=_ADMIN_PLANNER),  # head office reads, admin+planner write
```

`read` and `write` take sets of roles; `write` covers create, update and delete unless you give `create=`, `update=` or `delete=`
separately. Failing this layer answers `403`. The UI reads the result from `/auth/me`, so menus and buttons update by themselves.

**2. Which rows a user may see** — `vlts/services/scoping.py`: head-office roles see everything their table access allows;
godown managers and FCI personnel only their godown's data; transporters only their own vehicles and trips. A row outside the
scope answers `404`. A user missing the id they are scoped by (e.g. a godown manager with no godown) sees **nothing**, never everything.

## Adding a table (and getting full CRUD)

1. **Model** in `vlts/models/<file>.py`, using the mixins in `vlts/db/base.py` (`IdMixin`, `TimestampMixin`, `SoftDeleteMixin`).
   Export it from `vlts/models/__init__.py`.
2. **Schemas** in `vlts/schemas/<file>.py`: `Read`, `Create`, `Update`.
3. **Registry line** in `vlts/api/v1/resources.py`:
   ```python
   Resource("depots", "/depots", "Depots", Depot, R.DepotRead, R.DepotCreate, R.DepotUpdate,
            singular="depot", filter_fields=("district",), search_fields=("name",))
   ```
   This generates list (paginated, sortable, filterable, searchable), get, create, patch, delete and restore.
4. **Permissions**: add `"depots": _p(...)` in `core/permissions.py`. Every resource key must exist there.
5. **Row scope** (if some roles should see only some rows): write a function in `services/scoping.py` and pass `scope=S.scope_depots`.
6. **Business rules** (if needed): add `before_create` / `before_update` / `before_delete` hooks in `api/hooks.py`.
   A hook receives `Ctx(db, user)` and the data, returns the data (possibly modified) or raises `HTTPException`.
7. Restart the backend: `init_db.py` runs at every start and creates the missing table without touching existing data (changing an *existing* table is different, see [Deployment](deployment.md#database-changes)). Then add tests in `tests/`.
8. Frontend: see [Frontend guide](frontend.md#adding-a-screen).

Writing endpoints (anything not plain CRUD) go in `vlts/api/v1/special.py`, protected with `Depends(require("<resource>", Action.X))`.

## Database

- **SQLite** in WAL mode with foreign keys on. File: `backend/vlts.db` (Python run) or `/data/vlts.db` in the `api-data` Docker volume.
- **Soft delete:** deleting sets `is_deleted`; admins can list with `include_deleted=true` and `POST /<resource>/{id}/restore`.
- **Reset (development only):** `npm run reset-db`. Refused when `ENVIRONMENT=production`.
- **Health check:** `docker compose exec api python verify_db.py` (or `python verify_db.py` inside `backend/` with the venv active).
- **No migration tool yet.** `init_db.py` only creates missing tables; it does not alter existing ones. See [Deployment](deployment.md#database-changes).

### Backup

Docker (safe while running):

```bash
docker compose exec api python -c "import sqlite3; s=sqlite3.connect('/data/vlts.db'); d=sqlite3.connect('/data/backup.db'); s.backup(d); d.close()"
docker compose cp api:/data/backup.db ./backup.db
```

Local Python run: stop the backend and copy `backend/vlts.db` (and its `-wal`/`-shm` files if present), or use `sqlite3 vlts.db ".backup backup.db"`.

## Tests

```bash
npm run test:backend        # creates backend/.venv if needed, installs test deps, runs pytest
```

Or inside `backend/` with the venv active: `pytest -q`. Tests use a throw-away SQLite database and cover login/refresh/rate-limit,
the role matrix, row scoping and CRUD. The route planner is not covered because it needs a live OSRM.

## Running the backend on its own

```bash
cd backend
python3 -m venv .venv && . .venv/bin/activate        # Windows: .venv\Scripts\activate
pip install -r requirements.txt
export JWT_SECRET_KEY=$(openssl rand -hex 32) ADMIN_EMAIL=admin@vlts.in ADMIN_PASSWORD=change-me-please
python init_db.py && python seed_data.py --demo
uvicorn main:app --reload --port 8000
```
