import { Component, OnDestroy, OnInit, computed, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { GeofenceEventRow, Trip, TripStop, TripTrack } from '../../core/models/vlts.models';
import { ApiService, extractApiError } from '../../core/services/api.service';
import {
  LeafletMapComponent,
  MapMarker,
  MapPolyline,
} from '../../shared/components/leaflet-map.component';

@Component({
  selector: 'app-trip-detail',
  standalone: true,
  imports: [FormsModule, RouterLink, LeafletMapComponent],
  template: `
    <div class="page-header">
      <div>
        <a routerLink="/trips" style="font-size: 0.85rem;">&larr; Back to trips</a>
        <h1 style="margin-top: 4px;">Trip #{{ id() }} Playback</h1>
      </div>
      <label class="toggle-row">
        <input type="checkbox" [(ngModel)]="includeOutliers" (ngModelChange)="loadTrack()" />
        Include GPS outliers
      </label>
    </div>

    @if (error()) {
      <div class="alert alert-error">{{ error() }}</div>
    }

    @if (trip(); as t) {
      <div class="summary-strip">
        <div class="card"><span class="lbl">Status</span><strong>{{ t.status }}</strong></div>
        <div class="card"><span class="lbl">Commodity</span><strong>{{ t.commodity || '—' }}</strong></div>
        <div class="card"><span class="lbl">Load / Verified</span><strong>{{ t.load_tonnes ?? '—' }} / {{ t.verified_weight ?? '—' }} t</strong></div>
        <div class="card"><span class="lbl">Source</span><strong>{{ t.data_source }}</strong></div>
        <div class="card"><span class="lbl">GPS Points</span><strong>{{ track()?.count ?? 0 }}</strong></div>
      </div>
    } @else if (!error()) {
      <div class="summary-strip">
        @for (i of [1, 2, 3, 4, 5]; track i) {
          <div class="card">
            <div class="skeleton" style="height: 10px; width: 48%; margin-bottom: 8px;"></div>
            <div class="skeleton" style="height: 18px; width: 65%;"></div>
          </div>
        }
      </div>
    }

    <div class="card" style="margin-top: 14px;">
      <app-leaflet-map height="440px" [polylines]="polylines()" [markers]="markers()" />

      @if (track(); as tr) {
        @if (tr.points.length > 0) {
          <div class="playback-bar">
            <button class="btn btn-primary btn-sm" type="button" (click)="togglePlay()">
              {{ playing() ? 'Pause' : 'Play' }}
            </button>
            <input
              type="range"
              min="0"
              [max]="tr.points.length - 1"
              [ngModel]="cursor()"
              (ngModelChange)="seek($event)"
              style="flex: 1;"
            />
            <span class="readout">
              Point {{ cursor() + 1 }}/{{ tr.points.length }}
              @if (currentPoint(); as cp) {
                &middot; {{ cp.t }}
                &middot; {{ cp.speed ?? 0 }} km/h
                @if (cp.stopped) {
                  <span class="badge badge-warning">STOPPED</span>
                }
              }
            </span>
          </div>
        } @else {
          <p style="margin: 12px 0 0; color: var(--text-muted);">No GPS points recorded for this trip.</p>
        }
      }
    </div>

    <div class="detail-grid">
      <div class="card">
        <h3>Trip Stops ({{ stops().length }})</h3>
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr><th>Type</th><th>Duration (min)</th><th>Start</th></tr>
            </thead>
            <tbody>
              @for (s of stops(); track s.id) {
                <tr>
                  <td><span class="badge">{{ s.stop_type }}</span></td>
                  <td>{{ s.duration_min ?? '—' }}</td>
                  <td>{{ s.start_time || '—' }}</td>
                </tr>
              } @empty {
                <tr><td colspan="3" style="color: var(--text-muted);">No stops recorded.</td></tr>
              }
            </tbody>
          </table>
        </div>
      </div>

      <div class="card">
        <h3>Geofence Events ({{ events().length }})</h3>
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr><th>Event</th><th>Godown</th><th>Timestamp</th></tr>
            </thead>
            <tbody>
              @for (e of events(); track e.id) {
                <tr>
                  <td><span class="badge badge-info">{{ e.event }}</span></td>
                  <td>#{{ e.godown_id }}</td>
                  <td>{{ e.timestamp }}</td>
                </tr>
              } @empty {
                <tr><td colspan="3" style="color: var(--text-muted);">No geofence events recorded.</td></tr>
              }
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `,
  styles: [
    `
      .toggle-row {
        display: flex;
        align-items: center;
        gap: 6px;
        font-size: 0.85rem;
      }
      .summary-strip {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
        gap: 10px;
      }
      .summary-strip .card {
        display: flex;
        flex-direction: column;
        gap: 2px;
        padding: 12px 14px;
      }
      .lbl {
        font-size: 0.72rem;
        text-transform: uppercase;
        color: var(--text-muted);
        font-weight: 600;
      }
      .playback-bar {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 12px;
        margin-top: 12px;
      }
      .readout {
        font-size: 0.82rem;
        color: var(--text-muted);
      }
      .detail-grid {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
        gap: 14px;
        margin-top: 14px;
      }
      h3 {
        margin: 0 0 10px;
        font-size: 0.98rem;
      }
    `,
  ],
})
export class TripDetailComponent implements OnInit, OnDestroy {
  readonly id = input.required<string>();
  private readonly api = inject(ApiService);

  readonly trip = signal<Trip | null>(null);
  readonly track = signal<TripTrack | null>(null);
  readonly stops = signal<TripStop[]>([]);
  readonly events = signal<GeofenceEventRow[]>([]);
  readonly error = signal<string | null>(null);

  includeOutliers = false;
  readonly cursor = signal(0);
  readonly playing = signal(false);
  private timer: ReturnType<typeof setInterval> | null = null;

  readonly currentPoint = computed(() => {
    const pts = this.track()?.points ?? [];
    return pts[this.cursor()] ?? null;
  });

  readonly polylines = computed<MapPolyline[]>(() => {
    const pts = this.track()?.points ?? [];
    if (pts.length === 0) {
      return [];
    }
    const idx = Math.min(this.cursor(), pts.length - 1);
    return [
      {
        coordinates: pts.map((p) => [p.lat, p.lon]),
        color: '#94a3b8',
        weight: 4,
        opacity: 0.65,
      },
      {
        coordinates: pts.slice(0, idx + 1).map((p) => [p.lat, p.lon]),
        color: '#2589f5',
        weight: 5,
        opacity: 0.95,
      },
    ];
  });

  readonly markers = computed<MapMarker[]>(() => {
    const list: MapMarker[] = [];
    const cur = this.currentPoint();
    if (cur) {
      list.push({
        lat: cur.lat,
        lon: cur.lon,
        label: `Vehicle (${cur.speed ?? 0} km/h)`,
        color: cur.stopped ? '#d97706' : '#18c26b',
        radius: 9,
      });
    }
    for (const s of this.stops()) {
      if (s.lat != null && s.lon != null) {
        list.push({
          lat: s.lat,
          lon: s.lon,
          label: `Stop: ${s.stop_type} (${s.duration_min ?? '?'} min)`,
          color: '#dc2626',
          radius: 6,
        });
      }
    }
    return list;
  });

  ngOnInit(): void {
    const tripId = Number(this.id());
    forkJoin({
      trip: this.api.get<Trip>('trips', tripId),
      stops: this.api.list<TripStop>('trip-stops', { trip_id: tripId, page_size: 100 }),
      events: this.api.list<GeofenceEventRow>('geofence-events', { trip_id: tripId, page_size: 100 }),
    }).subscribe({
      next: (res) => {
        this.trip.set(res.trip);
        this.stops.set(res.stops.items);
        this.events.set(res.events.items);
      },
      error: (err) => this.error.set(extractApiError(err)),
    });
    this.loadTrack();
  }

  ngOnDestroy(): void {
    this.stopTimer();
  }

  loadTrack(): void {
    const tripId = Number(this.id());
    this.api.getTripTrack(tripId, this.includeOutliers).subscribe({
      next: (t) => {
        this.track.set(t);
        this.cursor.set(t.points.length > 0 ? t.points.length - 1 : 0);
      },
      error: (err) => this.error.set(extractApiError(err)),
    });
  }

  seek(val: number): void {
    this.cursor.set(Number(val));
  }

  togglePlay(): void {
    if (this.playing()) {
      this.stopTimer();
      return;
    }
    const pts = this.track()?.points ?? [];
    if (pts.length === 0) {
      return;
    }
    if (this.cursor() >= pts.length - 1) {
      this.cursor.set(0);
    }
    this.playing.set(true);
    this.timer = setInterval(() => {
      const next = this.cursor() + 1;
      if (next >= pts.length) {
        this.stopTimer();
      } else {
        this.cursor.set(next);
      }
    }, 500);
  }

  private stopTimer(): void {
    this.playing.set(false);
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }
}
