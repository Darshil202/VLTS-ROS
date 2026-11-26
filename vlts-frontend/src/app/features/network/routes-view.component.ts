import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { AuthService } from '../../core/auth/auth.service';
import { Page, Route, RouteSegment, RouteStat, Toll } from '../../core/models/vlts.models';
import { ApiService, extractApiError } from '../../core/services/api.service';
import { LeafletMapComponent, MapGeoJsonLayer } from '../../shared/components/leaflet-map.component';
import { SkeletonTableComponent } from '../../shared/components/skeleton-table.component';

@Component({
  selector: 'app-routes-view',
  standalone: true,
  imports: [LeafletMapComponent, SkeletonTableComponent],
  template: `
    <div class="page-header">
      <div>
        <h1>Routes, Segments & Tolls</h1>
        <p class="page-subtitle">Inspect saved route geometries, segment breakdown, and toll plazas</p>
      </div>
    </div>

    @if (error()) {
      <div class="alert alert-error">{{ error() }}</div>
    }

    <div class="card">
      @if (loading()) {
        <app-skeleton-table [rows]="5" [cols]="7" />
      } @else if (routesPage(); as p) {
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>ID</th>
                <th>Name</th>
                <th>OD Pair</th>
                <th>Type</th>
                <th>Distance (km)</th>
                <th>Preferred</th>
                <th>Version</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              @for (r of p.items; track r.id) {
                <tr>
                  <td>#{{ r.id }}</td>
                  <td>{{ r.name || 'Unnamed route' }}</td>
                  <td>#{{ r.od_pair_id }}</td>
                  <td><span class="badge">{{ r.type }}</span></td>
                  <td>{{ r.distance_km ?? '—' }}</td>
                  <td>
                    @if (r.is_preferred) {
                      <span class="badge badge-success">Preferred</span>
                    } @else {
                      <span>—</span>
                    }
                  </td>
                  <td>v{{ r.version }}</td>
                  <td><button class="btn btn-sm" type="button" (click)="selectRoute(r)">Inspect</button></td>
                </tr>
              } @empty {
                <tr><td colspan="8" style="color: var(--text-muted); text-align: center; padding: 20px;">No routes saved yet.</td></tr>
              }
            </tbody>
          </table>
        </div>
      }
    </div>

    @if (selected(); as sr) {
      <div class="card" style="margin-top: 14px;">
        <div class="modal-header">
          <h2>{{ sr.name || 'Route #' + sr.id }}</h2>
          <button class="btn btn-sm" type="button" (click)="selected.set(null)">Close</button>
        </div>

        @if (selectedLayers().length > 0) {
          <app-leaflet-map height="300px" [geoJsonLayers]="selectedLayers()" />
        }

        <div class="detail-grid">
          <div>
            <h3>Segments ({{ segments().length }})</h3>
            <div class="table-wrap">
              <table class="data-table">
                <thead><tr><th>#</th><th>Road</th><th>Type</th><th>Cond</th><th>Km</th></tr></thead>
                <tbody>
                  @for (s of segments(); track s.id) {
                    <tr>
                      <td>{{ s.sequence }}</td>
                      <td>{{ s.road_name || '—' }}</td>
                      <td>{{ s.road_type || '—' }}</td>
                      <td>{{ s.condition || '—' }}</td>
                      <td>{{ s.length_km ?? '—' }}</td>
                    </tr>
                  } @empty {
                    <tr><td colspan="5" style="color: var(--text-muted);">No segments.</td></tr>
                  }
                </tbody>
              </table>
            </div>
          </div>

          <div>
            <h3>Statistics ({{ stats().length }})</h3>
            <div class="table-wrap">
              <table class="data-table">
                <thead><tr><th>Period</th><th>Trips</th><th>Avg min</th><th>Reliability</th></tr></thead>
                <tbody>
                  @for (st of stats(); track st.id) {
                    <tr>
                      <td>{{ st.period_start }} &rarr; {{ st.period_end }}</td>
                      <td>{{ st.trip_count ?? '—' }}</td>
                      <td>{{ st.avg_duration_min ?? '—' }}</td>
                      <td>{{ st.reliability_score ?? '—' }}</td>
                    </tr>
                  } @empty {
                    <tr><td colspan="4" style="color: var(--text-muted);">No route stats.</td></tr>
                  }
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    }

    @if (tolls().length > 0) {
      <div class="card" style="margin-top: 14px;">
        <h3 style="margin: 0 0 10px;">Toll Plazas ({{ tolls().length }})</h3>
        <div class="table-wrap">
          <table class="data-table">
            <thead><tr><th>Name</th><th>Coords</th></tr></thead>
            <tbody>
              @for (tl of tolls(); track tl.id) {
                <tr>
                  <td>{{ tl.name }}</td>
                  <td>{{ tl.latitude ?? '—' }}, {{ tl.longitude ?? '—' }}</td>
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
      .detail-grid {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
        gap: 16px;
        margin-top: 14px;
      }
      h3 {
        margin: 0 0 8px;
        font-size: 0.95rem;
      }
    `,
  ],
})
export class RoutesViewComponent implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly api = inject(ApiService);

  readonly routesPage = signal<Page<Route> | null>(null);
  readonly loading = signal(true);
  readonly selected = signal<Route | null>(null);
  readonly segments = signal<RouteSegment[]>([]);
  readonly stats = signal<RouteStat[]>([]);
  readonly tolls = signal<Toll[]>([]);
  readonly error = signal<string | null>(null);

  readonly selectedLayers = computed<MapGeoJsonLayer[]>(() => {
    const r = this.selected();
    return r?.geometry_geojson ? [{ data: r.geometry_geojson, color: '#2589f5', weight: 5 }] : [];
  });

  ngOnInit(): void {
    this.loading.set(true);
    this.api.list<Route>('routes', { page_size: 100 }).subscribe({
      next: (res) => this.routesPage.set(res),
      error: (err) => {
        this.error.set(extractApiError(err));
        this.loading.set(false);
      },
      complete: () => this.loading.set(false),
    });
    if (this.auth.can('tolls', 'read')) {
      this.api.list<Toll>('tolls', { page_size: 100 }).subscribe({
        next: (res) => this.tolls.set(res.items),
      });
    }
  }

  selectRoute(r: Route): void {
    this.selected.set(r);
    if (this.auth.can('route_segments', 'read')) {
      this.api.list<RouteSegment>('route-segments', { route_id: r.id, page_size: 100 }).subscribe({
        next: (res) => this.segments.set(res.items),
      });
    }
    if (this.auth.can('route_stats', 'read')) {
      this.api.list<RouteStat>('route-stats', { route_id: r.id, page_size: 50 }).subscribe({
        next: (res) => this.stats.set(res.items),
      });
    }
  }
}
