# Getting started

## Prerequisites

| You need | For |
|---|---|
| **Node 22+** ([nodejs.org](https://nodejs.org)) | all `npm` commands, the Angular dev server |
| **Docker** (Desktop on Windows/macOS, Engine + Compose v2 on Linux) **or Python 3.10+** | running the backend. Docker is preferred; Python is the fallback |
| **Docker** (required, no fallback) | the routing engine (OSRM + Ollama) |
| ~8 GB free RAM, ~10 GB disk | only for the one-time routing-engine map build |

No Node? You can run everything with plain Docker, see [Without Node](#without-node-plain-docker).

## First run

```bash
npm run setup
```

This is safe to repeat. It:

1. checks your Node version,
2. creates `.env` (settings) from `.env.example`,
3. creates `.env.local` with a **random JWT secret and first-admin password** (never committed),
4. installs the frontend packages,
5. prepares the backend: nothing to do for Docker (the image builds on first start), or a Python virtual environment in `backend/.venv` if Docker isn't running.

It does **not** build the routing engine. That happens on first use of `start:full`.

## Starting the app

Four ways, depending on two choices: *dev or Docker*, and *with or without the routing engine*.

| | Without OSRM + Ollama | With OSRM + Ollama |
|---|---|---|
| **Dev**: hot reload, http://localhost:4200 | `npm start` | `npm run start:full` |
| **Docker**: production build, http://localhost:8080 | `npm run start:docker` | `npm run start:docker:full` |

**Dev mode** starts the backend (in Docker if Docker is running, otherwise with Python; force Python with
`npm start -- --local`), then the Angular dev server. Edit frontend code and the browser reloads.
Ctrl+C stops everything it started. The API is at http://localhost:8000 and its interactive docs at
http://localhost:8000/api/docs.

**Docker mode** builds both images and serves the compiled UI through nginx, which also forwards `/api` to the API.
This is what you'd deploy.

**With the routing engine**, the first run downloads a map and preprocesses it (10-30 minutes, ~8 GB RAM) and pulls
the Ollama model. Later runs start in seconds. See [Routing engine](routing-engine.md).

**Without the routing engine**, everything works except the route planner screen, which reports
"Routing engine not reachable".

## Logging in

**Admin.** `admin@vlts.in` (change with `ADMIN_EMAIL`). The password is random and printed at startup. It is stored in
`.env.local` (`ADMIN_PASSWORD`), or in the Docker volume when you started with plain `docker compose`.

**Demo users.** With `SEED_DEMO_DATA=true` (the default in development) one user per role is created, all with
password `Demo@12345!`, plus synthetic vehicles and trips:

| Role | Email | Sees |
|---|---|---|
| admin | admin@vlts.demo | everything, plus user/audit/model admin |
| planner | planner@vlts.demo | routes, recommendations, route planner, analytics |
| monitoring_officer | monitor@vlts.demo | trips, trip analysis, deviations |
| godown_manager | manager.ahd@vlts.demo | only the Ahmedabad godown's data |
| fci_personnel | fci.vad@vlts.demo | read-only, Vadodara godown only |
| transporter | transporter1@vlts.demo, transporter2@vlts.demo | only their own vehicles and trips |

Log in as different roles to see how the menu and data change. Details in [Backend guide: permissions](backend.md#permissions).

## Without Node (plain Docker)

```bash
docker compose up --build                       # API + UI → http://localhost:8080
docker compose --profile routing up --build     # + OSRM + Ollama (build the map first, see Routing engine)
```

With no `.env.local`, the API creates its own JWT secret and admin password on first start, stores them in the
`api-data` volume and prints the login in its log (`docker compose logs api`).

## Command reference

| Command | What it does |
|---|---|
| `npm run setup` | one-time setup, safe to repeat. `-- --routing` also builds the routing engine now; `-- --force` reinstalls packages |
| `npm start` | dev: backend + UI, no routing engine |
| `npm run start:full` | dev: backend + UI + OSRM + Ollama |
| `npm run start:docker` | Docker production build, no routing engine |
| `npm run start:docker:full` | Docker production build + OSRM + Ollama |
| `npm run setup:routing` | build/start only the routing engine |
| `npm run stop` | stop all Docker services |
| `npm run logs` | follow the API log (Docker) |
| `npm test` | frontend unit tests + backend tests |
| `npm run test:frontend` / `npm run test:backend` | one or the other |
| `npm run reset-db` | **dev only:** wipe the database and re-seed it |
| `npm run build` | production build of the frontend |

`make setup`, `make start`, `make full`, `make docker`, `make docker-full`, `make test` do the same if you have `make`.
