# Frontend guide

Angular 21, standalone components, signals, lazy-loaded routes, Leaflet maps. No UI framework; styles are in `src/styles.scss`.

```
frontend/src/app/
├── app.config.ts, app.routes.ts, app.ts
├── core/
│   ├── auth/       auth.service (login, refresh, /me, can()), auth.interceptor, auth.guards
│   ├── services/   api.service (REST helpers + error text), enum.service, confirm-dialog, motion
│   └── models/     vlts.models.ts: TypeScript types matching the API
├── layout/         app-shell: sidebar, top bar, user menu
├── shared/         leaflet-map component, skeleton-table
└── features/       one folder per screen
```

## Screens

The sidebar (`layout/app-shell.component.ts`) only shows items the signed-in user may read.

| Screen | Route | Permission needed |
|---|---|---|
| Dashboard | `/dashboard` | any signed-in user |
| Route Planner | `/route-planner` | `route_planner` (admin, planner). Needs the [routing engine](routing-engine.md) |
| Trips & Playback | `/trips`, `/trips/:id` | `trips` |
| Trip Analysis | `/analysis` | `trip_analysis` |
| Godowns | `/godowns` | `godowns` |
| OD Pairs | `/od-pairs` | `od_pairs` |
| Routes & Tolls | `/routes` | `routes` |
| Vehicles & Fleet | `/fleet` | `vehicles` |
| Users & Sessions | `/admin/users` | `users` (admin) |
| Audit Logs | `/admin/audit-logs` | `audit_logs` (admin) |
| Models & Metrics | `/admin/models` | `model_runs` |
| Profile | `/profile` | any signed-in user |

## Talking to the API

Always through `ApiService` (`core/services/api.service.ts`), with relative URLs:

```ts
this.api.list<Vehicle>('vehicles', { page: 1, page_size: 25, q: 'GJ' })   // → Page<Vehicle>
this.api.create<Vehicle>('vehicles', payload)
this.api.update<Vehicle>('vehicles', id, { status: 'inactive' })
this.api.remove('vehicles', id)
```

- `extractApiError(err)` turns an API error into a human message (validation errors, 401/403/404, 429 for too many logins, network down).
- `authInterceptor` attaches the bearer token and, on a `401`, refreshes once (shared across simultaneous requests) and retries.
- Types live in `core/models/vlts.models.ts`. When the backend schema changes, change them here.

## Auth and permissions in the UI

```ts
auth.can('vehicles', 'create')     // use in templates: @if (auth.can('vehicles','create')) { <button…> }
```

Guards in `app.routes.ts`: `authGuard` (must be signed in), `guestGuard` (login page only when signed out),
`permissionGuard('resource', 'read')`, `roleGuard(...roles)`. **These only hide things.** The API enforces access, so never rely on the UI for security.

## Adding a screen

1. Create `features/<area>/<name>.component.ts` (standalone component; copy `features/network/fleet.component.ts` as a pattern: list, form modal, `auth.can(...)` for buttons).
2. Add types to `core/models/vlts.models.ts`.
3. Add a lazy route in `app.routes.ts` with `canActivate: [permissionGuard('<resource>', 'read')]`.
4. Add a sidebar item in `layout/app-shell.component.ts` with `resource: '<resource>'`.
5. The backend resource and its permission must already exist ([Backend guide](backend.md#adding-a-table-and-getting-full-crud)).

## Development

```bash
npm start                    # from the repo root: backend + UI at http://localhost:4200
cd frontend && npm start     # UI only; expects the API on BACKEND_PORT (default 8000)
npm run test:frontend        # unit tests (Vitest)
npm run build                # production build → frontend/dist/vlts-frontend/browser
```

The dev proxy is `frontend/proxy.conf.js`; it reads `BACKEND_URL` or `BACKEND_PORT` from the environment or the root `.env`.
The production nginx config is `frontend/docker/nginx.conf.template` (serves the app, falls back to `index.html` for deep links, forwards `/api/`).

Map screens load tiles from `tile.openstreetmap.org`, so the **browser** needs internet access for the map background.
