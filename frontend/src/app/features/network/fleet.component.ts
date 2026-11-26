import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../core/auth/auth.service';
import { Page, Transporter, TransporterCreate, Vehicle, VehicleCreate } from '../../core/models/vlts.models';
import { ApiService, extractApiError } from '../../core/services/api.service';
import { ConfirmDialogService } from '../../core/services/confirm-dialog.service';
import { SkeletonTableComponent } from '../../shared/components/skeleton-table.component';

@Component({
  selector: 'app-fleet',
  standalone: true,
  imports: [FormsModule, SkeletonTableComponent],
  template: `
    <div class="page-header">
      <div>
        <h1>Vehicles & Transporters</h1>
        <p class="page-subtitle">Fleet registration and GPS device mapping</p>
      </div>
      <div style="display: flex; gap: 8px;">
        @if (auth.can('vehicles', 'create')) {
          <button class="btn btn-primary" type="button" (click)="showVehicleModal.set(true)">+ New Vehicle</button>
        }
        @if (auth.can('transporters', 'create')) {
          <button class="btn" type="button" (click)="showTransporterModal.set(true)">+ New Transporter</button>
        }
      </div>
    </div>

    @if (error()) {
      <div class="alert alert-error">{{ error() }}</div>
    }

    <div class="card">
      <div class="toolbar">
        <input class="input" style="max-width: 240px;" placeholder="Search registration or GPS ID..." [(ngModel)]="search" (keyup.enter)="load()" />
        <button class="btn btn-sm" type="button" (click)="load()">Search</button>
      </div>

      @if (loading()) {
        <app-skeleton-table [rows]="5" [cols]="6" />
      } @else if (vehiclesPage(); as vp) {
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>Registration</th>
                <th>Transporter</th>
                <th>Type</th>
                <th>Capacity (t)</th>
                <th>Axles</th>
                <th>GPS Device</th>
                @if (auth.can('vehicles', 'delete')) {
                  <th></th>
                }
              </tr>
            </thead>
            <tbody>
              @for (v of vp.items; track v.id) {
                <tr>
                  <td><strong>{{ v.registration_no }}</strong></td>
                  <td>{{ transporterName(v.transporter_id) }}</td>
                  <td>{{ v.vehicle_type || '—' }}</td>
                  <td>{{ v.capacity_tonnes ?? '—' }}</td>
                  <td>{{ v.axles ?? '—' }}</td>
                  <td><code>{{ v.gps_device_id || '—' }}</code></td>
                  @if (auth.can('vehicles', 'delete')) {
                    <td><button class="btn btn-sm btn-danger" type="button" (click)="removeVehicle(v.id)">Delete</button></td>
                  }
                </tr>
              }
            </tbody>
          </table>
        </div>
      }
    </div>

    @if (auth.can('transporters', 'read') && transporters().length > 0) {
      <div class="card" style="margin-top: 14px;">
        <h2 style="margin: 0 0 10px; font-size: 1rem;">Transporters</h2>
        <div class="table-wrap">
          <table class="data-table">
            <thead><tr><th>ID</th><th>Name</th><th>Phone</th><th>Email</th><th>Status</th></tr></thead>
            <tbody>
              @for (tr of transporters(); track tr.id) {
                <tr>
                  <td>#{{ tr.id }}</td>
                  <td>{{ tr.name }}</td>
                  <td>{{ tr.contact_phone || '—' }}</td>
                  <td>{{ tr.contact_email || '—' }}</td>
                  <td><span class="badge" [class.badge-success]="tr.status === 'active'">{{ tr.status }}</span></td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </div>
    }

    @if (showVehicleModal()) {
      <div class="modal-backdrop">
        <div class="modal-card">
          <div class="modal-header">
            <h2>Register Vehicle</h2>
            <button class="btn btn-sm" type="button" (click)="showVehicleModal.set(false)">Close</button>
          </div>
          <form (ngSubmit)="createVehicle()" class="form-grid">
            <div class="field"><label>Registration No</label><input class="input" [(ngModel)]="vForm.registration_no" name="reg" required /></div>
            <div class="field">
              <label>Transporter</label>
              <select class="select" [(ngModel)]="vForm.transporter_id" name="tid" required>
                @for (tr of transporters(); track tr.id) {
                  <option [ngValue]="tr.id">{{ tr.name }}</option>
                }
              </select>
            </div>
            <div class="field"><label>Vehicle Type</label><input class="input" [(ngModel)]="vForm.vehicle_type" name="vtype" placeholder="10-wheeler" /></div>
            <div class="field"><label>Capacity (tonnes)</label><input class="input" type="number" [(ngModel)]="vForm.capacity_tonnes" name="cap" /></div>
            <div class="field"><label>Axles</label><input class="input" type="number" [(ngModel)]="vForm.axles" name="axles" /></div>
            <div class="field"><label>GPS Device ID</label><input class="input" [(ngModel)]="vForm.gps_device_id" name="gps" /></div>
            <div style="grid-column: 1 / -1; display: flex; justify-content: flex-end; gap: 8px; margin-top: 8px;">
              <button class="btn" type="button" (click)="showVehicleModal.set(false)">Cancel</button>
              <button class="btn btn-primary" type="submit">Create</button>
            </div>
          </form>
        </div>
      </div>
    }

    @if (showTransporterModal()) {
      <div class="modal-backdrop">
        <div class="modal-card">
          <div class="modal-header">
            <h2>New Transporter</h2>
            <button class="btn btn-sm" type="button" (click)="showTransporterModal.set(false)">Close</button>
          </div>
          <form (ngSubmit)="createTransporter()" class="form-grid">
            <div class="field"><label>Name</label><input class="input" [(ngModel)]="tForm.name" name="tname" required /></div>
            <div class="field"><label>Contact Email</label><input class="input" type="email" [(ngModel)]="tForm.contact_email" name="temail" /></div>
            <div class="field"><label>Contact Phone</label><input class="input" [(ngModel)]="tForm.contact_phone" name="tphone" /></div>
            <div style="grid-column: 1 / -1; display: flex; justify-content: flex-end; gap: 8px; margin-top: 8px;">
              <button class="btn" type="button" (click)="showTransporterModal.set(false)">Cancel</button>
              <button class="btn btn-primary" type="submit">Create</button>
            </div>
          </form>
        </div>
      </div>
    }
  `,
})
export class FleetComponent implements OnInit {
  readonly auth = inject(AuthService);
  private readonly api = inject(ApiService);
  private readonly confirm = inject(ConfirmDialogService);

  readonly vehiclesPage = signal<Page<Vehicle> | null>(null);
  readonly loading = signal(true);
  readonly transporters = signal<Transporter[]>([]);
  readonly error = signal<string | null>(null);
  search = '';

  readonly showVehicleModal = signal(false);
  readonly showTransporterModal = signal(false);

  vForm: VehicleCreate = { registration_no: '', transporter_id: 0, vehicle_type: '10-wheeler', capacity_tonnes: 16, axles: 3 };
  tForm: TransporterCreate = { name: '', status: 'active' };

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.error.set(null);
    this.api.list<Vehicle>('vehicles', { page_size: 100, q: this.search || undefined }).subscribe({
      next: (res) => this.vehiclesPage.set(res),
      error: (err) => {
        this.error.set(extractApiError(err));
        this.loading.set(false);
      },
      complete: () => this.loading.set(false),
    });
    if (this.auth.can('transporters', 'read')) {
      this.api.list<Transporter>('transporters', { page_size: 100 }).subscribe({
        next: (res) => {
          this.transporters.set(res.items);
          if (!this.vForm.transporter_id && res.items[0]) {
            this.vForm.transporter_id = res.items[0].id;
          }
        },
      });
    }
  }

  transporterName(id: number): string {
    return this.transporters().find((t) => t.id === id)?.name ?? `#${id}`;
  }

  createVehicle(): void {
    this.api.create<Vehicle, VehicleCreate>('vehicles', this.vForm).subscribe({
      next: () => {
        this.showVehicleModal.set(false);
        this.load();
      },
      error: (err) => this.error.set(extractApiError(err)),
    });
  }

  createTransporter(): void {
    this.api.create<Transporter, TransporterCreate>('transporters', this.tForm).subscribe({
      next: () => {
        this.showTransporterModal.set(false);
        this.load();
      },
      error: (err) => this.error.set(extractApiError(err)),
    });
  }

  async removeVehicle(id: number): Promise<void> {
    if (!(await this.confirm.confirmDelete(`Vehicle #${id}`))) {
      return;
    }
    this.api.remove('vehicles', id).subscribe({
      next: () => {
        this.confirm.toastSuccess(`Vehicle #${id} deleted`);
        this.load();
      },
      error: (err) => this.error.set(extractApiError(err)),
    });
  }
}
