# API reference

Generated from the running app. Interactive version: **http://localhost:8000/api/docs** (Swagger) or http://localhost:8080/api/docs through nginx.

All paths start with `/api/v1`. Every endpoint except `/auth/login`, `/auth/token`, `/auth/refresh`, `/auth/logout` and `/api/health` needs `Authorization: Bearer <access_token>`.

## Who can do what

`R` read, `C` create, `U` update, `D` delete. Reading is additionally **row-scoped** (see below).

| Resource | Admin | Planner | Monitor | G.Mgr | FCI | Transp. |
|---|---|---|---|---|---|---|
| `users` | RCUD | · | · | · | · | · |
| `roles` | RU | · | · | · | · | · |
| `audit_logs` | R | · | · | · | · | · |
| `godowns` | RCUD | R | R | R | R | R |
| `od_pairs` | RCUD | RCUD | R | R | R | · |
| `transporters` | RCUD | R | R | · | · | R |
| `vehicles` | RCUD | R | R | R | R | R |
| `trips` | RCUD | R | R | R | R | R |
| `gps_points` | RCD | R | R | R | R | R |
| `trip_stops` | RCUD | R | R | R | R | R |
| `geofence_events` | RCUD | R | R | R | R | R |
| `routes` | RCUD | RCUD | R | · | · | · |
| `route_stats` | RCUD | RCUD | · | · | · | · |
| `route_segments` | RCUD | RCUD | · | · | · | · |
| `route_weather_stats` | RCUD | RCUD | · | · | · | · |
| `route_time_stats` | RCUD | RCUD | · | · | · | · |
| `tolls` | RCUD | RCUD | · | · | · | · |
| `route_tolls` | RCUD | RCUD | · | · | · | · |
| `route_reports` | RCUD | RCUD | · | · | · | · |
| `recommendations` | RCUD | RC | R | · | · | · |
| `trip_analysis` | RCUD | R | R | · | · | · |
| `deviation_tagging` | U | U | U | · | · | · |
| `deviation_segments` | RCUD | R | R | · | · | · |
| `model_runs` | RCUD | R | · | · | · | · |
| `performance_metrics` | RCUD | R | · | · | · | · |
| `weather_observations` | RCUD | R | R | · | · | · |
| `route_planner` | R | R | · | · | · | · |

### Row-level scope (applied on top of the table above)

| Role | What rows they see |
|---|---|
| admin, planner, monitoring_officer | everything their table access allows |
| godown_manager, fci_personnel | only their own `godown_id`: that godown, OD pairs touching it, trips that start or end there (+ their GPS points, stops, events), vehicles used on those trips |
| transporter | only their own transporter record, vehicles, trips (+ GPS points, stops, events) and the godowns those trips start/end at |

A row outside your scope answers **404**, exactly like a row that does not exist. A role without access to the resource at all answers **403**.

## List endpoints

Every `GET /api/v1/<resource>` accepts `page` (1..), `page_size` (1..500, default 25), `sort` (e.g. `-created_at,name`), `q` (search, where available), the resource's own filters (listed in Swagger), `<datetime field>_from` / `_to` for time ranges, and `include_deleted=true` (admin only). Response:

```json
{ "items": [ ... ], "total": 130, "page": 1, "page_size": 25, "pages": 6 }
```

Errors are always `{"detail": "..."}` : 401 not logged in / token expired, 403 role not allowed, 404 not found (or not yours), 409 duplicate or still referenced, 422 invalid input, 429 too many login attempts.

## Endpoints

### Legacy (public, to be removed)

| Method | Path | What it does |
|---|---|---|
| GET | `/api/godowns` | Godowns |
| GET | `/api/route` | Route |

### Meta

| Method | Path | What it does |
|---|---|---|
| GET | `/api/health` | Health |
| GET | `/api/v1/meta/enums` | Allowed values for dropdowns |
| GET | `/api/v1/meta/roles` | Role slugs used by the system |

### Audit log

| Method | Path | What it does |
|---|---|---|
| GET | `/api/v1/audit-logs` | List audit log (paginated, filterable) |
| GET | `/api/v1/audit-logs/{item_id}` | Get one audit log |

### Authentication

| Method | Path | What it does |
|---|---|---|
| POST | `/api/v1/auth/change-password` | Change my password (signs out my other sessions) |
| POST | `/api/v1/auth/login` | Log in (JSON) - used by Angular |
| POST | `/api/v1/auth/logout` | Revoke a refresh token |
| POST | `/api/v1/auth/logout-all` | Revoke all my sessions |
| GET | `/api/v1/auth/me` | Who am I + what may I do (drives menu items in Angular) |
| PATCH | `/api/v1/auth/me` | Update my own name / phone |
| POST | `/api/v1/auth/refresh` | Swap a refresh token for a new access token + new refresh token (rotation) |
| POST | `/api/v1/auth/token` | Log in (OAuth2 form) - used by the Swagger 'Authorize' button |

### Deviation segments

| Method | Path | What it does |
|---|---|---|
| GET | `/api/v1/deviation-segments` | List deviation segments (paginated, filterable) |
| POST | `/api/v1/deviation-segments` | Create deviation segment |
| GET | `/api/v1/deviation-segments/{item_id}` | Get one deviation segment |
| PATCH | `/api/v1/deviation-segments/{item_id}` | Update deviation segment (only the fields you send) |
| DELETE | `/api/v1/deviation-segments/{item_id}` | Delete deviation segment |

### Geofence events

| Method | Path | What it does |
|---|---|---|
| GET | `/api/v1/geofence-events` | List geofence events (paginated, filterable) |
| POST | `/api/v1/geofence-events` | Create geofence event |
| GET | `/api/v1/geofence-events/{item_id}` | Get one geofence event |
| PATCH | `/api/v1/geofence-events/{item_id}` | Update geofence event (only the fields you send) |
| DELETE | `/api/v1/geofence-events/{item_id}` | Delete geofence event |

### Godowns

| Method | Path | What it does |
|---|---|---|
| GET | `/api/v1/godowns` | List godowns (paginated, filterable) |
| POST | `/api/v1/godowns` | Create godown |
| GET | `/api/v1/godowns/{item_id}` | Get one godown |
| PATCH | `/api/v1/godowns/{item_id}` | Update godown (only the fields you send) |
| DELETE | `/api/v1/godowns/{item_id}` | Delete godown (soft delete) |
| POST | `/api/v1/godowns/{item_id}/restore` | Restore a deleted godown |

### GPS points

| Method | Path | What it does |
|---|---|---|
| GET | `/api/v1/gps-points` | List gps points (paginated, filterable) |
| POST | `/api/v1/gps-points` | Create gps point |
| POST | `/api/v1/gps-points/bulk` | Ingest up to 5000 GPS points for one trip |
| GET | `/api/v1/gps-points/{item_id}` | Get one gps point |
| DELETE | `/api/v1/gps-points/{item_id}` | Delete gps point |

### Model runs

| Method | Path | What it does |
|---|---|---|
| GET | `/api/v1/model-runs` | List model runs (paginated, filterable) |
| POST | `/api/v1/model-runs` | Create model run |
| GET | `/api/v1/model-runs/{item_id}` | Get one model run |
| PATCH | `/api/v1/model-runs/{item_id}` | Update model run (only the fields you send) |
| DELETE | `/api/v1/model-runs/{item_id}` | Delete model run (soft delete) |
| POST | `/api/v1/model-runs/{item_id}/restore` | Restore a deleted model run |

### OD pairs

| Method | Path | What it does |
|---|---|---|
| GET | `/api/v1/od-pairs` | List od pairs (paginated, filterable) |
| POST | `/api/v1/od-pairs` | Create od pair |
| GET | `/api/v1/od-pairs/{item_id}` | Get one od pair |
| PATCH | `/api/v1/od-pairs/{item_id}` | Update od pair (only the fields you send) |
| DELETE | `/api/v1/od-pairs/{item_id}` | Delete od pair (soft delete) |
| POST | `/api/v1/od-pairs/{item_id}/restore` | Restore a deleted od pair |

### Performance metrics

| Method | Path | What it does |
|---|---|---|
| GET | `/api/v1/performance-metrics` | List performance metrics (paginated, filterable) |
| POST | `/api/v1/performance-metrics` | Create performance metric |
| GET | `/api/v1/performance-metrics/{item_id}` | Get one performance metric |
| PATCH | `/api/v1/performance-metrics/{item_id}` | Update performance metric (only the fields you send) |
| DELETE | `/api/v1/performance-metrics/{item_id}` | Delete performance metric |

### Recommendations

| Method | Path | What it does |
|---|---|---|
| GET | `/api/v1/recommendations` | List recommendations (paginated, filterable) |
| POST | `/api/v1/recommendations` | Create recommendation |
| GET | `/api/v1/recommendations/{item_id}` | Get one recommendation |
| PATCH | `/api/v1/recommendations/{item_id}` | Update recommendation (only the fields you send) |
| DELETE | `/api/v1/recommendations/{item_id}` | Delete recommendation (soft delete) |
| POST | `/api/v1/recommendations/{item_id}/restore` | Restore a deleted recommendation |

### Roles

| Method | Path | What it does |
|---|---|---|
| GET | `/api/v1/roles` | List roles (paginated, filterable) |
| GET | `/api/v1/roles/{item_id}` | Get one role |
| PATCH | `/api/v1/roles/{item_id}` | Update role (only the fields you send) |

### Route planner

| Method | Path | What it does |
|---|---|---|
| GET | `/api/v1/route-planner/routes` | Up to 3 candidate routes between two godowns, scored, with an optional AI brief |

### Route reports

| Method | Path | What it does |
|---|---|---|
| GET | `/api/v1/route-reports` | List route reports (paginated, filterable) |
| POST | `/api/v1/route-reports` | Create route report |
| GET | `/api/v1/route-reports/{item_id}` | Get one route report |
| PATCH | `/api/v1/route-reports/{item_id}` | Update route report (only the fields you send) |
| DELETE | `/api/v1/route-reports/{item_id}` | Delete route report (soft delete) |
| POST | `/api/v1/route-reports/{item_id}/restore` | Restore a deleted route report |

### Route segments

| Method | Path | What it does |
|---|---|---|
| GET | `/api/v1/route-segments` | List route segments (paginated, filterable) |
| POST | `/api/v1/route-segments` | Create route segment |
| GET | `/api/v1/route-segments/{item_id}` | Get one route segment |
| PATCH | `/api/v1/route-segments/{item_id}` | Update route segment (only the fields you send) |
| DELETE | `/api/v1/route-segments/{item_id}` | Delete route segment |

### Route statistics

| Method | Path | What it does |
|---|---|---|
| GET | `/api/v1/route-stats` | List route statistics (paginated, filterable) |
| POST | `/api/v1/route-stats` | Create route stat |
| GET | `/api/v1/route-stats/{item_id}` | Get one route stat |
| PATCH | `/api/v1/route-stats/{item_id}` | Update route stat (only the fields you send) |
| DELETE | `/api/v1/route-stats/{item_id}` | Delete route stat |

### Route time statistics

| Method | Path | What it does |
|---|---|---|
| GET | `/api/v1/route-time-stats` | List route time statistics (paginated, filterable) |
| POST | `/api/v1/route-time-stats` | Create route time stat |
| GET | `/api/v1/route-time-stats/{item_id}` | Get one route time stat |
| PATCH | `/api/v1/route-time-stats/{item_id}` | Update route time stat (only the fields you send) |
| DELETE | `/api/v1/route-time-stats/{item_id}` | Delete route time stat |

### Route tolls

| Method | Path | What it does |
|---|---|---|
| GET | `/api/v1/route-tolls` | List route tolls (paginated, filterable) |
| POST | `/api/v1/route-tolls` | Create route toll |
| GET | `/api/v1/route-tolls/{item_id}` | Get one route toll |
| PATCH | `/api/v1/route-tolls/{item_id}` | Update route toll (only the fields you send) |
| DELETE | `/api/v1/route-tolls/{item_id}` | Delete route toll |

### Route weather statistics

| Method | Path | What it does |
|---|---|---|
| GET | `/api/v1/route-weather-stats` | List route weather statistics (paginated, filterable) |
| POST | `/api/v1/route-weather-stats` | Create route weather stat |
| GET | `/api/v1/route-weather-stats/{item_id}` | Get one route weather stat |
| PATCH | `/api/v1/route-weather-stats/{item_id}` | Update route weather stat (only the fields you send) |
| DELETE | `/api/v1/route-weather-stats/{item_id}` | Delete route weather stat |

### Routes

| Method | Path | What it does |
|---|---|---|
| GET | `/api/v1/routes` | List routes (paginated, filterable) |
| POST | `/api/v1/routes` | Create route |
| GET | `/api/v1/routes/{item_id}` | Get one route |
| PATCH | `/api/v1/routes/{item_id}` | Update route (only the fields you send) |
| DELETE | `/api/v1/routes/{item_id}` | Delete route (soft delete) |
| POST | `/api/v1/routes/{item_id}/restore` | Restore a deleted route |

### Tolls

| Method | Path | What it does |
|---|---|---|
| GET | `/api/v1/tolls` | List tolls (paginated, filterable) |
| POST | `/api/v1/tolls` | Create toll |
| GET | `/api/v1/tolls/{item_id}` | Get one toll |
| PATCH | `/api/v1/tolls/{item_id}` | Update toll (only the fields you send) |
| DELETE | `/api/v1/tolls/{item_id}` | Delete toll (soft delete) |
| POST | `/api/v1/tolls/{item_id}/restore` | Restore a deleted toll |

### Transporters

| Method | Path | What it does |
|---|---|---|
| GET | `/api/v1/transporters` | List transporters (paginated, filterable) |
| POST | `/api/v1/transporters` | Create transporter |
| GET | `/api/v1/transporters/{item_id}` | Get one transporter |
| PATCH | `/api/v1/transporters/{item_id}` | Update transporter (only the fields you send) |
| DELETE | `/api/v1/transporters/{item_id}` | Delete transporter (soft delete) |
| POST | `/api/v1/transporters/{item_id}/restore` | Restore a deleted transporter |

### Trip analysis

| Method | Path | What it does |
|---|---|---|
| GET | `/api/v1/trip-analysis` | List trip analysis (paginated, filterable) |
| POST | `/api/v1/trip-analysis` | Create trip analysis |
| PATCH | `/api/v1/trip-analysis/{analysis_id}/deviation-reason` | Officials tag WHY a trip deviated (the only field they may change) |
| GET | `/api/v1/trip-analysis/{item_id}` | Get one trip analysis |
| PATCH | `/api/v1/trip-analysis/{item_id}` | Update trip analysis (only the fields you send) |
| DELETE | `/api/v1/trip-analysis/{item_id}` | Delete trip analysis (soft delete) |
| POST | `/api/v1/trip-analysis/{item_id}/restore` | Restore a deleted trip analysis |

### Trip stops

| Method | Path | What it does |
|---|---|---|
| GET | `/api/v1/trip-stops` | List trip stops (paginated, filterable) |
| POST | `/api/v1/trip-stops` | Create trip stop |
| GET | `/api/v1/trip-stops/{item_id}` | Get one trip stop |
| PATCH | `/api/v1/trip-stops/{item_id}` | Update trip stop (only the fields you send) |
| DELETE | `/api/v1/trip-stops/{item_id}` | Delete trip stop |

### Trips

| Method | Path | What it does |
|---|---|---|
| GET | `/api/v1/trips` | List trips (paginated, filterable) |
| POST | `/api/v1/trips` | Create trip |
| GET | `/api/v1/trips/{item_id}` | Get one trip |
| PATCH | `/api/v1/trips/{item_id}` | Update trip (only the fields you send) |
| DELETE | `/api/v1/trips/{item_id}` | Delete trip (soft delete) |
| POST | `/api/v1/trips/{item_id}/restore` | Restore a deleted trip |
| GET | `/api/v1/trips/{trip_id}/track` | All GPS points of a trip in time order (for map playback) |

### Users

| Method | Path | What it does |
|---|---|---|
| GET | `/api/v1/users` | List users (paginated, filterable) |
| POST | `/api/v1/users` | Create user |
| GET | `/api/v1/users/{item_id}` | Get one user |
| PATCH | `/api/v1/users/{item_id}` | Update user (only the fields you send) |
| DELETE | `/api/v1/users/{item_id}` | Delete user (soft delete) |
| POST | `/api/v1/users/{item_id}/restore` | Restore a deleted user |
| POST | `/api/v1/users/{user_id}/reset-password` | Admin sets a new password for a user (signs them out everywhere) |
| GET | `/api/v1/users/{user_id}/sessions` | List a user's refresh-token sessions |
| DELETE | `/api/v1/users/{user_id}/sessions` | Revoke all of a user's sessions |

### Vehicles

| Method | Path | What it does |
|---|---|---|
| GET | `/api/v1/vehicles` | List vehicles (paginated, filterable) |
| POST | `/api/v1/vehicles` | Create vehicle |
| GET | `/api/v1/vehicles/{item_id}` | Get one vehicle |
| PATCH | `/api/v1/vehicles/{item_id}` | Update vehicle (only the fields you send) |
| DELETE | `/api/v1/vehicles/{item_id}` | Delete vehicle (soft delete) |
| POST | `/api/v1/vehicles/{item_id}/restore` | Restore a deleted vehicle |

### Weather observations

| Method | Path | What it does |
|---|---|---|
| GET | `/api/v1/weather-observations` | List weather observations (paginated, filterable) |
| POST | `/api/v1/weather-observations` | Create weather observation |
| GET | `/api/v1/weather-observations/{item_id}` | Get one weather observation |
| PATCH | `/api/v1/weather-observations/{item_id}` | Update weather observation (only the fields you send) |
| DELETE | `/api/v1/weather-observations/{item_id}` | Delete weather observation |
