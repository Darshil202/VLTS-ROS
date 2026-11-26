# Architecture

## The big picture

```
                        ┌────────────────────────── your machine / server ───────────────────────────┐
                        │                                                                              │
  Browser ──► Angular UI ──── /api/* ────► FastAPI backend ──► SQLite database                         │
              dev  :4200   (dev proxy)      :8000   │            backend/vlts.db  (dev, Python)        │
              prod :8080   (nginx)                  │            api-data volume  (Docker)             │
                        │                           │                                                  │
                        │                           ├──► OSRM    road routes between two coordinates   │
                        │                           └──► Ollama  3-sentence AI dispatch brief          │
                        └──────────────────────────────────────────────────────────────────────────────┘
                                                      (OSRM and Ollama are optional)
```

- The **browser only talks to the UI's own origin**. Every API call is a relative `/api/...` URL, so there is no CORS
  configuration to get wrong. In dev, `frontend/proxy.conf.js` forwards `/api` to the backend; in Docker, nginx does
  (`frontend/docker/nginx.conf.template`).
- The **backend owns all data and all security**. The UI hides buttons the user can't use, but the API is what enforces it.
- **OSRM and Ollama are only called by the backend**, never by the browser.

## Request lifecycle

Example: a godown manager opens the trips list.

1. The Angular `authInterceptor` adds `Authorization: Bearer <access token>` to `GET /api/v1/trips`.
2. The backend decodes the token, then **re-loads the user from the database** (so a deactivated user or changed role takes
   effect immediately, not when the token expires).
3. **Layer 1, role check** (`core/permissions.py`): may `godown_manager` read `trips`? If not: `403`.
4. **Layer 2, row scope** (`services/scoping.py`): the query is narrowed to trips that start or end at this user's godown.
   A row outside the scope answers `404`, the same as a row that doesn't exist.
5. The generic CRUD router (`api/crud.py`) applies pagination, sorting, filters and returns the page.
6. For writes, a **hook** (`api/hooks.py`) validates business rules, and an **audit row** is written in the same transaction.

If the access token has expired (15 min), the first `401` makes the interceptor call `/auth/refresh` once (shared by all
concurrent requests), then retries. If refresh fails, the user is sent to the login page.

## Authentication

| Piece | Detail |
|---|---|
| Passwords | argon2id |
| Access token | JWT, 15 min (`ACCESS_TOKEN_MINUTES`) |
| Refresh token | random, **one-time use**, 7 days, stored only as a SHA-256 hash |
| Refresh reuse | reusing a refresh token revokes **all** of that user's sessions |
| Brute force | 5 failed logins per 15 min per e-mail and per IP, then `429`. In-memory, per process |
| Client storage | tokens live in `sessionStorage` (cleared when the tab closes) |
| Audit | logins, failures, logouts and every create/update/delete go to `audit_log` (admin read-only) |

## Roles

`admin`, `planner`, `monitoring_officer`, `godown_manager`, `fci_personnel`, `transporter`.
Godown manager and FCI personnel are tied to one godown; transporters to one transporter record.
The full matrix is in [API.md](API.md#who-can-do-what). `/auth/me` returns the user's permissions, which the UI
uses to build the menu and guard routes.

## Data model (26 tables)

| Group | Tables |
|---|---|
| Access | `roles`, `users`, `refresh_tokens`, `audit_log` |
| Network | `godowns`, `od_pairs` (origin→destination), `transporters`, `vehicles` |
| Operations | `trips`, `gps_points`, `trip_stops`, `geofence_events` |
| Route knowledge | `routes`, `route_stats`, `route_segments`, `route_weather_stats`, `route_time_stats`, `tolls`, `route_tolls`, `route_reports` |
| Analytics | `recommendations`, `trip_analysis`, `deviation_segments`, `model_runs`, `performance_metrics`, `weather_observations` |

SQLite runs in WAL mode with foreign keys on. Rows are soft-deleted (`is_deleted`) and admins can restore them.
`init_db.py` creates the tables; `verify_db.py` checks them at every Docker start.

## Where code lives

| Concern | Backend (`backend/vlts/`) | Frontend (`frontend/src/app/`) |
|---|---|---|
| Config | `core/config.py` | `app.config.ts` |
| Auth | `core/security.py`, `api/v1/auth.py` | `core/auth/` |
| Who can do what | `core/permissions.py`, `services/scoping.py` | `core/auth/auth.guards.ts`, `app.routes.ts` |
| Tables → endpoints | `models/`, `schemas/`, `api/v1/resources.py`, `api/crud.py` | `core/services/api.service.ts` |
| Business rules | `api/hooks.py` | forms in `features/` |
| Route finding | `services/osrm_planner.py`, `api/v1/planner.py` | `features/route-planner/` |
| Screens | n/a | `features/*`, shell in `layout/` |

## Design choices worth knowing

- **One registry, many endpoints.** `api/v1/resources.py` has one `Resource(...)` line per table and generates list/get/create/patch/delete/restore.
- **SQLite, one API worker.** Simple and fast for one site. The login rate limiter is in memory, so don't run several workers without moving it to shared storage (see [Deployment](deployment.md)).
- **Map tiles come from OpenStreetMap's public servers** in the browser, so the screens with maps need internet access on the client.
