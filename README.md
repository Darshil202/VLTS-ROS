# VLTS Route Intelligence

FastAPI + SQLite backend, Angular frontend, OSRM routing and an Ollama-written dispatch brief, all in Docker.

## Requirements
Docker Desktop (Windows/Mac) or Docker Engine + Compose (Linux), plus `make`/bash. ~8 GB RAM free for the one-time map preprocessing, ~10 GB disk.

## Run
    make setup        # first time only: creates .env.local (secrets), downloads the map, starts everything
    make up           # every later time
- API docs (Swagger): http://localhost:8000/api/docs
- Old map page: http://localhost:8080

`make setup` / `make env` print the **first admin login** (`ADMIN_EMAIL` from `.env`, random password stored in `.env.local`). With `SEED_DEMO_DATA=true` (default in development) one demo user per role is also created, all with password `Demo@12345!`:

| Role | Email |
|---|---|
| admin | admin@vlts.demo |
| planner | planner@vlts.demo |
| monitoring_officer | monitor@vlts.demo |
| godown_manager (Ahmedabad) | manager.ahd@vlts.demo |
| fci_personnel (Vadodara) | fci.vad@vlts.demo |
| transporter | transporter1@vlts.demo, transporter2@vlts.demo |

**Before any real deployment:** set `ENVIRONMENT=production`, `SEED_DEMO_DATA=false`, `ENABLE_LEGACY_ENDPOINTS=false`, a real `CORS_ORIGINS`, and serve it over HTTPS.

## Layout
    api/
      main.py                 app assembly (CORS, routers, health)
      init_db.py              create tables / indexes   (--reset drops everything, dev only)
      seed_data.py            roles, first admin, godowns.json, optional demo data (--demo)
      verify_db.py            health check: tables, columns, indexes, SQLite pragmas, roles, admin
      docker-entrypoint.sh    init -> seed -> verify -> start uvicorn
      vlts/
        core/                 config, security (argon2 + JWT), roles, permissions matrix, enums
        db/                   engine + SQLite pragmas, ISO-8601/JSON column types
        models/               one SQLAlchemy model per table (26)
        schemas/              Pydantic request/response models
        services/             row-level scoping, audit log, login rate limit, OSRM planner
        api/crud.py           generic list/get/create/patch/delete(/restore) router factory
        api/hooks.py          business rules (OD-pair types, trip validation, admin lock-out guard...)
        api/v1/resources.py   THE registry: one line per table -> full CRUD
      tests/                  pytest suite (auth, roles, scoping, CRUD)
    docs/API.md               endpoint list + role matrix (generated)
    docs/ANGULAR_INTEGRATION.md

## Commands
    make test         # run the test-suite inside the container
    make verify-db    # database health check
    make seed         # (re)create demo data
    make reset-db     # development only: wipe and rebuild the database
    make logs

## How security works
1. `POST /api/v1/auth/login` -> 15-minute **access token** (JWT) + one-time-use **refresh token** (stored only as a SHA-256 hash). Passwords are hashed with argon2id.
2. Every request re-loads the user from the database: deactivating a user or changing their role works immediately, not when the token expires.
3. **Authorization has two layers.** (a) `core/permissions.py`: which roles may read/create/update/delete each resource (403 otherwise). (b) `services/scoping.py`: which rows a user may see - godown staff only their godown, transporters only their own vehicles and trips (404 otherwise).
4. Refresh-token reuse revokes all of that user's sessions; failed logins are rate-limited (5 per 15 min per e-mail and per IP); login errors never reveal whether an e-mail exists.
5. Logins, logouts, failed logins, and every create/update/delete are written to `audit_log` (admin-only, read-only).

## Changing things
- **Who can do what:** edit the matrix in `api/vlts/core/permissions.py` (and `services/scoping.py` for row limits).
- **New table:** model in `vlts/models/`, schemas in `vlts/schemas/`, one `Resource(...)` entry in `api/v1/resources.py`.
- **Godowns seed:** `api/godowns.json` (used by `seed_data.py`; delete the volume or use `make reset-db` to re-seed from scratch).
- **Region / model / scoring:** as before - `OSM_URL`, `OLLAMA_MODEL` in `.env`, `score()` in `api/vlts/services/osrm_planner.py`.
- **Database:** Docker volume `api-data` holds `/data/vlts.db`. Back it up with `make backup-db` (safe while the API runs; writes `./backup.db`).
