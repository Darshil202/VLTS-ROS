import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '../core/auth/auth.service';
import { EnumService } from '../core/services/enum.service';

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
      <aside class="sidebar" [class.open]="mobileNavOpen()">
        <div class="brand">
          <div class="brand-mark">V</div>
          <div>
            <div class="brand-title">VLTS ROS</div>
            <div class="brand-sub">Route Intelligence</div>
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

        <div class="sidebar-footer">
          @if (auth.user(); as u) {
            <a class="user-card" routerLink="/profile" (click)="mobileNavOpen.set(false)">
              <div class="user-name">{{ u.name }}</div>
              <div class="user-meta">
                <span class="badge badge-info">{{ u.role }}</span>
                @if (u.godown_id) {
                  <span>Godown #{{ u.godown_id }}</span>
                }
                @if (u.transporter_id) {
                  <span>Transporter #{{ u.transporter_id }}</span>
                }
              </div>
            </a>
          }
          <button class="btn btn-sm logout-btn" type="button" (click)="logout()">Sign out</button>
        </div>
      </aside>

      <div class="main-col">
        <header class="topbar">
          <button class="btn btn-sm menu-btn" type="button" (click)="mobileNavOpen.set(!mobileNavOpen())">
            Menu
          </button>
          <div class="topbar-right">
            <a routerLink="/profile" class="profile-link">{{ auth.user()?.email }}</a>
          </div>
        </header>

        <main class="content">
          <router-outlet />
        </main>
      </div>
    </div>
  `,
  styles: [
    `
      .shell {
        display: flex;
        min-height: 100vh;
      }
      .sidebar {
        width: 248px;
        background: #0f172a;
        color: #e2e8f0;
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
        border-bottom: 1px solid rgba(148, 163, 184, 0.2);
      }
      .brand-mark {
        width: 34px;
        height: 34px;
        border-radius: 8px;
        background: var(--primary);
        color: #fff;
        font-weight: 700;
        display: grid;
        place-items: center;
      }
      .brand-title {
        font-weight: 700;
        font-size: 0.98rem;
        color: #fff;
      }
      .brand-sub {
        font-size: 0.72rem;
        color: #94a3b8;
      }
      .nav {
        flex: 1;
        overflow-y: auto;
        padding-top: 14px;
      }
      .nav-group {
        margin-bottom: 16px;
      }
      .nav-title {
        font-size: 0.7rem;
        text-transform: uppercase;
        letter-spacing: 0.06em;
        color: #64748b;
        padding: 0 10px 6px;
        font-weight: 600;
      }
      .nav-link {
        display: block;
        padding: 8px 10px;
        border-radius: 7px;
        color: #cbd5e1;
        font-weight: 500;
        margin-bottom: 2px;
      }
      .nav-link:hover {
        background: rgba(255, 255, 255, 0.08);
        color: #fff;
        text-decoration: none;
      }
      .nav-link.active {
        background: var(--primary);
        color: #fff;
      }
      .sidebar-footer {
        border-top: 1px solid rgba(148, 163, 184, 0.2);
        padding-top: 12px;
        display: flex;
        flex-direction: column;
        gap: 8px;
      }
      .user-card {
        display: block;
        padding: 8px;
        border-radius: 8px;
        background: rgba(255, 255, 255, 0.05);
        color: inherit;
      }
      .user-card:hover {
        text-decoration: none;
        background: rgba(255, 255, 255, 0.1);
      }
      .user-name {
        font-weight: 600;
        color: #fff;
        font-size: 0.875rem;
      }
      .user-meta {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
        align-items: center;
        margin-top: 4px;
        font-size: 0.75rem;
        color: #94a3b8;
      }
      .logout-btn {
        width: 100%;
        background: rgba(255, 255, 255, 0.08);
        color: #f8fafc;
        border-color: rgba(148, 163, 184, 0.25);
      }
      .logout-btn:hover {
        background: rgba(239, 68, 68, 0.22);
      }
      .main-col {
        flex: 1;
        min-width: 0;
        display: flex;
        flex-direction: column;
      }
      .topbar {
        height: 52px;
        background: var(--surface);
        border-bottom: 1px solid var(--border);
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 0 20px;
      }
      .menu-btn {
        display: none;
      }
      .profile-link {
        color: var(--text-muted);
        font-size: 0.85rem;
      }
      .content {
        padding: 20px 24px;
        max-width: 1400px;
        width: 100%;
      }
      @media (max-width: 860px) {
        .sidebar {
          position: fixed;
          inset: 0 auto 0 0;
          z-index: 1000;
          transform: translateX(-100%);
          transition: transform 0.2s ease;
        }
        .sidebar.open {
          transform: translateX(0);
        }
        .menu-btn {
          display: inline-flex;
        }
        .content {
          padding: 16px;
        }
      }
    `,
  ],
})
export class AppShellComponent implements OnInit {
  readonly auth = inject(AuthService);
  private readonly enumService = inject(EnumService);
  private readonly router = inject(Router);

  readonly mobileNavOpen = signal(false);

  readonly visibleGroups = computed(() =>
    NAV_GROUPS.map((g) => ({
      ...g,
      items: g.items.filter((item) => !item.resource || this.auth.can(item.resource, 'read')),
    })).filter((g) => g.items.length > 0),
  );

  ngOnInit(): void {
    void this.enumService.load().catch(() => undefined);
  }

  logout(): void {
    this.auth.logout().subscribe(() => {
      this.enumService.reset();
      void this.router.navigate(['/login']);
    });
  }
}
