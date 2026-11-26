import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { vi } from 'vitest';
import { AuthService } from '../../core/auth/auth.service';
import { EnumService } from '../../core/services/enum.service';
import { LoginComponent } from './login.component';

describe('LoginComponent', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('plays the logo transition animation after login before navigating to dashboard', () => {
    vi.useFakeTimers();

    TestBed.configureTestingModule({
      imports: [LoginComponent],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });

    const auth = TestBed.inject(AuthService);
    const enumSvc = TestBed.inject(EnumService);
    const router = TestBed.inject(Router);

    vi.spyOn(auth, 'login').mockReturnValue(
      of({
        user: {
          id: 1,
          name: 'Admin',
          email: 'admin@vlts.demo',
          phone: null,
          role: 'admin',
          role_id: 1,
          godown_id: null,
          transporter_id: null,
          is_active: true,
          is_deleted: false,
          last_login: null,
          created_at: '2026-11-26T00:00:00Z',
          updated_at: '2026-11-26T00:00:00Z',
        },
        permissions: {},
      }),
    );
    vi.spyOn(enumSvc, 'load').mockResolvedValue();
    const navSpy = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);

    const fixture = TestBed.createComponent(LoginComponent);
    const cmp = fixture.componentInstance;
    cmp.email = 'admin@vlts.demo';
    cmp.password = 'Demo@12345!';
    cmp.submit();
    fixture.detectChanges();

    expect(cmp.enteringDashboard()).toBe(true);
    expect(fixture.nativeElement.querySelector('.launch-overlay .launch-logo')).toBeTruthy();
    expect(navSpy).not.toHaveBeenCalled();

    vi.advanceTimersByTime(1200);
    expect(navSpy).toHaveBeenCalledTimes(1);
    expect(navSpy).toHaveBeenCalledWith('/dashboard');
  });
});
