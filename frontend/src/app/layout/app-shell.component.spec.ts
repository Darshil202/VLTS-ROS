import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AuthService } from '../core/auth/auth.service';
import { AppShellComponent } from './app-shell.component';

describe('AppShellComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AppShellComponent],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
  });

  it('toggles rectangular profile dropdown showing email, role, and sign out', () => {
    const auth = TestBed.inject(AuthService);
    auth.user.set({
      id: 2,
      name: 'Demo Planner',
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
    });

    const fixture = TestBed.createComponent(AppShellComponent);
    fixture.detectChanges();

    const trigger = fixture.nativeElement.querySelector('.profile-trigger') as HTMLButtonElement;
    expect(trigger).toBeTruthy();
    expect(fixture.nativeElement.querySelector('.profile-dropdown')).toBeNull();

    trigger.click();
    fixture.detectChanges();

    const dropdown = fixture.nativeElement.querySelector('.profile-dropdown') as HTMLElement;
    expect(dropdown).toBeTruthy();
    expect(dropdown.textContent).toContain('planner@vlts.demo');
    expect(dropdown.textContent).toContain('Planner');
    expect(dropdown.querySelector('.dropdown-signout')?.textContent).toContain('Sign Out');
  });
});
