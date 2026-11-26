import {
  AfterViewInit,
  Component,
  ElementRef,
  HostListener,
  OnDestroy,
  OnInit,
  ViewChild,
  computed,
  inject,
  signal,
} from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { Subscription, filter } from 'rxjs';
import { AuthService } from '../core/auth/auth.service';
import { EnumService } from '../core/services/enum.service';
import { MotionService } from '../core/services/motion.service';

interface NavItem {
  label: string;
  path: string;
  resource?: string;
}

interface NavGroup {
  title: string;
  items: NavItem[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    title: 'Operations',
    items: [
      { label: 'Dashboard', path: '/dashboard' },
      { label: 'Route Planner', path: '/route-planner', resource: 'route_planner' },
      { label: 'Trips & Playback', path: '/trips', resource: 'trips' },
      { label: 'Trip Analysis', path: '/analysis', resource: 'trip_analysis' },
    ],
  },
  {
    title: 'Network & Fleet',
    items: [
      { label: 'Godowns', path: '/godowns', resource: 'godowns' },
      { label: 'OD Pairs', path: '/od-pairs', resource: 'od_pairs' },
      { label: 'Routes & Tolls', path: '/routes', resource: 'routes' },
      { label: 'Vehicles & Fleet', path: '/fleet', resource: 'vehicles' },
    ],
  },
  {
    title: 'Administration',
    items: [
      { label: 'Users & Sessions', path: '/admin/users', resource: 'users' },
      { label: 'Audit Logs', path: '/admin/audit-logs', resource: 'audit_logs' },
      { label: 'Models & Metrics', path: '/admin/models', resource: 'model_runs' },
    ],
  },
];

@Component({
  selector: 'app-shell',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  template: `
    <div class="shell">
      <aside class="sidebar" #sidebarEl [class.open]="mobileNavOpen()">
        <div class="brand">
          <div class="brand-mark" aria-hidden="true">
            <svg viewBox="0 0 28 28" width="28" height="28" fill="none">
              <path d="M4 5h16l-8 8H4V5Z" fill="#2589f5" />
              <path d="M12 13h12v9H6l6-9Z" fill="#18c26b" />
              <circle cx="21" cy="17.5" r="2.5" fill="#ffffff" />
            </svg>
          </div>
          <div>
            <div class="brand-title">VLTS ROS</div>
            <div class="brand-sub">Route Optimization</div>
          </div>
        </div>

        <nav class="nav">
          @for (group of visibleGroups(); track group.title) {
            <div class="nav-group">
              <div class="nav-title">{{ group.title }}</div>
              @for (item of group.items; track item.path) {
                <a
                  class="nav-link"
                  [routerLink]="item.path"
                  routerLinkActive="active"
                  (click)="mobileNavOpen.set(false)"
                >
                  {{ item.label }}
                </a>
              }
            </div>
          }
        </nav>
      </aside>

      <div class="main-col">
        <header class="topbar" #topbarEl>
          <div class="topbar-left">
            <button class="btn btn-sm menu-btn" type="button" (click)="mobileNavOpen.set(!mobileNavOpen())">
              Menu
            </button>
            @if (auth.user(); as u) {
              <span class="topbar-welcome">Welcome, {{ u.name }}</span>
            }
          </div>

          @if (auth.user(); as u) {
            <div class="profile-menu" #profileMenu>
              <button
                type="button"
                class="profile-trigger"
                [class.open]="profileMenuOpen()"
                (click)="toggleProfileMenu()"
                [attr.aria-expanded]="profileMenuOpen()"
                aria-haspopup="menu"
              >
                <span class="avatar-rect" aria-hidden="true">
                  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9">
                    <circle cx="12" cy="8" r="4" />
                    <path d="M4.5 20a7.5 7.5 0 0 1 15 0" />
                  </svg>
                </span>
                <span class="trigger-text">
                  <span class="trigger-name">{{ u.name }}</span>
                  <span class="trigger-role">{{ formatRole(u.role) }}</span>
                </span>
                <svg class="chevron" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2">
                  <path d="m6 9 6 6 6-6" />
                </svg>
              </button>

              @if (profileMenuOpen()) {
                <div class="profile-dropdown" #profileDropdown role="menu">
                  <div class="dropdown-header">
                    <div class="dropdown-name">{{ u.name }}</div>
                    <div class="dropdown-email">{{ u.email }}</div>
                    <div class="dropdown-badges">
                      <span class="badge badge-info">{{ formatRole(u.role) }}</span>
                      @if (u.godown_id) {
                        <span class="badge">Godown #{{ u.godown_id }}</span>
                      }
                      @if (u.transporter_id) {
                        <span class="badge">Transporter #{{ u.transporter_id }}</span>
                      }
                    </div>
                  </div>

                  <div class="dropdown-actions">
                    <a
                      class="dropdown-item"
                      routerLink="/profile"
                      role="menuitem"
                      (click)="profileMenuOpen.set(false)"
                    >
                      <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8">
                        <circle cx="12" cy="8" r="4" />
                        <path d="M4.5 20a7.5 7.5 0 0 1 15 0" />
                      </svg>
                      <span>Profile &amp; Security</span>
                    </a>

                    <button
                      type="button"
                      class="dropdown-item dropdown-signout"
                      role="menuitem"
                      (click)="logout()"
                    >
                      <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8">
                        <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                        <path d="m16 17 5-5-5-5" />
                        <path d="M21 12H9" />
                      </svg>
                      <span>Sign Out</span>
                    </button>
                  </div>
                </div>
              }
            </div>
          }
        </header>

        <main class="content" #contentEl>
          <router-outlet />
        </main>
      </div>
    </div>
  `,
  styles: [
    `
      .shell { display: flex; min-height: 100vh; }
      .sidebar {
        width: 248px;
        background: #0f2544;
        color: #dbeafe;
        display: flex;
        flex-direction: column;
        padding: 18px 14px;
        flex-shrink: 0;
      }
      .brand {
        display: flex;
        align-items: center;
        gap: 10px;
        padding: 4px 6px 18px;
        border-bottom: 1px solid rgba(191, 219, 254, 0.16);
      }
      .brand-mark {
        width: 34px;
        height: 34px;
        border-radius: 9px;
        background: rgba(255, 255, 255, 0.08);
        display: grid;
        place-items: center;
        flex-shrink: 0;
      }
      .brand-title { font-weight: 700; font-size: 0.98rem; color: #fff; }
      .brand-sub { font-size: 0.72rem; color: #93c5fd; }
      .nav { flex: 1; overflow-y: auto; padding-top: 14px; }
      .nav-group { margin-bottom: 16px; }
      .nav-title {
        font-size: 0.7rem;
        text-transform: uppercase;
        letter-spacing: 0.06em;
        color: #7dd3fc;
        opacity: 0.72;
        padding: 0 10px 6px;
        font-weight: 600;
      }
      .nav-link {
        display: block;
        padding: 8px 11px;
        border-radius: 8px;
        color: #dbeafe;
        font-weight: 500;
        margin-bottom: 2px;
        transition: background 0.15s, color 0.15s;
      }
      .nav-link:hover { background: rgba(230, 242, 255, 0.1); color: #fff; text-decoration: none; }
      .nav-link.active {
        background: var(--primary);
        color: #fff;
        box-shadow: 0 4px 12px rgba(37, 137, 245, 0.35);
      }
      .main-col { flex: 1; min-width: 0; display: flex; flex-direction: column; }
      .topbar {
        height: 60px;
        background: var(--surface);
        border-bottom: 1px solid var(--border);
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 0 22px;
      }
      .topbar-left { display: flex; align-items: center; gap: 10px; }
      .topbar-welcome { font-size: 1rem; font-weight: 700; color: var(--navy); letter-spacing: -0.01em; }
      .menu-btn { display: none; }
      .profile-menu { position: relative; }
      .profile-trigger {
        display: flex;
        align-items: center;
        gap: 10px;
        padding: 5px 10px 5px 6px;
        background: #fff;
        border: 1px solid var(--border);
        border-radius: 8px;
        cursor: pointer;
        color: var(--navy);
        transition: border-color 0.15s, background 0.15s;
      }
      .profile-trigger:hover, .profile-trigger.open {
        border-color: var(--primary);
        background: #f8fafc;
      }
      .avatar-rect {
        width: 32px;
        height: 32px;
        border-radius: 6px;
        background: var(--primary-soft);
        color: var(--primary);
        display: grid;
        place-items: center;
        flex-shrink: 0;
      }
      .trigger-text { display: flex; flex-direction: column; align-items: flex-start; line-height: 1.2; }
      .trigger-name { font-size: 0.82rem; font-weight: 600; color: var(--navy); }
      .trigger-role { font-size: 0.72rem; color: var(--text-muted); }
      .chevron { color: var(--text-muted); transition: transform 0.15s; }
      .profile-trigger.open .chevron { transform: rotate(180deg); }
      .profile-dropdown {
        position: absolute;
        top: calc(100% + 8px);
        right: 0;
        width: 268px;
        background: #fff;
        border: 1px solid var(--border);
        border-radius: 10px;
        box-shadow: 0 14px 34px rgba(15, 37, 68, 0.14);
        z-index: 1100;
        overflow: hidden;
      }
      .dropdown-header { padding: 14px 16px; border-bottom: 1px solid var(--border); background: #f8fafc; }
      .dropdown-name { font-weight: 700; font-size: 0.92rem; color: var(--navy); }
      .dropdown-email { font-size: 0.8rem; color: var(--text-muted); word-break: break-all; margin-top: 2px; }
      .dropdown-badges { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 8px; }
      .dropdown-actions { padding: 6px; display: flex; flex-direction: column; gap: 2px; }
      .dropdown-item {
        display: flex;
        align-items: center;
        gap: 9px;
        width: 100%;
        padding: 9px 10px;
        border: 0;
        border-radius: 7px;
        background: transparent;
        color: var(--navy);
        font-size: 0.85rem;
        font-weight: 500;
        cursor: pointer;
        text-align: left;
      }
      .dropdown-item:hover { background: var(--primary-soft); color: var(--primary); text-decoration: none; }
      .dropdown-signout { color: var(--danger); }
      .dropdown-signout:hover { background: var(--danger-soft); color: #b91c1c; }
      .content { padding: 20px 24px; max-width: 1400px; width: 100%; }
      @media (max-width: 860px) {
        .sidebar {
          position: fixed;
          inset: 0 auto 0 0;
          z-index: 1000;
          transform: translateX(-100%);
          transition: transform 0.2s ease;
        }
        .sidebar.open { transform: translateX(0); }
        .menu-btn { display: inline-flex; }
        .trigger-text { display: none; }
        .content { padding: 16px; }
      }
    `,
  ],
})
export class AppShellComponent implements OnInit, AfterViewInit, OnDestroy {
  readonly auth = inject(AuthService);
  private readonly enumService = inject(EnumService);
  private readonly router = inject(Router);
  private readonly motion = inject(MotionService);

  @ViewChild('profileMenu') private profileMenuRef?: ElementRef<HTMLElement>;
  @ViewChild('profileDropdown') private profileDropdownRef?: ElementRef<HTMLElement>;
  @ViewChild('sidebarEl') private sidebarRef?: ElementRef<HTMLElement>;
  @ViewChild('topbarEl') private topbarRef?: ElementRef<HTMLElement>;
  @ViewChild('contentEl') private contentRef?: ElementRef<HTMLElement>;

  readonly mobileNavOpen = signal(false);
  readonly profileMenuOpen = signal(false);

  private navSub?: Subscription;
  private shellCtx: gsap.Context | null = null;
  private pageCtx: gsap.Context | null = null;

  readonly visibleGroups = computed(() =>
    NAV_GROUPS.map((g) => ({
      ...g,
      items: g.items.filter((item) => !item.resource || this.auth.can(item.resource, 'read')),
    })).filter((g) => g.items.length > 0),
  );

  ngOnInit(): void {
    void this.enumService.load().catch(() => undefined);
    this.navSub = this.router.events
      .pipe(filter((e): e is NavigationEnd => e instanceof NavigationEnd))
      .subscribe(() => this.runPageTransition());
  }

  ngAfterViewInit(): void {
    this.shellCtx = this.motion.animateShellEnter(
      this.sidebarRef?.nativeElement,
      this.topbarRef?.nativeElement,
    );
    this.runPageTransition();
  }

  ngOnDestroy(): void {
    this.navSub?.unsubscribe();
    this.shellCtx?.revert();
    this.pageCtx?.revert();
  }

  toggleProfileMenu(): void {
    const next = !this.profileMenuOpen();
    this.profileMenuOpen.set(next);
    if (next) {
      queueMicrotask(() => this.motion.animateDropdown(this.profileDropdownRef?.nativeElement));
    }
  }

  private runPageTransition(): void {
    requestAnimationFrame(() => {
      this.pageCtx?.revert();
      this.pageCtx = this.motion.animatePageEnter(this.contentRef?.nativeElement);
    });
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    if (!this.profileMenuOpen()) {
      return;
    }
    const target = event.target as Node | null;
    if (target && !this.profileMenuRef?.nativeElement.contains(target)) {
      this.profileMenuOpen.set(false);
    }
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    this.profileMenuOpen.set(false);
  }

  formatRole(role: string): string {
    return role.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
  }

  logout(): void {
    this.profileMenuOpen.set(false);
    this.auth.logout().subscribe(() => {
      this.enumService.reset();
      void this.router.navigate(['/login']);
    });
  }
}
