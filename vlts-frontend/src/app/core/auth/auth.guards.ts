import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { PermissionAction, RoleSlug } from '../models/vlts.models';
import { AuthService } from './auth.service';

export const authGuard: CanActivateFn = async (_route, state) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  await auth.init();
  if (auth.isLoggedIn()) {
    return true;
  }
  return router.createUrlTree(['/login'], { queryParams: { redirect: state.url } });
};

export const guestGuard: CanActivateFn = async () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  await auth.init();
  return auth.isLoggedIn() ? router.createUrlTree(['/dashboard']) : true;
};

export const permissionGuard = (
  resource: string,
  action: PermissionAction = 'read',
): CanActivateFn => {
  return async () => {
    const auth = inject(AuthService);
    const router = inject(Router);
    await auth.init();
    if (!auth.isLoggedIn()) {
      return router.createUrlTree(['/login']);
    }
    return auth.can(resource, action) ? true : router.createUrlTree(['/forbidden']);
  };
};

export const roleGuard = (...roles: RoleSlug[]): CanActivateFn => {
  return async () => {
    const auth = inject(AuthService);
    const router = inject(Router);
    await auth.init();
    if (!auth.isLoggedIn()) {
      return router.createUrlTree(['/login']);
    }
    return auth.hasRole(...roles) ? true : router.createUrlTree(['/forbidden']);
  };
};
