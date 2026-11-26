import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable, catchError, firstValueFrom, of, switchMap, tap } from 'rxjs';
import {
  ApiMessage,
  MeResponse,
  PermissionAction,
  PermissionsMap,
  RoleSlug,
  TokenResponse,
  User,
} from '../models/vlts.models';

const ACCESS_KEY = 'vlts_access_token';
const REFRESH_KEY = 'vlts_refresh_token';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);

  readonly user = signal<User | null>(null);
  readonly permissions = signal<PermissionsMap>({});
  readonly initialized = signal(false);

  readonly isLoggedIn = computed(() => this.user() !== null);
  readonly role = computed<RoleSlug | null>(() => this.user()?.role ?? null);

  get accessToken(): string | null {
    return sessionStorage.getItem(ACCESS_KEY);
  }

  get refreshToken(): string | null {
    return sessionStorage.getItem(REFRESH_KEY);
  }

  /**
   * Restores session on app startup if a token exists in sessionStorage.
   * Falls back cleanly to logged-out state when expired/revoked.
   */
  async init(): Promise<void> {
    if (this.initialized()) {
      return;
    }
    if (!this.accessToken && !this.refreshToken) {
      this.initialized.set(true);
      return;
    }
    try {
      await firstValueFrom(this.loadMe());
    } catch {
      this.clear();
    } finally {
      this.initialized.set(true);
    }
  }

  login(email: string, password: string): Observable<MeResponse> {
    return this.http
      .post<TokenResponse>('/api/v1/auth/login', { email, password })
      .pipe(
        tap((res) => this.storeTokens(res)),
        switchMap(() => this.loadMe()),
      );
  }

  refresh(): Observable<TokenResponse> {
    return this.http
      .post<TokenResponse>('/api/v1/auth/refresh', { refresh_token: this.refreshToken })
      .pipe(tap((res) => this.storeTokens(res)));
  }

  loadMe(): Observable<MeResponse> {
    return this.http.get<MeResponse>('/api/v1/auth/me').pipe(
      tap((me) => {
        this.user.set(me.user);
        this.permissions.set(me.permissions);
      }),
    );
  }

  updateMe(payload: { name?: string; phone?: string | null }): Observable<User> {
    return this.http.patch<User>('/api/v1/auth/me', payload).pipe(
      tap((u) => this.user.set(u)),
    );
  }

  changePassword(current_password: string, new_password: string): Observable<ApiMessage> {
    return this.http.post<ApiMessage>('/api/v1/auth/change-password', {
      current_password,
      new_password,
    });
  }

  logout(): Observable<void> {
    const rt = this.refreshToken;
    this.clear();
    if (!rt) {
      return of(undefined);
    }
    return this.http.post<void>('/api/v1/auth/logout', { refresh_token: rt }).pipe(
      catchError(() => of(undefined)),
    );
  }

  logoutAll(): Observable<void> {
    return this.http.post<void>('/api/v1/auth/logout-all', {}).pipe(
      tap(() => this.clear()),
    );
  }

  can(resource: string, action: PermissionAction): boolean {
    return this.permissions()[resource]?.includes(action) ?? false;
  }

  hasRole(...roles: RoleSlug[]): boolean {
    const current = this.role();
    return current !== null && roles.includes(current);
  }

  clear(): void {
    sessionStorage.removeItem(ACCESS_KEY);
    sessionStorage.removeItem(REFRESH_KEY);
    this.user.set(null);
    this.permissions.set({});
  }

  private storeTokens(res: TokenResponse): void {
    sessionStorage.setItem(ACCESS_KEY, res.access_token);
    sessionStorage.setItem(REFRESH_KEY, res.refresh_token);
    this.user.set(res.user);
  }
}
