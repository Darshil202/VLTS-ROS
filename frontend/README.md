# VLTS Frontend (Angular 21)

Standalone-components app. **Run it from the repo root** with `npm run setup` /
`npm start` (see the top-level README), which also wires up `.env`.

Running from this folder directly also works:

```bash
npm ci
npm start          # http://localhost:4200, proxies /api → the backend (BACKEND_URL, or BACKEND_PORT from ../.env, default :8000)
npm run build      # production build → dist/vlts-frontend/browser
npm test
```

Layout: `src/app/core` (auth, API, models) · `features/` (one folder per screen) ·
`layout/` (shell) · `shared/` (reusable components).
