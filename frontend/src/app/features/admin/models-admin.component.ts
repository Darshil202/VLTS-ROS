import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../core/auth/auth.service';
import { ModelRun, Page, PerformanceMetric } from '../../core/models/vlts.models';
import { ApiService, extractApiError } from '../../core/services/api.service';
import { SkeletonTableComponent } from '../../shared/components/skeleton-table.component';

@Component({
  selector: 'app-models-admin',
  standalone: true,
  imports: [FormsModule, SkeletonTableComponent],
  template: `
    <div class="page-header">
      <div>
        <h1>Model Runs & Performance Metrics</h1>
        <p class="page-subtitle">Track route intelligence training runs and efficiency gains</p>
      </div>
      @if (auth.can('model_runs', 'create')) {
        <button class="btn btn-primary" type="button" (click)="showModal.set(true)">+ Record Model Run</button>
      }
    </div>

    @if (error()) {
      <div class="alert alert-error">{{ error() }}</div>
    }

    <div class="card">
      <h2 style="margin: 0 0 10px; font-size: 1rem;">Model Runs</h2>
      @if (loading()) {
        <app-skeleton-table [rows]="4" [cols]="5" />
      } @else if (runs(); as p) {
        <div class="table-wrap">
          <table class="data-table">
            <thead><tr><th>ID</th><th>Version</th><th>Status</th><th>Train Count</th><th>Trained At</th></tr></thead>
            <tbody>
              @for (m of p.items; track m.id) {
                <tr>
                  <td>#{{ m.id }}</td>
                  <td><code>{{ m.version }}</code></td>
                  <td>
                    <span class="badge" [class.badge-success]="m.status === 'success'" [class.badge-warning]="m.status === 'running'" [class.badge-danger]="m.status === 'failed'">
                      {{ m.status }}
                    </span>
                  </td>
                  <td>{{ m.train_count ?? '—' }}</td>
                  <td>{{ m.trained_at || '—' }}</td>
                </tr>
              } @empty {
                <tr><td colspan="5" style="color: var(--text-muted);">No model runs recorded.</td></tr>
              }
            </tbody>
          </table>
        </div>
      }
    </div>

    <div class="card" style="margin-top: 14px;">
      <h2 style="margin: 0 0 10px; font-size: 1rem;">Performance Metrics</h2>
      @if (metrics(); as mp) {
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>Period</th>
                <th>OD Pair</th>
                <th>Deviation Reduction</th>
                <th>Efficiency Gain</th>
                <th>Accuracy</th>
                <th>Avg Latency (ms)</th>
              </tr>
            </thead>
            <tbody>
              @for (pm of mp.items; track pm.id) {
                <tr>
                  <td>{{ pm.period_start }} &rarr; {{ pm.period_end }}</td>
                  <td>{{ pm.od_pair_id ? '#' + pm.od_pair_id : 'Overall' }}</td>
                  <td>{{ pm.deviation_reduction_pct ?? '—' }}%</td>
                  <td>{{ pm.efficiency_gain_pct ?? '—' }}%</td>
                  <td>{{ pm.accuracy ?? '—' }}</td>
                  <td>{{ pm.avg_latency_ms ?? '—' }}</td>
                </tr>
              } @empty {
                <tr><td colspan="6" style="color: var(--text-muted);">No performance metrics recorded.</td></tr>
              }
            </tbody>
          </table>
        </div>
      }
    </div>

    @if (showModal()) {
      <div class="modal-backdrop">
        <div class="modal-card">
          <div class="modal-header">
            <h2>Record Model Run</h2>
            <button class="btn btn-sm" type="button" (click)="showModal.set(false)">Close</button>
          </div>
          <form (ngSubmit)="createRun()" class="form-grid">
            <div class="field"><label>Version</label><input class="input" [(ngModel)]="version" name="version" required placeholder="v1.0.0" /></div>
            <div style="grid-column: 1 / -1; display: flex; justify-content: flex-end; gap: 8px; margin-top: 8px;">
              <button class="btn" type="button" (click)="showModal.set(false)">Cancel</button>
              <button class="btn btn-primary" type="submit">Create</button>
            </div>
          </form>
        </div>
      </div>
    }
  `,
})
export class ModelsAdminComponent implements OnInit {
  readonly auth = inject(AuthService);
  private readonly api = inject(ApiService);

  readonly runs = signal<Page<ModelRun> | null>(null);
  readonly metrics = signal<Page<PerformanceMetric> | null>(null);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  readonly showModal = signal(false);
  version = '';

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.api.list<ModelRun>('model-runs', { page_size: 50 }).subscribe({
      next: (res) => this.runs.set(res),
      error: (err) => {
        this.error.set(extractApiError(err));
        this.loading.set(false);
      },
      complete: () => this.loading.set(false),
    });
    if (this.auth.can('performance_metrics', 'read')) {
      this.api.list<PerformanceMetric>('performance-metrics', { page_size: 50 }).subscribe({
        next: (res) => this.metrics.set(res),
      });
    }
  }

  createRun(): void {
    this.api.create<ModelRun>('model-runs', { version: this.version.trim(), status: 'running' }).subscribe({
      next: () => {
        this.showModal.set(false);
        this.version = '';
        this.load();
      },
      error: (err) => this.error.set(extractApiError(err)),
    });
  }
}
