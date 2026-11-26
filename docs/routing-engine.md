# Routing engine

The routing engine answers: *"what are the best road routes between godown A and godown B?"* It is optional. Without it,
only the **Route Planner** screen is unavailable.

## How it works

```
Route Planner screen ──► GET /api/v1/route-planner/routes?origin_godown_id=1&destination_godown_id=2
                              │  (needs role admin or planner)
                              ▼
                  backend/vlts/api/v1/planner.py       loads both godowns' coordinates
                              ▼
                  backend/vlts/services/osrm_planner.py
                     1. asks OSRM for up to 3 alternative driving routes
                     2. scores each:   score = minutes + 0.05 × km       (lower is better)
                     3. sorts by score, labels them Route A, B, C; A is marked best
                     4. asks Ollama for a 3-sentence dispatch brief
                     5. caches the result for that godown pair
```

| Part | Role | Where |
|---|---|---|
| **OSRM** | does the real road routing on a preprocessed map | Docker service `osrm` |
| **Ollama** | runs a small LLM that writes the brief | Docker service `ollama` |
| **Planner code** | scoring, ranking, caching, glue | `backend/vlts/services/osrm_planner.py` |

If Ollama is missing, routes still work and `brief` is `null`. If OSRM is missing, the API answers `503 Routing engine not reachable`.

## Setting it up

The easy way: `npm run start:full` (or `npm run start:docker:full`). On first use it does everything below. Needs Docker.

**One-time cost:** ~8 GB free RAM, ~10 GB disk, 10-30 minutes. If `osrm-extract` fails, you almost certainly ran out of RAM; use a smaller map.

By hand, without Node:

```bash
mkdir -p data/osrm
curl -L -o data/osrm/map.osm.pbf https://download.geofabrik.de/asia/india/western-zone-latest.osm.pbf
docker compose --profile routing-setup run --rm osrm-extract
docker compose --profile routing-setup run --rm osrm-partition
docker compose --profile routing-setup run --rm osrm-customize
docker compose --profile routing up -d osrm ollama
docker compose exec ollama ollama pull llama3.2:3b
```

Check it: with the API running, open http://localhost:8000/api/docs, log in, and call `GET /route-planner/routes`.

### Choosing the map

`OSM_URL` in `.env` is a Geofabrik extract. Pick the **smallest region that covers all your godowns**; a bigger map needs more RAM
and disk and is slower to build. Browse regions at https://download.geofabrik.de. To switch regions:

```bash
rm -rf data/osrm
# change OSM_URL in .env
npm run setup:routing
```

## Changing how routes are found

Everything below is in `backend/vlts/services/osrm_planner.py` unless noted. **Restart the backend after any change**
(it also clears the in-memory cache).

| Goal | Change |
|---|---|
| Rank differently (prefer fewer km, penalise something) | `score(minutes, km)`. Default `minutes + 0.05 * km`; raise `0.05` to favour shorter distance |
| More or fewer alternatives | `"alternatives": "3"` in the OSRM request in `find_routes()`. OSRM only returns what exists on the map |
| Different "main roads" shown | `top_roads(steps, n=3)` |
| Different AI brief | the prompt in `make_brief()`. Keep "use ONLY the numbers and roads in this JSON" to stop the model inventing facts |
| Different model | `OLLAMA_MODEL` in `.env`, then `docker compose exec ollama ollama pull <model>` |
| **Trucks instead of cars** (speeds, road restrictions, turn penalties) | the OSRM *profile*, not the Python. The `osrm-extract` service in `docker-compose.yml` uses `/opt/car.lua`. Write your own profile (usually a modified copy of OSRM's `car.lua` with your vehicle's limits), mount it into that container, point `osrm-extract` at it, then delete `data/osrm/*.osrm*` and rebuild |
| Avoid tolls, ferries, motorways | add `"exclude": "toll"` (or `motorway`, `ferry`) to the OSRM `params`. The default car profile defines these classes |
| Use real trip history in the ranking | extend `score()` or `find_routes()` to read `route_stats` from the database (see [Backend guide](backend.md)). The tables already exist |

### Adding a field to each route

1. Add it in the `routes.append({...})` block in `find_routes()`.
2. Add it to `PlannedRouteOption` in `frontend/src/app/core/models/vlts.models.ts`.
3. Show it in `frontend/src/app/features/route-planner/route-planner.component.ts`.

Changing only the ranking or settings needs **no frontend change**: it displays whatever the API returns and highlights the route marked `best`.

## Operating notes

- **Cache:** results are kept in memory per godown pair until the backend restarts. A route is fetched once, then served instantly.
- **Where the map data lives:** `data/osrm/` (git-ignored). Ollama's models live in the `ollama-models` Docker volume.
- **Memory at runtime:** OSRM serving a regional map needs far less than the build, typically a few GB. Ollama with a 3B model needs roughly 2-4 GB.
- **GPU:** to run Ollama on an NVIDIA GPU, uncomment the `deploy:` block under `ollama` in `docker-compose.yml`.
- **Legacy standalone page:** `legacy-web/` is the original single-page demo. It uses the same planner through public endpoints that are disabled by default; see [Configuration](configuration.md).
