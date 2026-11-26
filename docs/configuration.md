# Configuration

All settings are environment variables, read from two files in the repo root. Both are created by `npm run setup`
and **both are git-ignored**.

| File | Holds | Edit it? |
|---|---|---|
| `.env` | settings (ports, flags, map region). Copied from `.env.example` | yes |
| `.env.local` | **secrets**: `JWT_SECRET_KEY`, `ADMIN_PASSWORD` (random, generated) | rarely |

Order of precedence: real environment variables, then `.env.local`, then `.env`, then built-in defaults.
After changing a value, restart (`Ctrl+C`, then your start command again; for Docker, `docker compose up -d --build`).

## Ports

| Variable | Default | Used by |
|---|---|---|
| `BACKEND_PORT` | `8000` | API, and Swagger at `/api/docs` |
| `DEV_PORT` | `4200` | Angular dev server (`npm start`) |
| `FRONTEND_PORT` | `8080` | UI in Docker (`npm run start:docker`) |
| `LEGACY_WEB_PORT` | `8081` | old standalone map page (`--profile legacy`) |
| `OSRM_PORT` | `5001` | OSRM on the host (5000 clashes with macOS AirPlay) |
| `OLLAMA_PORT` | `11434` | Ollama on the host |

Docker publishes the API, OSRM and Ollama on `127.0.0.1` only, so they are not exposed to your network.

## Pointing at a different backend

By default the UI talks to `http://localhost:BACKEND_PORT`. To use a backend running elsewhere, uncomment in `.env`:

```
BACKEND_URL=https://api.example.com        # for `npm start` (dev proxy)
DOCKER_BACKEND_URL=https://api.example.com # for the Docker UI (nginx proxy)
```

## Backend settings

| Variable | Default | Meaning |
|---|---|---|
| `ENVIRONMENT` | `development` | `production` refuses `--reset` and demo seeding |
| `JWT_SECRET_KEY` | generated | **Required, 32+ chars.** The API refuses to start without it. Changing it logs everyone out |
| `ADMIN_EMAIL` | `admin@vlts.in` | login of the first admin |
| `ADMIN_PASSWORD` | generated | first admin's password, 10+ chars. Only used when that user is first created; afterwards change it in the app |
| `ADMIN_NAME` | `Administrator` | display name of the first admin |
| `SEED_DEMO_DATA` | `true` | also create one demo user per role and **synthetic** trips. Set `false` for real use |
| `DEMO_PASSWORD` | `Demo@12345!` | password of the demo users |
| `ACCESS_TOKEN_MINUTES` | `15` | access token lifetime |
| `REFRESH_TOKEN_DAYS` | `7` | how long a session can be refreshed |
| `LOGIN_MAX_FAILURES` | `5` | failed logins before a lock |
| `LOGIN_LOCK_MINUTES` | `15` | length of that lock window |
| `CORS_ORIGINS` | `http://localhost:4200,http://localhost:8080` | browsers allowed to call the API cross-origin. Normally irrelevant because the UI proxies `/api` |
| `ENABLE_LEGACY_ENDPOINTS` | `false` | old public `/api/godowns` and `/api/route` for `legacy-web/`. They have **no login**, keep off unless you use that page |
| `DATABASE_URL` | set for you | `sqlite:///./vlts.db` locally, `sqlite:////data/vlts.db` in Docker |

## Routing engine settings

| Variable | Default | Meaning |
|---|---|---|
| `OSM_URL` | Geofabrik "western India" | map extract the road graph is built from. See [Routing engine](routing-engine.md#choosing-the-map) |
| `OLLAMA_MODEL` | `llama3.2:3b` | model that writes the dispatch brief |
| `OSRM_URL` | set for you | where the API reaches OSRM (`http://osrm:5000` in Docker, `http://localhost:OSRM_PORT` for a Python backend) |
| `OLLAMA_URL` | set for you | where the API reaches Ollama |

## Seed data

On first start the database is filled with:

- the 6 roles,
- the first admin,
- the godowns in `backend/godowns.json` (type and district for each are set in `GODOWN_DEFAULTS` in `backend/seed_data.py`),
- demo users and synthetic trips if `SEED_DEMO_DATA=true`.

Seeding only adds what's missing, so it's safe on every start. To add a godown for good, use the Godowns screen as an admin.
To change the starting list, edit `godowns.json`, then reset a development database with `npm run reset-db`.
