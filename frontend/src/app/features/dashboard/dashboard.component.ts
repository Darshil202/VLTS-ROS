import { Component, OnInit, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { AuthService } from '../../core/auth/auth.service';
import { Godown, OdPair, Page, Route, Trip, TripAnalysis, Vehicle } from '../../core/models/vlts.models';
import { ApiService } from '../../core/services/api.service';
import { SkeletonTableComponent } from '../../shared/components/skeleton-table.component';

interface KpiCard {
  label: string;
  value: number | string;
  link: string;
  hint: string;
}

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [RouterLink, SkeletonTableComponent],
  template: `
    <div class="page-header">
      <div>
        <h1>Dashboard</h1>
        <p class="page-subtitle">Operational overview across your visible corridors and trips</p>
      </div>
      @if (auth.can('route_planner', 'read')) {
        <a class="btn btn-primary" routerLink="/route-planner">Open Route Planner</a>
      }
    </div>

    @if (loading()) {
      <div class="kpi-grid">
        @for (i of [1, 2, 3, 4]; track i) {
          <div class="card kpi-card">
            <div class="skeleton" style="height: 11px; width: 45%;"></div>
            <div class="skeleton" style="height: 30px; width: 35%; margin: 12px 0 8px;"></div>
            <div class="skeleton" style="height: 11px; width: 72%;"></div>
          </div>
        }
      </div>
      <div class="card" style="margin-top: 18px;">
        <app-skeleton-table [rows]="5" [cols]="6" />
      </div>
    } @else {
      <div class="kpi-grid">
        @for (card of cards(); track card.label) {
          <a class="card kpi-card" [routerLink]="card.link">
            <div class="kpi-label">{{ card.label }}</div>
            <div class="kpi-val">{{ card.value }}</div>
            <div class="kpi-hint">{{ card.hint }}</div>
          </a>
        }
      </div>
    }

    @if (recentTrips().length > 0) {
      <div class="card" style="margin-top: 18px;">
        <div class="section-head">
          <h2>Recent Trips</h2>
          <a routerLink="/trips">View all</a>
        </div>
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>ID</th>
                <th>Status</th>
                <th>Commodity</th>
                <th>Load (t)</th>
                <th>Source</th>
                <th>Start Time</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              @for (t of recentTrips(); track t.id) {
                <tr>
                  <td>#{{ t.id }}</td>
                  <td>
                    <span class="badge" [class.badge-success]="t.status === 'completed'" [class.badge-warning]="t.status === 'ongoing'" [class.badge-danger]="t.status === 'cancelled'">
                      {{ t.status }}
                    </span>
                  </td>
                  <td>{{ t.commodity || '—' }}</td>
                  <td>{{ t.load_tonnes ?? '—' }}</td>
                  <td><span class="badge">{{ t.data_source }}</span></td>
                  <td>{{ t.start_time || '—' }}</td>
                  <td><a [routerLink]="['/trips', t.id]">Inspect &rarr;</a></td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </div>
    }
  `,
  styles: [
    `
      .kpi-grid {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
        gap: 14px;
      }
      .kpi-card {
        display: block;
        color: inherit;
        border-top: 3px solid var(--primary);
        transition: transform 0.12s ease, border-color 0.12s ease, box-shadow 0.15s ease;
      }
      .kpi-card:nth-child(even) {
        border-top-color: var(--accent);
      }
      .kpi-card:hover {
        text-decoration: none;
        transform: translateY(-2px);
        border-color: var(--primary);
        box-shadow: 0 10px 24px rgba(15, 37, 68, 0.08);
      }
      .kpi-label {
        font-size: 0.76rem;
        font-weight: 600;
        text-transform: uppercase;
        color: var(--text-muted);
      }
      .kpi-val {
        font-size: 1.95rem;
        font-weight: 700;
        color: var(--navy);
        margin: 6px 0 4px;
      }
      .kpi-hint {
        font-size: 0.8rem;
        color: var(--text-muted);
      }
      .section-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        margin-bottom: 10px;
      }
      .section-head h2 {
        margin: 0;
        font-size: 1rem;
      }
    `,
  ],
})
export class DashboardComponent implements OnInit {
  readonly auth = inject(AuthService);
  private readonly api = inject(ApiService);

  readonly loading = signal(true);
  readonly cards = signal<KpiCard[]>([]);
  readonly recentTrips = signal<Trip[]>([]);

  ngOnInit(): void {
    const emptyPage = <T>(): Page<T> => ({ items: [], total: 0, page: 1, page_size: 1, pages: 0 });
    const safeList = <T>(resource: string, path: string, pageSize = 1) =>
      this.auth.can(resource, 'read')
        ? this.api.list<T>(path, { page_size: pageSize }).pipe(catchError(() => of(emptyPage<T>())))
        : of(null);

    forkJoin({
      godowns: safeList<Godown>('godowns', 'godowns'),
      odPairs: safeList<OdPair>('od_pairs', 'od-pairs'),
      trips: safeList<Trip>('trips', 'trips', 6),
      vehicles: safeList<Vehicle>('vehicles', 'vehicles'),
      routes: safeList<Route>('routes', 'routes'),
      analyses: safeList<TripAnalysis>('trip_analysis', 'trip-analysis'),
    }).subscribe((res) => {
      const next: KpiCard[] = [];
      if (res.godowns) {
        next.push({ label: 'Godowns', value: res.godowns.total, link: '/godowns', hint: 'Visible storage facilities' });
      }
      if (res.odPairs) {
        next.push({ label: 'OD Pairs', value: res.odPairs.total, link: '/od-pairs', hint: 'FCI → GSCSCL corridors' });
      }
      if (res.trips) {
        next.push({ label: 'Trips', value: res.trips.total, link: '/trips', hint: 'Latest telemetry & playback' });
        this.recentTrips.set(res.trips.items);
      }
      if (res.vehicles) {
        next.push({ label: 'Vehicles', value: res.vehicles.total, link: '/fleet', hint: 'Registered GPS-enabled fleet' });
      }
      if (res.routes) {
        next.push({ label: 'Routes', value: res.routes.total, link: '/routes', hint: 'Historical & recommended paths' });
      }
      if (res.analyses) {
        next.push({ label: 'Trip Analyses', value: res.analyses.total, link: '/analysis', hint: 'Deviation & anomaly reviews' });
      }
      this.cards.set(next);
      this.loading.set(false);
    });
  }
}
