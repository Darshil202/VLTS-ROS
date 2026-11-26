import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { extractApiError } from '../../core/services/api.service';
import { EnumService } from '../../core/services/enum.service';

const DEMO_ACCOUNTS = [
  { label: 'Admin', email: 'admin@vlts.demo' },
  { label: 'Planner', email: 'planner@vlts.demo' },
  { label: 'Monitor', email: 'monitor@vlts.demo' },
  { label: 'Godown Mgr (AHD)', email: 'manager.ahd@vlts.demo' },
  { label: 'FCI Officer (VAD)', email: 'fci.vad@vlts.demo' },
  { label: 'Transporter 1', email: 'transporter1@vlts.demo' },
];

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [FormsModule],
  template: `
    <div class="auth-page">
      <div class="auth-card card">
        <div class="auth-head">
          <div class="logo">V</div>
          <div>
            <h1>VLTS Route Intelligence</h1>
            <p>Sign in with your assigned operational account</p>
          </div>
        </div>

        @if (notice()) {
          <div class="alert alert-info">{{ notice() }}</div>
        }
        @if (error()) {
          <div class="alert alert-error">{{ error() }}</div>
        }

        <form (ngSubmit)="submit()" class="auth-form">
          <div class="field">
            <label for="email">Email</label>
            <input
              id="email"
              name="email"
              type="email"
              class="input"
              required
              [(ngModel)]="email"
              placeholder="planner@vlts.demo"
            />
          </div>

          <div class="field">
            <label for="password">Password</label>
            <input
              id="password"
              name="password"
              type="password"
              class="input"
              required
              [(ngModel)]="password"
              placeholder="Enter password"
            />
          </div>

          <button class="btn btn-primary submit-btn" type="submit" [disabled]="loading()">
            {{ loading() ? 'Signing in...' : 'Sign in' }}
          </button>
        </form>

        <div class="demo-box">
          <div class="demo-title">Development Demo Accounts (password: <code>Demo@12345!</code>)</div>
          <div class="demo-chips">
            @for (d of demoAccounts; track d.email) {
              <button type="button" class="btn btn-sm" (click)="fillDemo(d.email)">
                {{ d.label }}
              </button>
            }
          </div>
        </div>
      </div>
    </div>
  `,
  styles: [
    `
      .auth-page {
        min-height: 100vh;
        display: grid;
        place-items: center;
        padding: 20px;
        background: linear-gradient(135deg, #0f172a 0%, #134e4a 100%);
      }
      .auth-card {
        width: min(440px, 100%);
        padding: 28px;
      }
      .auth-head {
        display: flex;
        align-items: center;
        gap: 12px;
        margin-bottom: 20px;
      }
      .logo {
        width: 42px;
        height: 42px;
        border-radius: 10px;
        background: var(--primary);
        color: #fff;
        font-weight: 700;
        font-size: 1.1rem;
        display: grid;
        place-items: center;
        flex-shrink: 0;
      }
      .auth-head h1 {
        margin: 0;
        font-size: 1.2rem;
      }
      .auth-head p {
        margin: 2px 0 0;
        color: var(--text-muted);
        font-size: 0.85rem;
      }
      .auth-form {
        display: flex;
        flex-direction: column;
        gap: 14px;
      }
      .submit-btn {
        width: 100%;
        padding: 10px;
        margin-top: 4px;
      }
      .demo-box {
        margin-top: 20px;
        padding-top: 14px;
        border-top: 1px solid var(--border);
      }
      .demo-title {
        font-size: 0.78rem;
        color: var(--text-muted);
        margin-bottom: 8px;
      }
      .demo-chips {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
      }
    `,
  ],
})
export class LoginComponent {
  private readonly auth = inject(AuthService);
  private readonly enumService = inject(EnumService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  readonly demoAccounts = DEMO_ACCOUNTS;
  email = '';
  password = '';

  readonly loading = signal(false);
  readonly error = signal<string | null>(null);
  readonly notice = signal<string | null>(
    this.route.snapshot.queryParamMap.get('reason') === 'session_expired'
      ? 'Your session expired. Please sign in again.'
      : null,
  );

  fillDemo(demoEmail: string): void {
    this.email = demoEmail;
    this.password = 'Demo@12345!';
  }

  submit(): void {
    this.error.set(null);
    this.loading.set(true);
    this.auth.login(this.email.trim(), this.password).subscribe({
      next: () => {
        void this.enumService.load(true).catch(() => undefined);
        const redirect = this.route.snapshot.queryParamMap.get('redirect') || '/dashboard';
        void this.router.navigateByUrl(redirect);
      },
      error: (err) => {
        this.error.set(extractApiError(err, 'Unable to sign in'));
        this.loading.set(false);
      },
      complete: () => this.loading.set(false),
    });
  }
}
