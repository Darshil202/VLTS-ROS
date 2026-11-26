import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../core/auth/auth.service';
import { Godown, OdPair, OdPairCreate, Page } from '../../core/models/vlts.models';
import { ApiService, extractApiError } from '../../core/services/api.service';
import { ConfirmDialogService } from '../../core/services/confirm-dialog.service';
import { SkeletonTableComponent } from '../../shared/components/skeleton-table.component';

@Component({
  selector: 'app-od-pairs',
  standalone: true,
  imports: [FormsModule, SkeletonTableComponent],
  template: `
    <div class="page-header">
      <div>
        <h1>OD Pairs</h1>
        <p class="page-subtitle">Valid corridors from FCI origin godowns to GSCSCL destinations</p>
      </div>
      @if (auth.can('od_pairs', 'create')) {
        <button class="btn btn-primary" type="button" (click)="openCreate()">+ Add OD Pair</button>
      }
    </div>

    @if (error()) {
      <div class="alert alert-error">{{ error() }}</div>
    }

    <div class="card">
      @if (loading()) {
        <app-skeleton-table [rows]="4" [cols]="5" />
      } @else if (data(); as p) {
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>ID</th>
                <th>Origin (FCI)</th>
                <th>Destination (GSCSCL)</th>
                <th>Std Distance (km)</th>
                <th>Active</th>
                @if (auth.can('od_pairs', 'delete')) {
                  <th>Actions</th>
                }
              </tr>
            </thead>
            <tbody>
              @for (pair of p.items; track pair.id) {
                <tr>
                  <td>#{{ pair.id }}</td>
                  <td>{{ godownName(pair.origin_godown_id) }}</td>
                  <td>{{ godownName(pair.destination_godown_id) }}</td>
                  <td>{{ pair.standard_distance_km ?? '—' }}</td>
                  <td>
                    <span class="badge" [class.badge-success]="pair.is_active">{{ pair.is_active ? 'active' : 'inactive' }}</span>
                  </td>
                  @if (auth.can('od_pairs', 'delete')) {
                    <td>
                      <button class="btn btn-sm btn-danger" type="button" (click)="remove(pair.id)">Delete</button>
                    </td>
                  }
                </tr>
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
            <h2>New OD Pair</h2>
            <button class="btn btn-sm" type="button" (click)="showModal.set(false)">Close</button>
          </div>
          <form (ngSubmit)="save()" class="form-grid">
            <div class="field">
              <label>Origin Godown (FCI)</label>
              <select class="select" [(ngModel)]="form.origin_godown_id" name="origin_godown_id" required>
                @for (g of fciGodowns(); track g.id) {
                  <option [ngValue]="g.id">{{ g.name }} ({{ g.code }})</option>
                }
              </select>
            </div>
            <div class="field">
              <label>Destination Godown (GSCSCL)</label>
              <select class="select" [(ngModel)]="form.destination_godown_id" name="destination_godown_id" required>
                @for (g of gscsclGodowns(); track g.id) {
                  <option [ngValue]="g.id">{{ g.name }} ({{ g.code }})</option>
                }
              </select>
            </div>
            <div class="field">
              <label>Standard Distance (km)</label>
              <input class="input" type="number" step="0.1" [(ngModel)]="form.standard_distance_km" name="standard_distance_km" />
            </div>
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
export class OdPairsComponent implements OnInit {
  readonly auth = inject(AuthService);
  private readonly api = inject(ApiService);
  private readonly confirm = inject(ConfirmDialogService);

  readonly data = signal<Page<OdPair> | null>(null);
  readonly loading = signal(true);
  readonly godowns = signal<Godown[]>([]);
  readonly fciGodowns = signal<Godown[]>([]);
  readonly gscsclGodowns = signal<Godown[]>([]);
  readonly error = signal<string | null>(null);
  readonly showModal = signal(false);

  form: OdPairCreate = { origin_godown_id: 0, destination_godown_id: 0, is_active: true };

  ngOnInit(): void {
    this.api.list<Godown>('godowns', { page_size: 200 }).subscribe({
      next: (r) => {
        this.godowns.set(r.items);
        this.fciGodowns.set(r.items.filter((g) => g.type === 'FCI'));
        this.gscsclGodowns.set(r.items.filter((g) => g.type === 'GSCSCL'));
      },
    });
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.error.set(null);
    this.api.list<OdPair>('od-pairs', { page_size: 100 }).subscribe({
      next: (res) => this.data.set(res),
      error: (err) => {
        this.error.set(extractApiError(err));
        this.loading.set(false);
      },
      complete: () => this.loading.set(false),
    });
  }

  godownName(id: number): string {
    const g = this.godowns().find((x) => x.id === id);
    return g ? `${g.name} (${g.code})` : `#${id}`;
  }

  openCreate(): void {
    this.form = {
      origin_godown_id: this.fciGodowns()[0]?.id ?? 0,
      destination_godown_id: this.gscsclGodowns()[0]?.id ?? 0,
      standard_distance_km: null,
      is_active: true,
    };
    this.showModal.set(true);
  }

  save(): void {
    this.api.create<OdPair, OdPairCreate>('od-pairs', this.form).subscribe({
      next: () => {
        this.showModal.set(false);
        this.load();
      },
      error: (err) => this.error.set(extractApiError(err)),
    });
  }

  async remove(id: number): Promise<void> {
    if (!(await this.confirm.confirmDelete(`OD Pair #${id}`))) {
      return;
    }
    this.api.remove('od-pairs', id).subscribe({
      next: () => {
        this.confirm.toastSuccess(`OD Pair #${id} deleted`);
        this.load();
      },
      error: (err) => this.error.set(extractApiError(err)),
    });
  }
}
