import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { ApiService, extractApiError } from '../../core/services/api.service';
import { ConfirmDialogService } from '../../core/services/confirm-dialog.service';

@Component({
  selector: 'app-profile',
  standalone: true,
  imports: [FormsModule],
  template: `
    <div class="page-header">
      <div>
        <h1>My Profile & Security</h1>
        <p class="page-subtitle">Manage your contact details, password, and active sessions</p>
      </div>
    </div>

    <div class="grid-two">
      <div class="card">
        <h2>Profile Details</h2>
        @if (profileMsg()) {
          <div class="alert alert-success">{{ profileMsg() }}</div>
        }
        @if (profileErr()) {
          <div class="alert alert-error">{{ profileErr() }}</div>
        }
        <form (ngSubmit)="saveProfile()" class="stack">
          <div class="field">
            <label>Name</label>
            <input class="input" name="name" required [(ngModel)]="name" />
          </div>
          <div class="field">
            <label>Phone</label>
            <input class="input" name="phone" [(ngModel)]="phone" placeholder="+91 ..." />
          </div>
          <div class="field">
            <label>Role</label>
            <input class="input" [value]="auth.user()?.role ?? ''" disabled />
          </div>
          <button class="btn btn-primary" type="submit" [disabled]="savingProfile()">
            {{ savingProfile() ? 'Saving...' : 'Save profile' }}
          </button>
        </form>
      </div>

      <div class="card">
        <h2>Change Password</h2>
        @if (pwMsg()) {
          <div class="alert alert-success">{{ pwMsg() }}</div>
        }
        @if (pwErr()) {
          <div class="alert alert-error">{{ pwErr() }}</div>
        }
        <form (ngSubmit)="changePassword()" class="stack">
          <div class="field">
            <label>Current Password</label>
            <input class="input" type="password" name="currentPassword" required [(ngModel)]="currentPassword" />
          </div>
          <div class="field">
            <label>New Password (min 10 chars)</label>
            <input class="input" type="password" name="newPassword" minlength="10" required [(ngModel)]="newPassword" />
          </div>
          <button class="btn btn-primary" type="submit" [disabled]="savingPw()">
            {{ savingPw() ? 'Updating...' : 'Update password' }}
          </button>
        </form>

        <div class="divider"></div>
        <button class="btn btn-danger" type="button" (click)="logoutAll()">
          Sign out of all devices
        </button>
      </div>
    </div>
  `,
  styles: [
    `
      .grid-two {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
        gap: 16px;
      }
      h2 {
        margin: 0 0 14px;
        font-size: 1.05rem;
      }
      .stack {
        display: flex;
        flex-direction: column;
        gap: 12px;
      }
      .divider {
        margin: 18px 0;
        border-top: 1px solid var(--border);
      }
    `,
  ],
})
export class ProfileComponent implements OnInit {
  readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly confirm = inject(ConfirmDialogService);

  name = '';
  phone = '';
  currentPassword = '';
  newPassword = '';

  readonly savingProfile = signal(false);
  readonly profileMsg = signal<string | null>(null);
  readonly profileErr = signal<string | null>(null);

  readonly savingPw = signal(false);
  readonly pwMsg = signal<string | null>(null);
  readonly pwErr = signal<string | null>(null);

  ngOnInit(): void {
    const u = this.auth.user();
    if (u) {
      this.name = u.name;
      this.phone = u.phone ?? '';
    }
  }

  saveProfile(): void {
    this.profileMsg.set(null);
    this.profileErr.set(null);
    this.savingProfile.set(true);
    this.auth.updateMe({ name: this.name.trim(), phone: this.phone.trim() || null }).subscribe({
      next: () => this.profileMsg.set('Profile updated.'),
      error: (err) => this.profileErr.set(extractApiError(err)),
      complete: () => this.savingProfile.set(false),
    });
  }

  changePassword(): void {
    this.pwMsg.set(null);
    this.pwErr.set(null);
    this.savingPw.set(true);
    this.auth.changePassword(this.currentPassword, this.newPassword).subscribe({
      next: (res) => {
        this.pwMsg.set(res.detail);
        this.currentPassword = '';
        this.newPassword = '';
      },
      error: (err) => {
        this.pwErr.set(extractApiError(err));
        this.savingPw.set(false);
      },
      complete: () => this.savingPw.set(false),
    });
  }

  async logoutAll(): Promise<void> {
    const ok = await this.confirm.confirmAction(
      'Sign out of all devices?',
      'This will revoke all active sessions for your account.',
      'Sign out everywhere',
    );
    if (!ok) {
      return;
    }
    this.auth.logoutAll().subscribe(() => {
      void this.router.navigate(['/login']);
    });
  }
}
