import { HttpErrorResponse, HttpInterceptorFn, HttpRequest } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, catchError, finalize, shareReplay, switchMap, throwError } from 'rxjs';
import { TokenResponse } from '../models/vlts.models';
import { AuthService } from './auth.service';

// Single in-flight refresh shared across concurrent 401 responses so one-time refresh tokens are never replayed.
let refreshInFlight$: Observable<TokenResponse> | null = null;

function withBearer(req: HttpRequest<unknown>, token: string | null): HttpRequest<unknown> {
  return token ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : req;
}

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);
  const router = inject(Router);

  const isAuthEndpoint =
    req.url.includes('/api/v1/auth/login') ||
    req.url.includes('/api/v1/auth/refresh') ||
    req.url.includes('/api/v1/auth/logout');

  const outbound = isAuthEndpoint ? req : withBearer(req, auth.accessToken);

  return next(outbound).pipe(
    catchError((err: HttpErrorResponse) => {
      if (err.status !== 401 || isAuthEndpoint || !auth.refreshToken) {
        return throwError(() => err);
      }

      if (!refreshInFlight$) {
        refreshInFlight$ = auth.refresh().pipe(
          shareReplay(1),
          finalize(() => {
            refreshInFlight$ = null;
          }),
        );
      }

      return refreshInFlight$.pipe(
        switchMap((tokens) => next(withBearer(req, tokens.access_token))),
        catchError((refreshErr) => {
          auth.clear();
          void router.navigate(['/login'], { queryParams: { reason: 'session_expired' } });
          return throwError(() => refreshErr);
        }),
      );
    }),
  );
};
