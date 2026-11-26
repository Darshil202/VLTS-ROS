import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../core/auth/auth.service';
import { DeviationSegment, Page, TripAnalysis } from '../../core/models/vlts.models';
import { ApiService, extractApiError } from '../../core/services/api.service';
import { LeafletMapComponent, MapGeoJsonLayer } from '../../shared/components/leaflet-map.component';
import { SkeletonTableComponent } from '../../shared/components/skeleton-table.component';

@Component({
  selector: 'app-trip-analysis',
  standalone: true,
  imports: [FormsModule, LeafletMapComponent, SkeletonTableComponent],
  template: `
    <div class="page-header">
      <div>
        <h1>Trip Analysis & Deviations</h1>
        <p class="page-subtitle">Compare actual vs. recommended routes and tag deviation reasons</p>
      </div>
    </div>

    @if (error()) {
      <div class="alert alert-error">{{ error() }}</div>
    }
    @if (msg()) {
      <div class="alert alert-success">{{ msg() }}</div>
    }

    <div class="card">
      <div class="toolbar">
        <select class="select" style="width: 180px;" [(ngModel)]="anomalyFilter" (ngModelChange)="load(1)">
          <option value="">All analyses</option>
          <option value="true">Anomalies only</option>
          <option value="false">Normal only</option>
        </select>
        <button class="btn btn-sm" type="button" (click)="load(page())">Refresh</button>
      </div>

      @if (loading()) {
        <app-skeleton-table [rows]="5" [cols]="8" />
      } @else if (data(); as p) {
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>ID</th>
                <th>Trip</th>
                <th>Actual / Rec (km)</th>
                <th>Extra km</th>
                <th>Deviation %</th>
                <th>Efficiency</th>
                <th>Anomaly</th>
                <th>Deviation Reason</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              @for (a of p.items; track a.id) {
                <tr>
                  <td>#{{ a.id }}</td>
                  <td>#{{ a.trip_id }}</td>
                  <td>{{ a.actual_distance_km ?? '—' }} / {{ a.recommended_distance_km ?? '—' }}</td>
                  <td>{{ a.extra_km ?? '—' }}</td>
                  <td>{{ a.deviation_pct ?? '—' }}%</td>
                  <td>{{ a.efficiency ?? '—' }}</td>
                  <td>
                    <span class="badge" [class.badge-danger]="a.anomaly_flag" [class.badge-success]="!a.anomaly_flag">
                      {{ a.anomaly_flag ? 'Anomaly' : 'Normal' }}
                    </span>
                  </td>
                  <td style="max-width: 240px; white-space: normal;">{{ a.deviation_reason || '—' }}</td>
                  <td style="display: flex; gap: 6px;">
                    <button class="btn btn-sm" type="button" (click)="inspectSegments(a)">Segments</button>
                    @if (auth.can('deviation_tagging', 'update')) {
                      <button class="btn btn-sm btn-primary" type="button" (click)="openTag(a)">Tag reason</button>
                    }
                  </td>
                </tr>
              } @empty {
                <tr><td colspan="9" style="text-align: center; color: var(--text-muted); padding: 20px;">No analyses found.</td></tr>
              }
            </tbody>
          </table>
        </div>
        <div class="pager">
          <span>Total: {{ p.total }}</span>
          <div style="display: flex; gap: 8px;">
            <button class="btn btn-sm" type="button" [disabled]="p.page <= 1" (click)="load(p.page - 1)">Prev</button>
            <button class="btn btn-sm" type="button" [disabled]="p.page >= p.pages" (click)="load(p.page + 1)">Next</button>
          </div>
        </div>
      }
    </div>

    @if (selectedAnalysis(); as sa) {
      <div class="card" style="margin-top: 14px;">
        <div class="modal-header">
          <h2>Deviation Segments for Analysis #{{ sa.id }} (Trip #{{ sa.trip_id }})</h2>
          <button class="btn btn-sm" type="button" (click)="selectedAnalysis.set(null)">Close</button>
        </div>
        @if (segments().length === 0) {
          <p style="color: var(--text-muted);">No deviation segment geometry recorded.</p>
        } @else {
          <app-leaflet-map height="340px" [geoJsonLayers]="segmentLayers()" />
        }
      </div>
    }

    @if (tagging(); as tg) {
      <div class="modal-backdrop">
        <div class="modal-card">
          <div class="modal-header">
            <h2>Tag Deviation Reason (Analysis #{{ tg.id }})</h2>
            <button class="btn btn-sm" type="button" (click)="tagging.set(null)">Close</button>
          </div>
          <form (ngSubmit)="saveTag()" style="display: flex; flex-direction: column; gap: 12px;">
            <div class="field">
              <label>Deviation Reason</label>
              <textarea
                class="textarea"
                rows="3"
                maxlength="1000"
                [(ngModel)]="reasonInput"
                name="reasonInput"
                placeholder="e.g. Highway diversion due to bridge maintenance"
              ></textarea>
            </div>
            <div style="display: flex; justify-content: flex-end; gap: 8px;">
              <button class="btn" type="button" (click)="tagging.set(null)">Cancel</button>
              <button class="btn btn-primary" type="submit">Save Reason</button>
            </div>
          </form>
        </div>
      </div>
    }
  `,
})
export class TripAnalysisComponent implements OnInit {
  readonly auth = inject(AuthService);
  private readonly api = inject(ApiService);

  readonly data = signal<Page<TripAnalysis> | null>(null);
  readonly loading = signal(true);
  readonly page = signal(1);
  readonly error = signal<string | null>(null);
  readonly msg = signal<string | null>(null);

  anomalyFilter = '';

  readonly selectedAnalysis = signal<TripAnalysis | null>(null);
  readonly segments = signal<DeviationSegment[]>([]);

  readonly tagging = signal<TripAnalysis | null>(null);
  reasonInput = '';

  readonly segmentLayers = computed<MapGeoJsonLayer[]>(() =>
    this.segments()
      .filter((s) => s.geometry_geojson !== null)
      .map((s) => ({
        data: s.geometry_geojson!,
        color: '#dc2626',
        weight: 5,
      })),
  );

  ngOnInit(): void {
    this.load(1);
  }

  load(p: number): void {
    this.page.set(p);
    this.loading.set(true);
    this.error.set(null);
    this.api
      .list<TripAnalysis>('trip-analysis', {
        page: p,
        page_size: 25,
        anomaly_flag: this.anomalyFilter === '' ? undefined : this.anomalyFilter === 'true',
      })
      .subscribe({
        next: (res) => this.data.set(res),
        error: (err) => {
          this.error.set(extractApiError(err));
          this.loading.set(false);
        },
        complete: () => this.loading.set(false),
      });
  }

  inspectSegments(a: TripAnalysis): void {
    this.selectedAnalysis.set(a);
    this.api.list<DeviationSegment>('deviation-segments', { trip_analysis_id: a.id, page_size: 100 }).subscribe({
      next: (res) => this.segments.set(res.items),
      error: (err) => this.error.set(extractApiError(err)),
    });
  }

  openTag(a: TripAnalysis): void {
    this.tagging.set(a);
    this.reasonInput = a.deviation_reason ?? '';
  }

  saveTag(): void {
    const a = this.tagging();
    if (!a) {
      return;
    }
    this.msg.set(null);
    this.error.set(null);
    this.api.tagDeviationReason(a.id, this.reasonInput.trim() || null).subscribe({
      next: () => {
        this.tagging.set(null);
        this.msg.set(`Updated deviation reason for analysis #${a.id}.`);
        this.load(this.page());
      },
      error: (err) => this.error.set(extractApiError(err)),
    });
  }
}
