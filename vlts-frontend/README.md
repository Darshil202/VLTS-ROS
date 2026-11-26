# VLTS Route Intelligence — Angular Frontend

Angular 21 standalone frontend wired to the FastAPI backend (`/api/v1/...`) and OSRM/Ollama route planner.

## Development

1. Start the backend services (OSRM, FastAPI on `:8000`, Ollama):
   ```bash
   cd ..
   make up
   ```
2. Install dependencies (if not already installed) and start Angular dev server:
   ```bash
   npm install
   npm start
   ```
   `proxy.conf.json` forwards `/api/*` requests to `http://localhost:8000`.

## Build & Test

```bash
npm run build
npm test
```

## Docker

A multi-stage `Dockerfile` and SPA-ready `nginx.conf` (with `try_files $uri $uri/ /index.html;` and `/api/` reverse proxy to `http://api:8000`) are included in this directory.
