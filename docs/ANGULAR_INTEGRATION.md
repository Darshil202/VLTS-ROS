# Connecting Angular to the API

> The Angular code below is a starting point written against Angular 17+ (standalone, functional interceptors). It has **not** been compiled against your project - adjust names and paths to match your app.

## 1. Dev proxy (no CORS headaches)

`proxy.conf.json` next to `angular.json`:

```json
{ "/api": { "target": "http://localhost:8000", "secure": false } }
```

Run `ng serve --proxy-config proxy.conf.json`, then call relative URLs like `/api/v1/trips`.
(CORS for `http://localhost:4200` is also enabled in the API, see `CORS_ORIGINS` in `.env`.)

## 2. Auth service

```ts
// auth.service.ts
import { Injectable, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { tap } from 'rxjs';

export interface User { id: number; name: string; email: string; role: string; godown_id: number | null; transporter_id: number | null; }
interface TokenResponse { access_token: string; refresh_token: string; expires_in: number; user: User; }
interface Me { user: User; permissions: Record<string, string[]>; }

@Injectable({ providedIn: 'root' })
export class AuthService {
  private http = inject(HttpClient);
  user = signal<User | null>(null);
  permissions = signal<Record<string, string[]>>({});
  isLoggedIn = computed(() => !!this.user());

  get accessToken() { return sessionStorage.getItem('access_token'); }
  get refreshToken() { return sessionStorage.getItem('refresh_token'); }

  login(email: string, password: string) {
    return this.http.post<TokenResponse>('/api/v1/auth/login', { email, password }).pipe(tap(r => this.store(r)));
  }
  refresh() {
    return this.http.post<TokenResponse>('/api/v1/auth/refresh', { refresh_token: this.refreshToken }).pipe(tap(r => this.store(r)));
  }
  logout() {
    const rt = this.refreshToken;
    if (rt) this.http.post('/api/v1/auth/logout', { refresh_token: rt }).subscribe();
    this.clear();
  }
  loadMe() {   // call on app start when a token exists
    return this.http.get<Me>('/api/v1/auth/me').pipe(tap(m => { this.user.set(m.user); this.permissions.set(m.permissions); }));
  }
  can(resource: string, action: 'read' | 'create' | 'update' | 'delete') {
    return this.permissions()[resource]?.includes(action) ?? false;   // use ONLY to show/hide UI; the API enforces access
  }
  private store(r: TokenResponse) {
    sessionStorage.setItem('access_token', r.access_token);
    sessionStorage.setItem('refresh_token', r.refresh_token);
    this.user.set(r.user);
    this.loadMe().subscribe();
  }
  clear() { sessionStorage.clear(); this.user.set(null); this.permissions.set({}); }
}
```

## 3. Interceptor: attach the token, refresh once on 401

```ts
// auth.interceptor.ts
import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, switchMap, throwError } from 'rxjs';
import { AuthService } from './auth.service';

const withToken = (req: any, token: string | null) =>
  token ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : req;

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  const isAuthCall = req.url.includes('/auth/login') || req.url.includes('/auth/refresh');
  return next(isAuthCall ? req : withToken(req, auth.accessToken)).pipe(
    catchError((err: HttpErrorResponse) => {
      if (err.status !== 401 || isAuthCall || !auth.refreshToken) return throwError(() => err);
      return auth.refresh().pipe(                       // refresh tokens are one-time use: the service stores the new pair
        switchMap(r => next(withToken(req, r.access_token))),
        catchError(e => { auth.clear(); router.navigate(['/login']); return throwError(() => e); })
      );
    })
  );
};
// app.config.ts:  provideHttpClient(withInterceptors([authInterceptor]))
```

If several requests fail at the same moment, the second `refresh` would replay an already-used refresh token, which the API treats as theft and **revokes the whole session**. Before going live, serialise refreshes (one in-flight refresh shared by all waiting requests, e.g. with `shareReplay`).

## 4. Route guard by role

```ts
export const roleGuard = (...roles: string[]): CanActivateFn => () => {
  const auth = inject(AuthService);
  return auth.user() && roles.includes(auth.user()!.role) ? true : inject(Router).parseUrl('/forbidden');
};
// { path: 'users', canActivate: [roleGuard('admin')], loadComponent: ... }
```

## 5. Typed models for free

The API publishes its OpenAPI spec at `/api/openapi.json`. Generate the TypeScript client/models instead of writing them by hand:

```bash
npx @openapitools/openapi-generator-cli generate -i http://localhost:8000/api/openapi.json -g typescript-angular -o src/app/api
```

Operation ids are stable and readable (`trips_list`, `trips_create`, `auth_login`, ...).

## 6. Things to know

- **Dates**: ISO 8601 UTC with a `Z` (`2026-11-25T09:30:00Z`). `new Date(value)` parses it correctly.
- **JSON/GeoJSON fields** (`geofence_geojson`, `geometry_geojson`, `alternatives_json`, `metrics_json`, `cost_by_vehicle_type`) are real objects in requests and responses - feed `geometry_geojson` straight to `L.geoJSON(...)`.
- **Booleans** are `true/false`. `password_hash` is never returned.
- **Map playback**: `GET /api/v1/trips/{id}/track` returns every GPS point in time order in one call (outliers hidden unless `include_outliers=true`).
- **Dropdown values**: `GET /api/v1/meta/enums`.
- **Where tokens are stored**: the example uses `sessionStorage` (cleared when the tab closes). Any script running in your page can read it, so keep third-party scripts out of the app. An httpOnly-cookie design is stronger but needs CSRF protection, which this API does not implement.
