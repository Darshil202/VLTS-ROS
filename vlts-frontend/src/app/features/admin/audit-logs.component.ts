import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AuditLog, Page } from '../../core/models/vlts.models';
import { ApiService, extractApiError } from '../../core/services/api.service';
import { SkeletonTableComponent } from '../../shared/components/skeleton-table.component';

@Component({
  selector: 'app-audit-logs',
  standalone: true,
  imports: [FormsModule, SkeletonTableComponent],
  template: `
    <div class="page-header">
      <div>
        <h1>Audit Logs</h1>
        <p class="page-subtitle">Immutable record of logins, failures, and data mutations</p>
      </div>
    </div>

    @if (error()) {
      <div class="alert alert-error">{{ error() }}</div>
    }

    <div class="card">
      <div class="toolbar">
        <input class="input" style="max-width: 180px;" placeholder="Filter action..." [(ngModel)]="actionFilter" (keyup.enter)="load(1)" />
        <input class="input" style="max-width: 180px;" placeholder="Filter entity..." [(ngModel)]="entityFilter" (keyup.enter)="load(1)" />
        <button class="btn btn-sm" type="button" (click)="load(1)">Filter</button>
      </div>

      @if (loading()) {
        <app-skeleton-table [rows]="6" [cols]="6" />
      } @else if (data(); as p) {
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>Timestamp</th>
                <th>User ID</th>
                <th>Action</th>
                <th>Entity</th>
                <th>Entity ID</th>
                <th>IP</th>
              </tr>
            </thead>
            <tbody>
              @for (row of p.items; track row.id) {
                <tr>
                  <td>{{ row.timestamp }}</td>
                  <td>{{ row.user_id ?? '—' }}</td>
                  <td><span class="badge">{{ row.action }}</span></td>
                  <td>{{ row.entity || '—' }}</td>
                  <td>{{ row.entity_id ?? '—' }}</td>
                  <td><code>{{ row.ip || '—' }}</code></td>
                </tr>
              }
            </tbody>
          </table>
        </div>

        <div class="pager">
          <span>Total: {{ p.total }} &middot; Page {{ p.page }} of {{ p.pages || 1 }}</span>
          <div style="display: flex; gap: 8px;">
            <button class="btn btn-sm" type="button" [disabled]="p.page <= 1" (click)="load(p.page - 1)">Prev</button>
            <button class="btn btn-sm" type="button" [disabled]="p.page >= p.pages" (click)="load(p.page + 1)">Next</button>
          </div>
        </div>
      }
    </div>
  `,
})
export class AuditLogsComponent implements OnInit {
  private readonly api = inject(ApiService);

  readonly data = signal<Page<AuditLog> | null>(null);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  actionFilter = '';
  entityFilter = '';

  ngOnInit(): void {
    this.load(1);
  }

  load(page: number): void {
    this.loading.set(true);
    this.error.set(null);
    this.api
      .list<AuditLog>('audit-logs', {
        page,
        page_size: 50,
        action: this.actionFilter.trim() || undefined,
        entity: this.entityFilter.trim() || undefined,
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
}
