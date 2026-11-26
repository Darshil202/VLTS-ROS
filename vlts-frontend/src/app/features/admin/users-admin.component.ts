import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { forkJoin } from 'rxjs';
import {
  Godown,
  Page,
  Role,
  Transporter,
  User,
  UserCreate,
  UserSession,
  UserUpdate,
} from '../../core/models/vlts.models';
import { ApiService, extractApiError } from '../../core/services/api.service';
import { ConfirmDialogService } from '../../core/services/confirm-dialog.service';
import { SkeletonTableComponent } from '../../shared/components/skeleton-table.component';

@Component({
  selector: 'app-users-admin',
  standalone: true,
  imports: [FormsModule, SkeletonTableComponent],
  template: `
    <div class="page-header">
      <div>
        <h1>Users & Sessions</h1>
        <p class="page-subtitle">Manage user accounts, role scoping, passwords, and active refresh sessions</p>
      </div>
      <button class="btn btn-primary" type="button" (click)="openCreate()">+ Create User</button>
    </div>

    @if (error()) {
      <div class="alert alert-error">{{ error() }}</div>
    }
    @if (msg()) {
      <div class="alert alert-success">{{ msg() }}</div>
    }

    <div class="card">
      <div class="toolbar">
        <input class="input" style="max-width: 240px;" placeholder="Search name or email..." [(ngModel)]="search" (keyup.enter)="load(1)" />
        <button class="btn btn-sm" type="button" (click)="load(1)">Search</button>
      </div>

      @if (loading()) {
        <app-skeleton-table [rows]="5" [cols]="7" />
      } @else if (usersPage(); as p) {
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>ID</th>
                <th>Name</th>
                <th>Email</th>
                <th>Role</th>
                <th>Scope</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              @for (u of p.items; track u.id) {
                <tr>
                  <td>#{{ u.id }}</td>
                  <td>{{ u.name }}</td>
                  <td>{{ u.email }}</td>
                  <td><span class="badge badge-info">{{ u.role }}</span></td>
                  <td>
                    @if (u.godown_id) { Godown #{{ u.godown_id }} }
                    @else if (u.transporter_id) { Transporter #{{ u.transporter_id }} }
                    @else { Global }
                  </td>
                  <td>
                    <span class="badge" [class.badge-success]="u.is_active" [class.badge-danger]="!u.is_active">
                      {{ u.is_active ? 'active' : 'disabled' }}
                    </span>
                  </td>
                  <td style="display: flex; gap: 6px;">
                    <button class="btn btn-sm" type="button" (click)="openEdit(u)">Edit</button>
                    <button class="btn btn-sm" type="button" (click)="openSessions(u)">Sessions</button>
                    <button class="btn btn-sm" type="button" (click)="openResetPw(u)">Reset PW</button>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      }
    </div>

    @if (showUserModal()) {
      <div class="modal-backdrop">
        <div class="modal-card">
          <div class="modal-header">
            <h2>{{ editingUser() ? 'Edit User #' + editingUser()!.id : 'Create User' }}</h2>
            <button class="btn btn-sm" type="button" (click)="showUserModal.set(false)">Close</button>
          </div>
          <form (ngSubmit)="saveUser()" class="form-grid">
            <div class="field"><label>Name</label><input class="input" [(ngModel)]="form.name" name="name" required /></div>
            <div class="field"><label>Email</label><input class="input" type="email" [(ngModel)]="form.email" name="email" required /></div>
            @if (!editingUser()) {
              <div class="field"><label>Password (min 10 chars)</label><input class="input" type="password" minlength="10" [(ngModel)]="form.password" name="password" required /></div>
            }
            <div class="field">
              <label>Role</label>
              <select class="select" [(ngModel)]="form.role_id" name="role_id" (ngModelChange)="onRoleChange()">
                @for (r of roles(); track r.id) {
                  <option [ngValue]="r.id">{{ r.name }}</option>
                }
              </select>
            </div>
            @if (selectedRoleName() === 'godown_manager' || selectedRoleName() === 'fci_personnel') {
              <div class="field">
                <label>Assigned Godown</label>
                <select class="select" [(ngModel)]="form.godown_id" name="godown_id" required>
                  @for (g of godowns(); track g.id) {
                    <option [ngValue]="g.id">{{ g.name }} ({{ g.type }})</option>
                  }
                </select>
              </div>
            }
            @if (selectedRoleName() === 'transporter') {
              <div class="field">
                <label>Assigned Transporter</label>
                <select class="select" [(ngModel)]="form.transporter_id" name="transporter_id" required>
                  @for (t of transporters(); track t.id) {
                    <option [ngValue]="t.id">{{ t.name }}</option>
                  }
                </select>
              </div>
            }
            <div class="field">
              <label>Active</label>
              <select class="select" [(ngModel)]="form.is_active" name="is_active">
                <option [ngValue]="true">Active</option>
                <option [ngValue]="false">Disabled</option>
              </select>
            </div>
            <div style="grid-column: 1 / -1; display: flex; justify-content: flex-end; gap: 8px; margin-top: 8px;">
              <button class="btn" type="button" (click)="showUserModal.set(false)">Cancel</button>
              <button class="btn btn-primary" type="submit">Save</button>
            </div>
          </form>
        </div>
      </div>
    }

    @if (sessionsUser(); as su) {
      <div class="modal-backdrop">
        <div class="modal-card">
          <div class="modal-header">
            <h2>Refresh Sessions: {{ su.email }}</h2>
            <button class="btn btn-sm" type="button" (click)="sessionsUser.set(null)">Close</button>
          </div>
          <div style="margin-bottom: 12px;">
            <button class="btn btn-sm btn-danger" type="button" (click)="revokeAll(su.id)">Revoke All Sessions</button>
          </div>
          <div class="table-wrap">
            <table class="data-table">
              <thead><tr><th>ID</th><th>Created</th><th>Expires</th><th>Status</th></tr></thead>
              <tbody>
                @for (s of sessions(); track s.id) {
                  <tr>
                    <td>#{{ s.id }}</td>
                    <td>{{ s.created_at }}</td>
                    <td>{{ s.expires_at }}</td>
                    <td><span class="badge" [class.badge-danger]="s.revoked" [class.badge-success]="!s.revoked">{{ s.revoked ? 'revoked' : 'active' }}</span></td>
                  </tr>
                } @empty {
                  <tr><td colspan="4" style="color: var(--text-muted);">No sessions recorded.</td></tr>
                }
              </tbody>
            </table>
          </div>
        </div>
      </div>
    }

    @if (resetPwUser(); as ru) {
      <div class="modal-backdrop">
        <div class="modal-card">
          <div class="modal-header">
            <h2>Reset Password: {{ ru.email }}</h2>
            <button class="btn btn-sm" type="button" (click)="resetPwUser.set(null)">Close</button>
          </div>
          <form (ngSubmit)="submitResetPw()" style="display: flex; flex-direction: column; gap: 12px;">
            <div class="field">
              <label>New Password (min 10 chars)</label>
              <input class="input" type="password" minlength="10" required [(ngModel)]="newPw" name="newPw" />
            </div>
            <div style="display: flex; justify-content: flex-end; gap: 8px;">
              <button class="btn" type="button" (click)="resetPwUser.set(null)">Cancel</button>
              <button class="btn btn-primary" type="submit">Reset Password</button>
            </div>
          </form>
        </div>
      </div>
    }
  `,
})
export class UsersAdminComponent implements OnInit {
  private readonly api = inject(ApiService);
  private readonly confirm = inject(ConfirmDialogService);

  readonly usersPage = signal<Page<User> | null>(null);
  readonly loading = signal(true);
  readonly roles = signal<Role[]>([]);
  readonly godowns = signal<Godown[]>([]);
  readonly transporters = signal<Transporter[]>([]);
  readonly error = signal<string | null>(null);
  readonly msg = signal<string | null>(null);

  search = '';

  readonly showUserModal = signal(false);
  readonly editingUser = signal<User | null>(null);
  form: {
    name: string;
    email: string;
    password: string;
    role_id: number;
    godown_id: number | null;
    transporter_id: number | null;
    is_active: boolean;
  } = { name: '', email: '', password: '', role_id: 1, godown_id: null, transporter_id: null, is_active: true };

  readonly sessionsUser = signal<User | null>(null);
  readonly sessions = signal<UserSession[]>([]);

  readonly resetPwUser = signal<User | null>(null);
  newPw = '';

  ngOnInit(): void {
    forkJoin({
      roles: this.api.list<Role>('roles', { page_size: 20 }),
      godowns: this.api.list<Godown>('godowns', { page_size: 200 }),
      transporters: this.api.list<Transporter>('transporters', { page_size: 200 }),
    }).subscribe({
      next: (res) => {
        this.roles.set(res.roles.items);
        this.godowns.set(res.godowns.items);
        this.transporters.set(res.transporters.items);
      },
    });
    this.load(1);
  }

  load(page: number): void {
    this.loading.set(true);
    this.error.set(null);
    this.api.list<User>('users', { page, page_size: 50, q: this.search || undefined }).subscribe({
      next: (res) => this.usersPage.set(res),
      error: (err) => {
        this.error.set(extractApiError(err));
        this.loading.set(false);
      },
      complete: () => this.loading.set(false),
    });
  }

  selectedRoleName(): string {
    return this.roles().find((r) => r.id === this.form.role_id)?.name ?? '';
  }

  onRoleChange(): void {
    const rn = this.selectedRoleName();
    if (rn === 'godown_manager' || rn === 'fci_personnel') {
      this.form.transporter_id = null;
      this.form.godown_id = this.form.godown_id ?? this.godowns()[0]?.id ?? null;
    } else if (rn === 'transporter') {
      this.form.godown_id = null;
      this.form.transporter_id = this.form.transporter_id ?? this.transporters()[0]?.id ?? null;
    } else {
      this.form.godown_id = null;
      this.form.transporter_id = null;
    }
  }

  openCreate(): void {
    this.editingUser.set(null);
    this.form = {
      name: '',
      email: '',
      password: '',
      role_id: this.roles()[0]?.id ?? 1,
      godown_id: null,
      transporter_id: null,
      is_active: true,
    };
    this.onRoleChange();
    this.showUserModal.set(true);
  }

  openEdit(u: User): void {
    this.editingUser.set(u);
    this.form = {
      name: u.name,
      email: u.email,
      password: '',
      role_id: u.role_id,
      godown_id: u.godown_id,
      transporter_id: u.transporter_id,
      is_active: u.is_active,
    };
    this.showUserModal.set(true);
  }

  saveUser(): void {
    this.error.set(null);
    const existing = this.editingUser();
    if (existing) {
      const payload: UserUpdate = {
        name: this.form.name,
        email: this.form.email,
        role_id: this.form.role_id,
        godown_id: this.form.godown_id,
        transporter_id: this.form.transporter_id,
        is_active: this.form.is_active,
      };
      this.api.update<User, UserUpdate>('users', existing.id, payload).subscribe({
        next: () => {
          this.showUserModal.set(false);
          this.load(1);
        },
        error: (err) => this.error.set(extractApiError(err)),
      });
      return;
    }

    const payload: UserCreate = {
      name: this.form.name,
      email: this.form.email,
      password: this.form.password,
      role_id: this.form.role_id,
      godown_id: this.form.godown_id,
      transporter_id: this.form.transporter_id,
      is_active: this.form.is_active,
    };
    this.api.create<User, UserCreate>('users', payload).subscribe({
      next: () => {
        this.showUserModal.set(false);
        this.load(1);
      },
      error: (err) => this.error.set(extractApiError(err)),
    });
  }

  openSessions(u: User): void {
    this.sessionsUser.set(u);
    this.api.getUserSessions(u.id).subscribe({
      next: (s) => this.sessions.set(s),
      error: (err) => this.error.set(extractApiError(err)),
    });
  }

  async revokeAll(userId: number): Promise<void> {
    const ok = await this.confirm.confirmAction(
      'Revoke all sessions?',
      `All active refresh sessions for user #${userId} will be signed out.`,
      'Revoke all',
    );
    if (!ok) {
      return;
    }
    this.api.revokeUserSessions(userId).subscribe({
      next: () => {
        this.msg.set(`Revoked all sessions for user #${userId}.`);
        this.confirm.toastSuccess('All user sessions revoked');
        if (this.sessionsUser()) {
          this.openSessions(this.sessionsUser()!);
        }
      },
      error: (err) => this.error.set(extractApiError(err)),
    });
  }

  openResetPw(u: User): void {
    this.resetPwUser.set(u);
    this.newPw = '';
  }

  submitResetPw(): void {
    const u = this.resetPwUser();
    if (!u) {
      return;
    }
    this.api.resetUserPassword(u.id, this.newPw).subscribe({
      next: () => {
        this.resetPwUser.set(null);
        this.msg.set(`Password reset for ${u.email}.`);
      },
      error: (err) => this.error.set(extractApiError(err)),
    });
  }
}
