# Deployment

The Docker setup (`docker-compose.yml`) is the intended way to deploy: one `api` container (FastAPI + SQLite) and one
`frontend` container (nginx serving the compiled app and forwarding `/api` to the API).

## Production checklist

Do all of these before real users or real data:

- [ ] **`ENVIRONMENT=production`** in `.env`.
- [ ] **`SEED_DEMO_DATA=false`.** (With `ENVIRONMENT=production` and demo seeding left on, the API refuses to seed and the container fails to start.) Demo users have a publicly known password and the trips are synthetic. If a database was ever seeded with demo data, delete those users (or start from a fresh volume).
- [ ] **`ENABLE_LEGACY_ENDPOINTS=false`** (the default): those endpoints have no login.
- [ ] **Strong secrets.** Set your own `JWT_SECRET_KEY` (`openssl rand -hex 32`) and `ADMIN_PASSWORD` (10+ chars) in `.env.local`, or let the container generate them and read them from its first log. Keep them out of git.
- [ ] **Change the admin password** after first login (Profile screen).
- [ ] **HTTPS.** The bundled nginx speaks plain HTTP. Put a TLS-terminating reverse proxy in front (Caddy, Traefik, nginx, a cloud load balancer) that forwards to `FRONTEND_PORT`. Passwords and tokens must never cross the network unencrypted. The API trusts `X-Forwarded-*` headers from the proxy.
- [ ] **`CORS_ORIGINS`** set to your real site URL(s) if anything calls the API cross-origin; otherwise it can stay as is, since the UI proxies `/api`.
- [ ] **Only the UI port is public.** The API, OSRM and Ollama are published on `127.0.0.1` only, which is what you want. Don't change that.
- [ ] **Backups** scheduled (below).

## Deploying

On the server (needs Docker + Compose v2, no Node required):

```bash
git clone <your repo> && cd VLTS-ROS
cp .env.example .env            # edit: ENVIRONMENT, SEED_DEMO_DATA, ports…
docker compose up -d --build                      # API + UI
# or, with the routing engine (after building the map once, see Routing engine):
docker compose --profile routing up -d --build
docker compose logs api | grep "First admin"      # only if you let it generate the password
```

Containers restart automatically (`restart: unless-stopped`). The database lives in the `api-data` volume, which survives rebuilds.

To update: pull the new code, then `docker compose up -d --build`.

## Backups

The whole database is one SQLite file in the `api-data` volume. Take a consistent copy while the API runs:

```bash
docker compose exec api python -c "import sqlite3; s=sqlite3.connect('/data/vlts.db'); d=sqlite3.connect('/data/backup.db'); s.backup(d); d.close()"
docker compose cp api:/data/backup.db ./backup-$(date +%F).db
```

Run that from cron and copy the file off the machine. To restore: stop the stack, put the file at `/data/vlts.db` in the volume, start again.

## Database changes

`init_db.py` creates **missing tables** on every start but does **not alter existing tables** and there is no migration tool.
When you change an existing model (add a column, change a type):

- *Development:* `npm run reset-db` (wipes data).
- *Production:* back up first, then apply the change by hand (`ALTER TABLE …` through `docker compose exec api python`/`sqlite3`),
  or adopt Alembic before your first schema change. Don't deploy a model change without one of these: the app would fail on the missing column.

## Scaling limits

This setup is designed for a single site and one API process:

- **SQLite** handles one writer at a time. Fine for typical fleet/trip loads; move to PostgreSQL if you need several API instances or heavy concurrent writes (`DATABASE_URL` supports other SQLAlchemy URLs, but that's untested here and would need migrations).
- **Login rate limiting and the route cache are in memory**, per process. With several API workers each has its own counters, weakening the brute-force lock. Move them to Redis before scaling out.
- **Ollama** on CPU takes several seconds per brief. Use a GPU (see the commented block in `docker-compose.yml`) or turn the brief off (`brief=false`) if speed matters.
