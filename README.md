# VLTS-ROS: Route Intelligence

Fleet, trip and route management for godown-to-godown transport, with an optional
routing engine that finds and ranks the best road routes between two godowns and writes
an AI dispatch brief.

| Part | Tech | Folder |
|---|---|---|
| Web app | Angular 21 | [`frontend/`](frontend) |
| API | FastAPI + SQLite, JWT auth, role-based access | [`backend/`](backend) |
| Routing engine (optional) | OSRM (road routes) + Ollama (AI brief) | Docker services |

## Run it in 60 seconds

Needs **Node 22+** and **Docker or Python 3.10+**.

```bash
npm run setup           # once
npm start               # app + API              → http://localhost:4200
npm run start:full      # …plus OSRM + Ollama    → http://localhost:4200
```

| | Without routing engine | With routing engine |
|---|---|---|
| Dev, hot reload (port 4200) | `npm start` | `npm run start:full` |
| Docker, production build (port 8080) | `npm run start:docker` | `npm run start:docker:full` |

Everything works without the routing engine **except the route planner screen**. The first
`:full` run downloads a map and builds the road graph (10-30 min, ~8 GB RAM); after that it starts in seconds.

**Logging in:** the startup output prints the first admin (`admin@vlts.in` + a random password).
In development there are also demo users, e.g. `planner@vlts.demo` / `Demo@12345!`
(full list in [Getting started](docs/getting-started.md#logging-in)).

## Documentation

| Read this | When you want to |
|---|---|
| [Getting started](docs/getting-started.md) | install, run, log in, know what each command does |
| [Architecture](docs/architecture.md) | understand how the pieces fit and where a request goes |
| [Configuration](docs/configuration.md) | change ports, secrets, map region, CORS, seeding |
| [Routing engine](docs/routing-engine.md) | set up OSRM/Ollama, **change how routes are found and ranked** |
| [Backend guide](docs/backend.md) | add a table or endpoint, change permissions, run tests, back up the database |
| [Frontend guide](docs/frontend.md) | add a screen, understand auth and the API layer |
| [Deployment](docs/deployment.md) | go to production safely |
| [Troubleshooting](docs/troubleshooting.md) | fix an error |
| [API reference](docs/API.md) | endpoints and the role/permission matrix (live version: `/api/docs`) |

## Repository layout

```
VLTS-ROS/
├── frontend/           Angular app
├── backend/            FastAPI app, tests, seed + DB scripts, Dockerfile
├── legacy-web/         old standalone map page (optional)
├── docs/               this documentation
├── scripts/            setup/start logic (cross-platform Node)
├── docker-compose.yml  api, frontend, osrm, ollama (+ legacy-web)
├── .env.example        every setting with its default
└── package.json        all commands (also available via `make`)
```
