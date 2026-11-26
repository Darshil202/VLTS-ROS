import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-forbidden',
  standalone: true,
  imports: [RouterLink],
  template: `
    <div class="card" style="max-width: 520px; margin: 40px auto; text-align: center; padding: 32px;">
      <h1 style="margin: 0 0 8px;">Access Restricted (403)</h1>
      <p style="color: var(--text-muted); margin: 0 0 18px;">
        Your current role does not have permission to view this section.
      </p>
      <a class="btn btn-primary" routerLink="/dashboard">Return to Dashboard</a>
    </div>
  `,
})
export class ForbiddenComponent {}
