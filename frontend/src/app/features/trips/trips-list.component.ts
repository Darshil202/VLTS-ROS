import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { Godown, Page, Trip, TripCreate, TripLifecycleUpdate, Vehicle } from '../../core/models/vlts.models';
import { ApiService, extractApiError } from '../../core/services/api.service';
import { ConfirmDialogService } from '../../core/services/confirm-dialog.service';
import { EnumService } from '../../core/services/enum.service';
import { SkeletonTableComponent } from '../../shared/components/skeleton-table.component';

@Component({
  selector: 'app-trips-list',
  standalone: true,
  imports: [FormsModule, RouterLink, SkeletonTableComponent],
  template: `
    <div class="page-header">
      <div>
        <h1>Trips & Telemetry</h1>
        <p class="page-subtitle">Filter trips by status, commodity, or source and open GPS playback</p>
      </div>
      @if (auth.can('trips', 'create')) {
        <button class="btn btn-primary" type="button" (click)="openCreate()">+ New Trip</button>
      }
    </div>

    @if (error()) {
      <div class="alert alert-error">{{ error() }}</div>
    }

    <div class="card">
      <div class="toolbar">
        <select class="select" style="width: 160px;" [(ngModel)]="statusFilter" (ngModelChange)="load(1)">
          <option value="">All statuses</option>
          @for (s of enumService.options('trips.status'); track s) {
            <option [value]="s">{{ s }}</option>
          }
        </select>

        <select class="select" style="width: 150px;" [(ngModel)]="commodityFilter" (ngModelChange)="load(1)">
          <option value="">All commodities</option>
          @for (c of enumService.options('trips.commodity'); track c) {
            <option [value]="c">{{ c }}</option>
          }
        </select>

        <select class="select" style="width: 150px;" [(ngModel)]="sourceFilter" (ngModelChange)="load(1)">
          <option value="">All sources</option>
          @for (d of enumService.options('trips.data_source'); track d) {
            <option [value]="d">{{ d }}</option>
          }
        </select>

        <button class="btn btn-sm" type="button" (click)="load(page())">Refresh</button>
      </div>

      @if (loading()) {
        <app-skeleton-table [rows]="6" [cols]="8" />
      } @else if (data(); as p) {
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>ID</th>
                <th>Vehicle</th>
                <th>Origin &rarr; Dest</th>
                <th>Status</th>
                <th>Commodity</th>
                <th>Load (t)</th>
                <th>Source</th>
                <th>Start</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              @for (t of p.items; track t.id) {
                <tr>
                  <td>#{{ t.id }}</td>
                  <td>{{ vehicleLabel(t.vehicle_id) }}</td>
                  <td>{{ godownLabel(t.origin_godown_id) }} &rarr; {{ godownLabel(t.destination_godown_id) }}</td>
                  <td>
                    <span class="badge" [class.badge-success]="t.status === 'completed'" [class.badge-warning]="t.status === 'ongoing'" [class.badge-danger]="t.status === 'cancelled'">
                      {{ t.status }}
                    </span>
                  </td>
                  <td>{{ t.commodity || '—' }}</td>
                  <td>{{ t.load_tonnes ?? '—' }}</td>
                  <td><span class="badge">{{ t.data_source }}</span></td>
                  <td>{{ t.start_time || '—' }}</td>
                  <td class="actions-cell">
                    <a class="btn btn-sm" [routerLink]="['/trips', t.id]">Playback</a>
                    @if (auth.can('trips', 'update')) {
                      <button class="btn btn-sm" type="button" (click)="openLifecycle(t)">Update</button>
                    }
                    @if (auth.can('trips', 'delete')) {
                      <button class="btn btn-sm btn-danger" type="button" (click)="remove(t.id)">Delete</button>
                    }
                  </td>
                </tr>
              } @empty {
                <tr>
                  <td colspan="9" style="text-align: center; color: var(--text-muted); padding: 24px;">
                    No trips match the current filters.
                  </td>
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

    @if (showCreateModal()) {
      <div class="modal-backdrop">
        <div class="modal-card">
          <div class="modal-header">
            <h2>Create Trip</h2>
            <button class="btn btn-sm" type="button" (click)="showCreateModal.set(false)">Close</button>
          </div>
          <form (ngSubmit)="submitCreate()" class="form-grid">
            <div class="field">
              <label>Vehicle</label>
              <select class="select" [(ngModel)]="createForm.vehicle_id" name="vehicle_id" required>
                @for (v of vehicles(); track v.id) {
                  <option [ngValue]="v.id">{{ v.registration_no }}</option>
                }
              </select>
            </div>
            <div class="field">
              <label>Origin Godown (FCI)</label>
              <select class="select" [(ngModel)]="createForm.origin_godown_id" name="origin_godown_id" required>
                @for (g of godowns(); track g.id) {
                  <option [ngValue]="g.id">{{ g.name }} ({{ g.type }})</option>
                }
              </select>
            </div>
            <div class="field">
              <label>Destination Godown (GSCSCL)</label>
              <select class="select" [(ngModel)]="createForm.destination_godown_id" name="destination_godown_id" required>
                @for (g of godowns(); track g.id) {
                  <option [ngValue]="g.id">{{ g.name }} ({{ g.type }})</option>
                }
              </select>
            </div>
            <div class="field">
              <label>Data Source</label>
              <select class="select" [(ngModel)]="createForm.data_source" name="data_source" required>
                @for (d of enumService.options('trips.data_source'); track d) {
                  <option [value]="d">{{ d }}</option>
                }
              </select>
            </div>
            <div class="field">
              <label>Commodity</label>
              <select class="select" [(ngModel)]="createForm.commodity" name="commodity">
                <option [ngValue]="null">None</option>
                @for (c of enumService.options('trips.commodity'); track c) {
                  <option [value]="c">{{ c }}</option>
                }
              </select>
            </div>
            <div class="field">
              <label>Load (tonnes)</label>
              <input class="input" type="number" step="0.1" [(ngModel)]="createForm.load_tonnes" name="load_tonnes" />
            </div>
            <div style="grid-column: 1 / -1; display: flex; justify-content: flex-end; gap: 8px; margin-top: 8px;">
              <button class="btn" type="button" (click)="showCreateModal.set(false)">Cancel</button>
              <button class="btn btn-primary" type="submit">Create Trip</button>
            </div>
          </form>
        </div>
      </div>
    }

    @if (editingTrip(); as et) {
      <div class="modal-backdrop">
        <div class="modal-card">
          <div class="modal-header">
            <h2>Update Trip #{{ et.id }} Lifecycle</h2>
            <button class="btn btn-sm" type="button" (click)="editingTrip.set(null)">Close</button>
          </div>
          <form (ngSubmit)="submitLifecycle()" class="form-grid">
            <div class="field">
              <label>Status</label>
              <select class="select" [(ngModel)]="lifecycleForm.status" name="status">
                @for (s of enumService.options('trips.status'); track s) {
                  <option [value]="s">{{ s }}</option>
                }
              </select>
            </div>
            <div class="field">
              <label>Verified Weight (t)</label>
              <input class="input" type="number" step="0.1" [(ngModel)]="lifecycleForm.verified_weight" name="verified_weight" />
            </div>
            <div style="grid-column: 1 / -1; display: flex; justify-content: flex-end; gap: 8px; margin-top: 8px;">
              <button class="btn" type="button" (click)="editingTrip.set(null)">Cancel</button>
              <button class="btn btn-primary" type="submit">Save</button>
            </div>
          </form>
        </div>
      </div>
    }
  `,
  styles: [
    `
      .actions-cell {
        display: flex;
        gap: 6px;
      }
    `,
  ],
})
export class TripsListComponent implements OnInit {
  readonly auth = inject(AuthService);
  readonly enumService = inject(EnumService);
  private readonly api = inject(ApiService);
  private readonly confirm = inject(ConfirmDialogService);

  readonly data = signal<Page<Trip> | null>(null);
  readonly page = signal(1);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);

  readonly godowns = signal<Godown[]>([]);
  readonly vehicles = signal<Vehicle[]>([]);

  statusFilter = '';
  commodityFilter = '';
  sourceFilter = '';

  readonly showCreateModal = signal(false);
  readonly editingTrip = signal<Trip | null>(null);

  createForm: TripCreate = {
    vehicle_id: 0,
    origin_godown_id: 0,
    destination_godown_id: 0,
    data_source: 'real',
    commodity: 'rice',
    load_tonnes: 15,
  };

  lifecycleForm: TripLifecycleUpdate = {};

  ngOnInit(): void {
    this.api.list<Godown>('godowns', { page_size: 200 }).subscribe({
      next: (r) => this.godowns.set(r.items),
    });
    this.api.list<Vehicle>('vehicles', { page_size: 200 }).subscribe({
      next: (r) => this.vehicles.set(r.items),
    });
    this.load(1);
  }

  load(p: number): void {
    this.page.set(p);
    this.loading.set(true);
    this.error.set(null);
    this.api
      .list<Trip>('trips', {
        page: p,
        page_size: 25,
        status: this.statusFilter || undefined,
        commodity: this.commodityFilter || undefined,
        data_source: this.sourceFilter || undefined,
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

  godownLabel(id: number): string {
    const g = this.godowns().find((x) => x.id === id);
    return g ? g.code.toUpperCase() : `#${id}`;
  }

  vehicleLabel(id: number): string {
    const v = this.vehicles().find((x) => x.id === id);
    return v ? v.registration_no : `#${id}`;
  }

  openCreate(): void {
    const gs = this.godowns();
    const vs = this.vehicles();
    this.createForm = {
      vehicle_id: vs[0]?.id ?? 0,
      origin_godown_id: gs.find((g) => g.type === 'FCI')?.id ?? gs[0]?.id ?? 0,
      destination_godown_id: gs.find((g) => g.type === 'GSCSCL')?.id ?? gs[1]?.id ?? 0,
      data_source: 'synthetic',
      commodity: 'rice',
      load_tonnes: 15,
    };
    this.showCreateModal.set(true);
  }

  submitCreate(): void {
    this.error.set(null);
    this.api.create<Trip, TripCreate>('trips', this.createForm).subscribe({
      next: () => {
        this.showCreateModal.set(false);
        this.load(1);
      },
      error: (err) => this.error.set(extractApiError(err)),
    });
  }

  openLifecycle(t: Trip): void {
    this.editingTrip.set(t);
    this.lifecycleForm = { status: t.status, verified_weight: t.verified_weight };
  }

  submitLifecycle(): void {
    const t = this.editingTrip();
    if (!t) {
      return;
    }
    this.api.update<Trip, TripLifecycleUpdate>('trips', t.id, this.lifecycleForm).subscribe({
      next: () => {
        this.editingTrip.set(null);
        this.load(this.page());
      },
      error: (err) => this.error.set(extractApiError(err)),
    });
  }

  async remove(id: number): Promise<void> {
    if (!(await this.confirm.confirmDelete(`Trip #${id}`))) {
      return;
    }
    this.api.remove('trips', id).subscribe({
      next: () => {
        this.confirm.toastSuccess(`Trip #${id} deleted`);
        this.load(this.page());
      },
      error: (err) => this.error.set(extractApiError(err)),
    });
  }
}
