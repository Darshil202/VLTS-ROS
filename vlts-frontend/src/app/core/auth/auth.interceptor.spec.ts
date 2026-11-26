import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { authInterceptor } from './auth.interceptor';
import { AuthService } from './auth.service';

describe('authInterceptor', () => {
  let http: HttpClient;
  let httpMock: HttpTestingController;
  let auth: AuthService;

  beforeEach(() => {
    sessionStorage.clear();
    sessionStorage.setItem('vlts_access_token', 'expired-access');
    sessionStorage.setItem('vlts_refresh_token', 'rt-1');

    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
      ],
    });

    http = TestBed.inject(HttpClient);
    httpMock = TestBed.inject(HttpTestingController);
    auth = TestBed.inject(AuthService);
  });

  afterEach(() => {
    httpMock.verify();
    sessionStorage.clear();
  });

  it('serializes concurrent 401 refreshes into a single /auth/refresh call', () => {
    const results: unknown[] = [];

    http.get('/api/v1/godowns').subscribe((r) => results.push(r));
    http.get('/api/v1/trips').subscribe((r) => results.push(r));

    const r1 = httpMock.expectOne('/api/v1/godowns');
    const r2 = httpMock.expectOne('/api/v1/trips');
    expect(r1.request.headers.get('Authorization')).toBe('Bearer expired-access');
    expect(r2.request.headers.get('Authorization')).toBe('Bearer expired-access');

    r1.flush({ detail: 'expired' }, { status: 401, statusText: 'Unauthorized' });
    r2.flush({ detail: 'expired' }, { status: 401, statusText: 'Unauthorized' });

    // Only ONE refresh request should be emitted for both 401s
    const refreshReq = httpMock.expectOne('/api/v1/auth/refresh');
    expect(refreshReq.request.body).toEqual({ refresh_token: 'rt-1' });
    refreshReq.flush({
      access_token: 'new-access',
      refresh_token: 'rt-2',
      token_type: 'bearer',
      expires_in: 900,
      user: {
        id: 1,
        name: 'Planner',
        email: 'planner@vlts.demo',
        phone: null,
        role: 'planner',
        role_id: 2,
        godown_id: null,
        transporter_id: null,
        is_active: true,
        is_deleted: false,
        last_login: null,
        created_at: '2026-11-26T00:00:00Z',
        updated_at: '2026-11-26T00:00:00Z',
      },
    });

    const retry1 = httpMock.expectOne('/api/v1/godowns');
    const retry2 = httpMock.expectOne('/api/v1/trips');
    expect(retry1.request.headers.get('Authorization')).toBe('Bearer new-access');
    expect(retry2.request.headers.get('Authorization')).toBe('Bearer new-access');

    retry1.flush({ items: [] });
    retry2.flush({ items: [] });

    expect(results.length).toBe(2);
    expect(auth.refreshToken).toBe('rt-2');
  });
});
