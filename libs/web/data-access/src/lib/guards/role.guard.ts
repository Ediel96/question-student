import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import type { UserRole } from '@language-learning-platform/shared-models';
import { AuthStore } from '../auth/auth.store';
import { homeRouteForRole } from '../auth/role-navigation';

export const roleGuard: CanActivateFn = (route) => {
  const authStore = inject(AuthStore);
  const router = inject(Router);
  const user = authStore.currentUser();
  const allowedRoles = route.data['roles'] as UserRole[] | undefined;

  if (!user) {
    return router.createUrlTree(['/login']);
  }
  if (!allowedRoles || allowedRoles.includes(user.role)) {
    return true;
  }
  return router.createUrlTree([homeRouteForRole(user.role)]);
};

export const roleHomeGuard: CanActivateFn = () => {
  const authStore = inject(AuthStore);
  const router = inject(Router);
  const user = authStore.currentUser();

  return router.createUrlTree([user ? homeRouteForRole(user.role) : '/login']);
};

export const guestGuard: CanActivateFn = () => {
  const authStore = inject(AuthStore);
  const router = inject(Router);
  const user = authStore.currentUser();

  return user ? router.createUrlTree([homeRouteForRole(user.role)]) : true;
};
