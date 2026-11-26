import { AfterViewInit, Component, ElementRef, OnDestroy, ViewChild, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { extractApiError } from '../../core/services/api.service';
import { EnumService } from '../../core/services/enum.service';
import { MotionService } from '../../core/services/motion.service';

const DEMO_ACCOUNTS = [
  { label: 'Admin', email: 'admin@vlts.demo' },
  { label: 'Planner', email: 'planner@vlts.demo' },
  { label: 'Monitor', email: 'monitor@vlts.demo' },
  { label: 'Godown Mgr (AHD)', email: 'manager.ahd@vlts.demo' },
  { label: 'FCI Officer (VAD)', email: 'fci.vad@vlts.demo' },
  { label: 'Transporter 1', email: 'transporter1@vlts.demo' },
];

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [FormsModule],
  template: `
    @if (enteringDashboard()) {
      <div class="launch-overlay" #launchOverlay role="status" aria-live="polite" aria-label="Entering dashboard">
        <div class="launch-stage">
          <div class="launch-halo"></div>
          <svg class="launch-logo" viewBox="0 0 28 28" width="88" height="88" fill="none">
            <path class="wing-top" d="M4 5h16l-8 8H4V5Z" fill="#2589f5" />
            <path class="wing-bottom" d="M12 13h12v9H6l6-9Z" fill="#18c26b" />
            <circle class="wing-dot" cx="21" cy="17.5" r="2.5" fill="#ffffff" />
          </svg>
        </div>
        <div class="launch-title">VLTS Route optimization system</div>
        <div class="launch-track"><div class="launch-bar"></div></div>
      </div>
    }

    <div class="split-screen">
      <section class="form-pane" #formPane>
        <div class="form-box">
          <div class="brand">
            <span class="brand-badge" aria-hidden="true">
              <svg viewBox="0 0 28 28" width="28" height="28" fill="none">
                <path d="M4 5h16l-8 8H4V5Z" fill="#2589f5" />
                <path d="M12 13h12v9H6l6-9Z" fill="#18c26b" />
                <circle cx="21" cy="17.5" r="2.5" fill="#ffffff" />
              </svg>
            </span>
            <span class="brand-name">VLTS Route optimization system</span>
          </div>

          <div class="heading">
            <h1>Sign In</h1>
            <p>Welcome back! Please enter your details</p>
          </div>

          @if (notice()) {
            <div class="alert alert-info">{{ notice() }}</div>
          }
          @if (error()) {
            <div class="alert alert-error">{{ error() }}</div>
          }

          <form (ngSubmit)="submit()" novalidate class="login-form">
            <div class="field-group">
              <label for="email">Email</label>
              <div class="input-box">
                <span class="left-icon" aria-hidden="true">
                  <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.7">
                    <rect x="3" y="5" width="18" height="14" rx="2.5" />
                    <path d="m4 7 8 6 8-6" />
                  </svg>
                </span>
                <input
                  id="email"
                  name="email"
                  type="email"
                  autocomplete="email"
                  [(ngModel)]="email"
                  placeholder="Enter your email"
                />
              </div>
            </div>

            <div class="field-group">
              <label for="password">Password</label>
              <div class="input-box">
                <span class="left-icon" aria-hidden="true">
                  <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.7">
                    <rect x="5" y="11" width="14" height="9" rx="2.5" />
                    <path d="M8 11V7a4 4 0 0 1 8 0v4" />
                  </svg>
                </span>
                <input
                  id="password"
                  name="password"
                  [type]="showPassword() ? 'text' : 'password'"
                  autocomplete="current-password"
                  [(ngModel)]="password"
                  placeholder="Enter your password"
                />
                <button
                  type="button"
                  class="right-btn"
                  (click)="showPassword.set(!showPassword())"
                  [attr.aria-label]="showPassword() ? 'Hide password' : 'Show password'"
                >
                  @if (showPassword()) {
                    <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.7">
                      <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7Z" />
                      <circle cx="12" cy="12" r="3" />
                    </svg>
                  } @else {
                    <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.7">
                      <path d="M17.9 17.9A10.9 10.9 0 0 1 12 19c-6.4 0-10-7-10-7a18.5 18.5 0 0 1 5.1-5.9" />
                      <path d="M9.9 4.2A10.4 10.4 0 0 1 12 4c6.4 0 10 7 10 7a18.5 18.5 0 0 1-2.5 3.6" />
                      <path d="M14.1 14.1a3 3 0 1 1-4.2-4.2" />
                      <line x1="2" y1="2" x2="22" y2="22" />
                    </svg>
                  }
                </button>
              </div>
            </div>

            <button class="submit-btn" type="submit" [disabled]="loading()">
              {{ loading() ? 'Signing In...' : 'Sign In' }}
            </button>
          </form>

          <div class="demo-section">
            <button type="button" class="demo-toggle-btn" (click)="showDemoQuickLogin.set(!showDemoQuickLogin())">
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8">
                @if (showDemoQuickLogin()) {
                  <path d="M17.9 17.9A10.9 10.9 0 0 1 12 19c-6.4 0-10-7-10-7a18.5 18.5 0 0 1 5.1-5.9" />
                  <path d="M9.9 4.2A10.4 10.4 0 0 1 12 4c6.4 0 10 7 10 7a18.5 18.5 0 0 1-2.5 3.6" />
                  <line x1="2" y1="2" x2="22" y2="22" />
                } @else {
                  <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7Z" />
                  <circle cx="12" cy="12" r="3" />
                }
              </svg>
              <span>{{ showDemoQuickLogin() ? 'Hide Demo Accounts' : 'Demo Accounts' }}</span>
            </button>

            @if (showDemoQuickLogin()) {
              <div class="roles-drawer">
                <div class="roles-note">Select a role to prefill credentials</div>
                <div class="roles-list">
                  @for (d of demoAccounts; track d.email) {
                    <button
                      type="button"
                      class="role-pill"
                      [class.selected]="email === d.email"
                      [disabled]="loading()"
                      (click)="fillDemo(d.email)"
                    >
                      {{ d.label }}
                    </button>
                  }
                </div>
              </div>
            }
          </div>
        </div>
      </section>

      <section class="visual-pane" #visualPane aria-hidden="true">
        <img src="assets/login-hero-panel.svg" alt="" />
      </section>
    </div>
  `,
  styles: [
    `
      .split-screen {
        width: 100%;
        min-height: 100vh;
        height: 100dvh;
        background: #fff;
        padding: 16px;
        display: grid;
        grid-template-columns: 1fr 1.08fr;
        gap: 16px;
      }
      .form-pane { display: grid; place-items: center; padding: 24px 32px; overflow-y: auto; }
      .form-box { width: min(400px, 100%); }
      .brand { display: flex; align-items: center; justify-content: center; gap: 10px; margin-bottom: 24px; }
      .brand-badge { display: inline-flex; flex-shrink: 0; }
      .brand-name { font-size: 1.15rem; font-weight: 800; color: #0f2544; letter-spacing: -0.02em; line-height: 1.2; }
      .heading { text-align: center; margin-bottom: 24px; }
      .heading h1 { margin: 0; font-size: 1.6rem; font-weight: 700; color: #0f172a; }
      .heading p { margin: 6px 0 0; font-size: 0.88rem; color: #64748b; }
      .login-form, .field-group { display: flex; flex-direction: column; }
      .login-form { gap: 15px; }
      .field-group { gap: 6px; }
      .field-group label { font-size: 0.82rem; font-weight: 600; color: #1e293b; }
      .input-box { position: relative; display: flex; align-items: center; }
      .input-box input {
        width: 100%;
        height: 46px;
        padding: 0 40px;
        border: 1px solid #e2e8f0;
        border-radius: 10px;
        background: #fff;
        color: #0f172a;
        font-size: 0.9rem;
      }
      .input-box input::placeholder { color: #94a3b8; }
      .input-box input:focus { outline: none; border-color: #2589f5; box-shadow: 0 0 0 3px rgba(37, 137, 245, 0.14); }
      .left-icon, .right-btn { position: absolute; color: #94a3b8; display: grid; place-items: center; }
      .left-icon { left: 13px; pointer-events: none; }
      .right-btn { right: 10px; background: transparent; border: 0; padding: 4px; cursor: pointer; }
      .right-btn:hover { color: #0f2544; }
      .submit-btn {
        height: 46px;
        width: 100%;
        border: 0;
        border-radius: 10px;
        background: #2589f5;
        color: #fff;
        font-size: 0.94rem;
        font-weight: 600;
        cursor: pointer;
        margin-top: 4px;
        box-shadow: 0 8px 18px rgba(37, 137, 245, 0.25);
        transition: background 0.15s, transform 0.12s;
      }
      .submit-btn:hover:not(:disabled) { background: #1a76dc; transform: translateY(-1px); }
      .submit-btn:disabled { opacity: 0.65; cursor: not-allowed; }
      .demo-section { margin-top: 22px; padding-top: 16px; border-top: 1px solid #f1f5f9; text-align: center; }
      .demo-toggle-btn {
        display: inline-flex;
        align-items: center;
        gap: 7px;
        background: #f8fafc;
        border: 1px solid #e2e8f0;
        border-radius: 999px;
        padding: 7px 14px;
        font-size: 0.8rem;
        font-weight: 600;
        color: #334155;
        cursor: pointer;
      }
      .demo-toggle-btn:hover { border-color: #2589f5; color: #2589f5; }
      .roles-drawer { margin-top: 12px; padding: 12px; border-radius: 10px; background: #f8fafc; border: 1px solid #e2e8f0; }
      .roles-note { font-size: 0.75rem; color: #64748b; margin-bottom: 10px; }
      .roles-list { display: flex; flex-wrap: wrap; justify-content: center; gap: 6px; }
      .role-pill {
        border: 1px solid #cbd5e1;
        background: #fff;
        color: #0f2544;
        border-radius: 999px;
        padding: 5px 11px;
        font-size: 0.75rem;
        font-weight: 600;
        cursor: pointer;
      }
      .role-pill:hover:not(:disabled),
      .role-pill.selected {
        border-color: #2589f5;
        color: #2589f5;
        background: #eff6ff;
      }
      .visual-pane { border-radius: 18px; overflow: hidden; background: #e6f2ff; height: 100%; }
      .visual-pane img { width: 100%; height: 100%; object-fit: cover; display: block; }
      @media (max-width: 860px) {
        .split-screen { grid-template-columns: 1fr; height: auto; padding: 0; }
        .form-pane { padding: 28px 20px; }
        .visual-pane { display: none; }
      }
    `,
  ],
})
export class LoginComponent implements AfterViewInit, OnDestroy {
  private readonly auth = inject(AuthService);
  private readonly enumService = inject(EnumService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly motion = inject(MotionService);

  @ViewChild('formPane') private formPaneRef?: ElementRef<HTMLElement>;
  @ViewChild('visualPane') private visualPaneRef?: ElementRef<HTMLElement>;
  @ViewChild('launchOverlay')
  set launchOverlayRef(el: ElementRef<HTMLElement> | undefined) {
    if (el && this.pendingRedirect && !this.launchTl) {
      const target = this.pendingRedirect;
      this.launchTl = this.motion.animateLaunchOverlay(el.nativeElement, () => this.finishNavigation(target));
    }
  }

  readonly demoAccounts = DEMO_ACCOUNTS;
  email = '';
  password = '';

  readonly showPassword = signal(false);
  readonly showDemoQuickLogin = signal(false);
  readonly loading = signal(false);
  readonly enteringDashboard = signal(false);
  readonly error = signal<string | null>(null);
  readonly notice = signal<string | null>(
    this.route.snapshot.queryParamMap.get('reason') === 'session_expired'
      ? 'Your session has expired. Please sign in again.'
      : null,
  );
  private introCtx: gsap.Context | null = null;
  private launchTl: gsap.core.Timeline | null = null;
  private fallbackTimer: ReturnType<typeof setTimeout> | null = null;
  private pendingRedirect: string | null = null;
  private navigated = false;

  ngAfterViewInit(): void {
    this.introCtx = this.motion.animateLoginEntrance(
      this.formPaneRef?.nativeElement,
      this.visualPaneRef?.nativeElement,
    );
  }

  ngOnDestroy(): void {
    this.introCtx?.revert();
    this.launchTl?.kill();
    if (this.fallbackTimer) {
      clearTimeout(this.fallbackTimer);
    }
  }

  fillDemo(demoEmail: string): void {
    this.email = demoEmail;
    this.password = 'Demo@12345!';
    this.error.set(null);
  }

  submit(): void {
    const trimmedEmail = this.email.trim();
    if (!trimmedEmail) {
      this.error.set('Please enter your email address.');
      return;
    }
    if (!EMAIL_RE.test(trimmedEmail)) {
      this.error.set('Please enter a valid email address (for example, name@domain.com).');
      return;
    }
    if (!this.password) {
      this.error.set('Please enter your password.');
      return;
    }

    this.error.set(null);
    this.loading.set(true);
    this.auth.login(trimmedEmail, this.password).subscribe({
      next: () => {
        void this.enumService.load(true).catch(() => undefined);
        const redirect = this.route.snapshot.queryParamMap.get('redirect') || '/dashboard';
        this.pendingRedirect = redirect;
        this.enteringDashboard.set(true);
        // Guarantees navigation even if requestAnimationFrame is throttled in background tabs
        this.fallbackTimer = setTimeout(() => this.finishNavigation(redirect), 1150);
      },
      error: (err) => {
        this.error.set(extractApiError(err, 'Unable to sign in. Please try again.'));
        this.loading.set(false);
      },
      complete: () => this.loading.set(false),
    });
  }

  private finishNavigation(redirect: string): void {
    if (this.navigated) {
      return;
    }
    this.navigated = true;
    if (this.fallbackTimer) {
      clearTimeout(this.fallbackTimer);
      this.fallbackTimer = null;
    }
    void this.router.navigateByUrl(redirect);
  }
}
