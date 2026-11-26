import { Routes } from '@angular/router';
import { authGuard, guestGuard, permissionGuard } from './core/auth/auth.guards';
import { AppShellComponent } from './layout/app-shell.component';

export const routes: Routes = [
  {
    path: 'login',
    canActivate: [guestGuard],
    loadComponent: () => import('./features/auth/login.component').then((m) => m.LoginComponent),
  },
  {
    path: '',
    component: AppShellComponent,
    canActivate: [authGuard],
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
      {
        path: 'dashboard',
        loadComponent: () => import('./features/dashboard/dashboard.component').then((m) => m.DashboardComponent),
      },
      {
        path: 'route-planner',
        canActivate: [permissionGuard('route_planner', 'read')],
        loadComponent: () =>
          import('./features/route-planner/route-planner.component').then((m) => m.RoutePlannerComponent),
      },
      {
        path: 'trips',
        canActivate: [permissionGuard('trips', 'read')],
        loadComponent: () => import('./features/trips/trips-list.component').then((m) => m.TripsListComponent),
      },
      {
        path: 'trips/:id',
        canActivate: [permissionGuard('trips', 'read')],
        loadComponent: () => import('./features/trips/trip-detail.component').then((m) => m.TripDetailComponent),
      },
      {
        path: 'analysis',
        canActivate: [permissionGuard('trip_analysis', 'read')],
        loadComponent: () =>
          import('./features/analysis/trip-analysis.component').then((m) => m.TripAnalysisComponent),
      },
      {
        path: 'godowns',
        canActivate: [permissionGuard('godowns', 'read')],
        loadComponent: () => import('./features/network/godowns.component').then((m) => m.GodownsComponent),
      },
      {
        path: 'od-pairs',
        canActivate: [permissionGuard('od_pairs', 'read')],
        loadComponent: () => import('./features/network/od-pairs.component').then((m) => m.OdPairsComponent),
      },
      {
        path: 'routes',
        canActivate: [permissionGuard('routes', 'read')],
        loadComponent: () => import('./features/network/routes-view.component').then((m) => m.RoutesViewComponent),
      },
      {
        path: 'fleet',
        canActivate: [permissionGuard('vehicles', 'read')],
        loadComponent: () => import('./features/network/fleet.component').then((m) => m.FleetComponent),
      },
      {
        path: 'admin/users',
        canActivate: [permissionGuard('users', 'read')],
        loadComponent: () => import('./features/admin/users-admin.component').then((m) => m.UsersAdminComponent),
      },
      {
        path: 'admin/audit-logs',
        canActivate: [permissionGuard('audit_logs', 'read')],
        loadComponent: () => import('./features/admin/audit-logs.component').then((m) => m.AuditLogsComponent),
      },
      {
        path: 'admin/models',
        canActivate: [permissionGuard('model_runs', 'read')],
        loadComponent: () => import('./features/admin/models-admin.component').then((m) => m.ModelsAdminComponent),
      },
      {
        path: 'profile',
        loadComponent: () => import('./features/auth/profile.component').then((m) => m.ProfileComponent),
      },
      {
        path: 'forbidden',
        loadComponent: () => import('./features/auth/forbidden.component').then((m) => m.ForbiddenComponent),
      },
    ],
  },
  { path: '**', redirectTo: '' },
];
