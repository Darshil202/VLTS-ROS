import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../core/auth/auth.service';
import { Godown, GodownCreate, Page } from '../../core/models/vlts.models';
import { ApiService, extractApiError } from '../../core/services/api.service';
import { ConfirmDialogService } from '../../core/services/confirm-dialog.service';
import { EnumService } from '../../core/services/enum.service';
import { LeafletMapComponent, MapGeoJsonLayer, MapMarker } from '../../shared/components/leaflet-map.component';
import { SkeletonTableComponent } from '../../shared/components/skeleton-table.component';

@Component({
  selector: 'app-godowns',
  standalone: true,
  imports: [FormsModule, LeafletMapComponent, SkeletonTableComponent],
  template: `
    <div class="page-header">
      <div>
        <h1>Godowns</h1>
        <p class="page-subtitle">FCI origin and GSCSCL destination facilities</p>
      </div>
      @if (auth.can('godowns', 'create')) {
        <button class="btn btn-primary" type="button" (click)="openCreate()">+ Add Godown</button>
      }
    </div>

    @if (error()) {
      <div class="alert alert-error">{{ error() }}</div>
    }

    <div class="card" style="margin-bottom: 14px;">
      <app-leaflet-map height="320px" [markers]="markers()" [geoJsonLayers]="geofenceLayers()" />
    </div>

    <div class="card">
      <div class="toolbar">
        <input
          class="input"
          style="max-width: 240px;"
          placeholder="Search code, name, district..."
          [(ngModel)]="search"
          (keyup.enter)="load(1)"
        />
        <select class="select" style="width: 140px;" [(ngModel)]="typeFilter" (ngModelChange)="load(1)">
          <option value="">All types</option>
          @for (t of enumService.options('godowns.type'); track t) {
            <option [value]="t">{{ t }}</option>
          }
        </select>
        <button class="btn btn-sm" type="button" (click)="load(1)">Search</button>
      </div>

      @if (loading()) {
        <app-skeleton-table [rows]="5" [cols]="6" />
      } @else if (data(); as p) {
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>Code</th>
                <th>Name</th>
                <th>Type</th>
                <th>District / State</th>
                <th>Coords</th>
                <th>Status</th>
                @if (auth.can('godowns', 'update') || auth.can('godowns', 'delete')) {
                  <th>Actions</th>
                }
              </tr>
            </thead>
            <tbody>
              @for (g of p.items; track g.id) {
                <tr>
                  <td><code>{{ g.code }}</code></td>
                  <td>{{ g.name }}</td>
                  <td><span class="badge badge-info">{{ g.type }}</span></td>
                  <td>{{ g.district || '—' }}, {{ g.state || '—' }}</td>
                  <td>{{ g.latitude.toFixed(4) }}, {{ g.longitude.toFixed(4) }}</td>
                  <td>
                    <span class="badge" [class.badge-success]="g.status === 'active'">{{ g.status }}</span>
                  </td>
                  @if (auth.can('godowns', 'update') || auth.can('godowns', 'delete')) {
                    <td style="display: flex; gap: 6px;">
                      @if (auth.can('godowns', 'update')) {
                        <button class="btn btn-sm" type="button" (click)="openEdit(g)">Edit</button>
                      }
                      @if (auth.can('godowns', 'delete')) {
                        <button class="btn btn-sm btn-danger" type="button" (click)="remove(g.id)">Delete</button>
                      }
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
            <h2>{{ editingId() ? 'Edit Godown' : 'New Godown' }}</h2>
            <button class="btn btn-sm" type="button" (click)="showModal.set(false)">Close</button>
          </div>
          <form (ngSubmit)="save()" class="form-grid">
            <div class="field"><label>Code</label><input class="input" [(ngModel)]="form.code" name="code" required /></div>
            <div class="field"><label>Name</label><input class="input" [(ngModel)]="form.name" name="name" required /></div>
            <div class="field">
              <label>Type</label>
              <select class="select" [(ngModel)]="form.type" name="type">
                <option value="FCI">FCI</option>
                <option value="GSCSCL">GSCSCL</option>
              </select>
            </div>
            <div class="field">
              <label>Status</label>
              <select class="select" [(ngModel)]="form.status" name="status">
                <option value="active">active</option>
                <option value="inactive">inactive</option>
              </select>
            </div>
            <div class="field"><label>Latitude</label><input class="input" type="number" step="any" [(ngModel)]="form.latitude" name="latitude" required /></div>
            <div class="field"><label>Longitude</label><input class="input" type="number" step="any" [(ngModel)]="form.longitude" name="longitude" required /></div>
            <div class="field"><label>District</label><input class="input" [(ngModel)]="form.district" name="district" /></div>
            <div class="field"><label>State</label><input class="input" [(ngModel)]="form.state" name="state" /></div>
            <div style="grid-column: 1 / -1; display: flex; justify-content: flex-end; gap: 8px; margin-top: 8px;">
              <button class="btn" type="button" (click)="showModal.set(false)">Cancel</button>
              <button class="btn btn-primary" type="submit">Save</button>
            </div>
          </form>
        </div>
      </div>
    }
  `,
})
export class GodownsComponent implements OnInit {
  readonly auth = inject(AuthService);
  readonly enumService = inject(EnumService);
  private readonly api = inject(ApiService);
  private readonly confirm = inject(ConfirmDialogService);

  readonly data = signal<Page<Godown> | null>(null);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  search = '';
  typeFilter = '';

  readonly showModal = signal(false);
  readonly editingId = signal<number | null>(null);
  form: Partial<GodownCreate> = {};

  readonly markers = computed<MapMarker[]>(() =>
    (this.data()?.items ?? []).map((g) => ({
      lat: g.latitude,
      lon: g.longitude,
      label: `${g.name} (${g.type})`,
      color: g.type === 'FCI' ? '#18c26b' : '#2589f5',
    })),
  );

  readonly geofenceLayers = computed<MapGeoJsonLayer[]>(() =>
    (this.data()?.items ?? [])
      .filter((g) => g.geofence_geojson !== null)
      .map((g) => ({ data: g.geofence_geojson!, color: '#2589f5', weight: 2, fitBounds: false })),
  );

  ngOnInit(): void {
    this.load(1);
  }

  load(page: number): void {
    this.loading.set(true);
    this.error.set(null);
    this.api
      .list<Godown>('godowns', {
        page,
        page_size: 100,
        q: this.search || undefined,
        type: this.typeFilter || undefined,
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

  openCreate(): void {
    this.editingId.set(null);
    this.form = { code: '', name: '', type: 'FCI', status: 'active', latitude: 22.3, longitude: 72.6, state: 'Gujarat' };
    this.showModal.set(true);
  }

  openEdit(g: Godown): void {
    this.editingId.set(g.id);
    this.form = {
      code: g.code,
      name: g.name,
      type: g.type,
      status: g.status,
      latitude: g.latitude,
      longitude: g.longitude,
      district: g.district ?? '',
      state: g.state ?? '',
    };
    this.showModal.set(true);
  }

  save(): void {
    const id = this.editingId();
    const req$ = id
      ? this.api.update<Godown>('godowns', id, this.form)
      : this.api.create<Godown>('godowns', this.form);
    req$.subscribe({
      next: () => {
        this.showModal.set(false);
        this.load(1);
      },
      error: (err) => this.error.set(extractApiError(err)),
    });
  }

  async remove(id: number): Promise<void> {
    if (!(await this.confirm.confirmDelete(`Godown #${id}`))) {
      return;
    }
    this.api.remove('godowns', id).subscribe({
      next: () => {
        this.confirm.toastSuccess(`Godown #${id} deleted`);
        this.load(1);
      },
      error: (err) => this.error.set(extractApiError(err)),
    });
  }
}
