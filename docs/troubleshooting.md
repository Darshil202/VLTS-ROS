# Troubleshooting

Find your symptom, apply the fix.

## Startup

| Symptom | Cause and fix |
|---|---|
| `JWT_SECRET_KEY is missing or shorter than 32 characters` | The API has no secret. `npm run setup` creates it in `.env.local`. With plain Docker, the current image generates one itself; rebuild with `docker compose up --build`. |
| `Node … is too old` | Install Node 22 LTS, or skip Node: `docker compose up --build`. |
| `Docker not found` / `routing engine needs Docker running` | Start Docker Desktop (or the Docker service), then retry. Without Docker use `npm start` (Python backend), which doesn't need it. |
| `No Docker and no Python 3.10+ found` | Install one of them. The backend can't start without either. |
| `Port … is already in use` | Change `DEV_PORT`, `BACKEND_PORT`, `FRONTEND_PORT`, `OSRM_PORT` or `OLLAMA_PORT` in `.env`. On macOS, port 5000 is AirPlay, which is why OSRM defaults to 5001. |
| `docker compose` warns *"configured to build using Bake, but buildx isn't installed"* | Harmless. Docker falls back to its classic builder. Install the `docker-buildx` plugin to silence it. |
| API container `unhealthy`, `dependency failed to start` | Run `docker compose logs api`. The first error is the real cause (usually a bad value in `.env`). |
| `ADMIN_PASSWORD must be at least 10 characters` | Fix `ADMIN_PASSWORD` in `.env.local`. |

## Logging in and data

| Symptom | Cause and fix |
|---|---|
| Page loads, login fails with "Unable to reach the server" | The backend isn't running. Look at the `npm start` output (it prints whether the backend came up) or `docker compose ps`. |
| "Incorrect email or password" for the admin | The password is in `.env.local` (`ADMIN_PASSWORD`), or the container log if it was generated. It is only applied when the admin is **first created**; changing it later in `.env.local` doesn't update an existing user. Reset with `npm run reset-db` (dev) or the *reset password* action in Users & Sessions. |
| "Too many login attempts" (429) | 5 failures lock that e-mail and IP for 15 minutes. Wait, or restart the backend to clear the counters. |
| Demo users can't log in | `SEED_DEMO_DATA` was `false` when the database was first seeded. Run `npm run reset-db` (dev) or set it to `true` on a fresh database. |
| "Your session has expired" | Normal after 7 days, or after the `JWT_SECRET_KEY` changed, or after an admin deactivated the user or changed their role (which signs them out). Sign in again. |
| Menu items missing / `/forbidden` | Working as designed: that role lacks the permission. Check [API.md](API.md#who-can-do-what) and sign in as the right role. |
| A record "doesn't exist" for a godown manager or transporter | Row scope: they only see their own godown/vehicles/trips. Ask an admin to check the user's `godown_id` / `transporter_id`. |

## Route planner and routing engine

| Symptom | Cause and fix |
|---|---|
| "Routing engine not reachable" (503) | OSRM isn't running. Start with `npm run start:full`, or `docker compose --profile routing up -d osrm`. |
| `osrm` container restarts in a loop | The map isn't preprocessed. Run `npm run setup:routing`, or the manual steps in [Routing engine](routing-engine.md#setting-it-up). |
| `osrm-extract` fails or is killed | Out of RAM. Use a smaller `OSM_URL`, `rm -rf data/osrm`, run `npm run setup:routing`. Docker Desktop: raise its memory limit in settings. |
| "No route: NoRoute" (404) | A godown's coordinates are outside the map, or not near a road. Check the godown's latitude/longitude and that `OSM_URL` covers it. |
| Routes shown but no AI brief | Ollama isn't running or the model isn't pulled: `docker compose exec ollama ollama pull llama3.2:3b`. Routes work without it. |
| Edited `score()` but results didn't change | Restart the backend; results are cached in memory per godown pair. |
| Map screens show grey tiles | The browser can't reach `tile.openstreetmap.org` (offline or blocked). |

## Docker housekeeping

```bash
docker compose ps                 # what's running
docker compose logs -f api        # follow the API log   (or: npm run logs)
npm run stop                      # stop everything
docker compose down -v            # stop AND delete volumes (database, Ollama models) - destructive
```

**Start completely fresh (development):** `npm run stop`, delete `.env`, `.env.local`, `data/`, `backend/.venv`,
`backend/vlts.db*`, `frontend/node_modules`, then `docker volume rm vlts-ros_api-data`.
