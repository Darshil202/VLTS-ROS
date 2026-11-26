import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../core/auth/auth.service';
import {
  Godown,
  OdPair,
  PlannedRouteOption,
  Recommendation,
  RoutePlannerResponse,
} from '../../core/models/vlts.models';
import { ApiService, extractApiError } from '../../core/services/api.service';
import {
  LeafletMapComponent,
  MapGeoJsonLayer,
  MapMarker,
} from '../../shared/components/leaflet-map.component';

@Component({
  selector: 'app-route-planner',
  standalone: true,
  imports: [FormsModule, LeafletMapComponent],
  template: `
    <div class="page-header">
      <div>
        <h1>OSRM Route Planner</h1>
        <p class="page-subtitle">Evaluate up to 3 candidate routes with scoring and optional Ollama dispatch brief</p>
      </div>
    </div>

    @if (error()) {
      <div class="alert alert-error">{{ error() }}</div>
    }
    @if (savedMsg()) {
      <div class="alert alert-success">{{ savedMsg() }}</div>
    }

    <div class="planner-layout">
      <div class="card controls-col">
        <div class="field">
          <label>Origin Godown</label>
          <select class="select" [(ngModel)]="originId" name="originId">
            @for (g of godowns(); track g.id) {
              <option [ngValue]="g.id">{{ g.name }} ({{ g.type }} &middot; {{ g.code }})</option>
            }
          </select>
        </div>

        <div class="field" style="margin-top: 10px;">
          <label>Destination Godown</label>
          <select class="select" [(ngModel)]="destinationId" name="destinationId">
            @for (g of godowns(); track g.id) {
              <option [ngValue]="g.id">{{ g.name }} ({{ g.type }} &middot; {{ g.code }})</option>
            }
          </select>
        </div>

        <label class="check-row">
          <input type="checkbox" [(ngModel)]="includeBrief" name="includeBrief" />
          Generate Ollama AI dispatch brief
        </label>

        <button class="btn btn-primary" type="button" style="width: 100%;" (click)="findRoutes()" [disabled]="planning()">
          {{ planning() ? 'Calculating routes...' : 'Find best routes' }}
        </button>

        @if (planning()) {
          <div class="route-list">
            @for (i of [1, 2, 3]; track i) {
              <div class="route-option">
                <div class="skeleton" style="height: 15px; width: 45%; margin-bottom: 8px;"></div>
                <div class="skeleton" style="height: 13px; width: 62%; margin-bottom: 6px;"></div>
                <div class="skeleton" style="height: 11px; width: 80%;"></div>
              </div>
            }
          </div>
          <div class="brief-box">
            <div class="skeleton" style="height: 11px; width: 35%; margin-bottom: 8px;"></div>
            <div class="skeleton" style="height: 12px; width: 100%; margin-bottom: 6px;"></div>
            <div class="skeleton" style="height: 12px; width: 84%;"></div>
          </div>
        } @else if (planResult(); as res) {
          <div class="route-list">
            @for (r of res.routes; track r.label; let i = $index) {
              <div
                class="route-option"
                [class.best]="r.best"
                [class.selected]="selectedIndex() === i"
                (click)="selectedIndex.set(i)"
              >
                <div class="route-title">
                  <strong>{{ r.label }}</strong>
                  <div class="badges">
                    @if (r.best) {
                      <span class="badge badge-success">Best score</span>
                    }
                    <span class="badge">Score {{ r.score }}</span>
                  </div>
                </div>
                <div class="route-metrics">{{ r.minutes }} min &middot; {{ r.km }} km</div>
                <div class="route-roads">via {{ r.main_roads.join(', ') || 'Primary road network' }}</div>
              </div>
            }
          </div>

          <div class="brief-box">
            <div class="brief-label">Dispatch Brief</div>
            @if (res.brief) {
              <p>{{ res.brief }}</p>
            } @else {
              <p class="muted">AI brief skipped or Ollama model unavailable.</p>
            }
          </div>

          @if (auth.can('recommendations', 'create') && matchingOdPair()) {
            <button
              class="btn"
              type="button"
              style="width: 100%; margin-top: 10px;"
              (click)="saveRecommendation(res)"
              [disabled]="savingRec()"
            >
              {{ savingRec() ? 'Saving...' : 'Save Selected as Recommendation' }}
            </button>
          }
        }
      </div>

      <div class="card map-col">
        <app-leaflet-map
          height="580px"
          [markers]="mapMarkers()"
          [geoJsonLayers]="mapLayers()"
        />
      </div>
    </div>
  `,
  styles: [
    `
      .planner-layout {
        display: grid;
        grid-template-columns: 360px 1fr;
        gap: 16px;
        align-items: start;
      }
      .check-row {
        display: flex;
        align-items: center;
        gap: 8px;
        margin: 12px 0;
        font-size: 0.85rem;
        color: var(--text-muted);
      }
      .route-list {
        display: flex;
        flex-direction: column;
        gap: 8px;
        margin-top: 14px;
      }
      .route-option {
        border: 1px solid var(--border);
        border-radius: 8px;
        padding: 10px 12px;
        cursor: pointer;
        transition: border-color 0.15s, background 0.15s;
      }
      .route-option.best {
        border-color: #a7f3d0;
        background: #ecfdf5;
      }
      .route-option.selected {
        border-color: var(--primary);
        box-shadow: 0 0 0 2px rgba(37, 137, 245, 0.18);
      }
      .route-title {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
      }
      .badges {
        display: flex;
        gap: 4px;
      }
      .route-metrics {
        font-weight: 600;
        margin-top: 4px;
      }
      .route-roads {
        font-size: 0.8rem;
        color: var(--text-muted);
        margin-top: 2px;
      }
      .brief-box {
        margin-top: 14px;
        padding: 12px;
        border-radius: 8px;
        background: var(--surface-alt);
        border: 1px solid var(--border);
      }
      .brief-label {
        font-size: 0.75rem;
        font-weight: 600;
        text-transform: uppercase;
        color: var(--text-muted);
        margin-bottom: 4px;
      }
      .brief-box p {
        margin: 0;
        font-size: 0.875rem;
      }
      .muted {
        color: var(--text-muted);
      }
      @media (max-width: 960px) {
        .planner-layout {
          grid-template-columns: 1fr;
        }
      }
    `,
  ],
})
export class RoutePlannerComponent implements OnInit {
  readonly auth = inject(AuthService);
  private readonly api = inject(ApiService);

  readonly godowns = signal<Godown[]>([]);
  readonly odPairs = signal<OdPair[]>([]);
  readonly planResult = signal<RoutePlannerResponse | null>(null);
  readonly selectedIndex = signal(0);

  originId: number | null = null;
  destinationId: number | null = null;
  includeBrief = true;

  readonly planning = signal(false);
  readonly savingRec = signal(false);
  readonly error = signal<string | null>(null);
  readonly savedMsg = signal<string | null>(null);

  readonly matchingOdPair = computed(() => {
    const o = this.originId;
    const d = this.destinationId;
    return this.odPairs().find((p) => p.origin_godown_id === o && p.destination_godown_id === d) ?? null;
  });

  readonly mapMarkers = computed<MapMarker[]>(() =>
    this.godowns().map((g) => ({
      lat: g.latitude,
      lon: g.longitude,
      label: `${g.name} (${g.type})`,
      color: g.id === this.originId ? '#18c26b' : g.id === this.destinationId ? '#dc2626' : '#2589f5',
      radius: g.id === this.originId || g.id === this.destinationId ? 9 : 6,
    })),
  );

  readonly mapLayers = computed<MapGeoJsonLayer[]>(() => {
    const res = this.planResult();
    if (!res) {
      return [];
    }
    const sel = this.selectedIndex();
    return res.routes.map((r: PlannedRouteOption, i: number) => ({
      data: r.geometry,
      color: i === sel ? '#2589f5' : '#94a3b8',
      weight: i === sel ? 6 : 4,
      opacity: i === sel ? 0.95 : 0.65,
      bringToFront: i === sel,
      fitBounds: i === sel,
    }));
  });

  ngOnInit(): void {
    this.api.list<Godown>('godowns', { page_size: 200, status: 'active' }).subscribe({
      next: (page) => {
        this.godowns.set(page.items);
        if (page.items.length >= 2) {
          const fci = page.items.find((g) => g.type === 'FCI') ?? page.items[0];
          const dest = page.items.find((g) => g.type === 'GSCSCL' && g.id !== fci.id) ?? page.items[1];
          this.originId = fci.id;
          this.destinationId = dest.id;
        }
      },
      error: (err) => this.error.set(extractApiError(err)),
    });

    if (this.auth.can('od_pairs', 'read')) {
      this.api.list<OdPair>('od-pairs', { page_size: 200 }).subscribe({
        next: (page) => this.odPairs.set(page.items),
      });
    }
  }

  findRoutes(): void {
    if (!this.originId || !this.destinationId) {
      return;
    }
    this.error.set(null);
    this.savedMsg.set(null);
    this.planning.set(true);
    this.api.planRoutes(this.originId, this.destinationId, this.includeBrief).subscribe({
      next: (res) => {
        this.planResult.set(res);
        this.selectedIndex.set(0);
      },
      error: (err) => {
        this.error.set(extractApiError(err));
        this.planning.set(false);
      },
      complete: () => this.planning.set(false),
    });
  }

  saveRecommendation(res: RoutePlannerResponse): void {
    const pair = this.matchingOdPair();
    const chosen = res.routes[this.selectedIndex()];
    if (!pair || !chosen) {
      return;
    }
    this.savingRec.set(true);
    this.error.set(null);
    this.savedMsg.set(null);
    this.api
      .create<Recommendation>('recommendations', {
        od_pair_id: pair.id,
        predicted_distance_km: chosen.km,
        predicted_duration_min: chosen.minutes,
        alternatives_json: res.routes.map((r) => ({
          label: r.label,
          minutes: r.minutes,
          km: r.km,
          score: r.score,
          main_roads: r.main_roads,
        })),
        explanation_text: res.brief ?? `${chosen.label} via ${chosen.main_roads.join(', ')}`,
      })
      .subscribe({
        next: (rec) => this.savedMsg.set(`Saved recommendation #${rec.id} for OD pair #${pair.id}.`),
        error: (err) => {
          this.error.set(extractApiError(err));
          this.savingRec.set(false);
        },
        complete: () => this.savingRec.set(false),
      });
  }
}
