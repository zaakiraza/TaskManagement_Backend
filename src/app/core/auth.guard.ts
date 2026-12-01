import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from './auth.service';
import { UserRole } from './models';

export const authGuard: CanActivateFn = async () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  try {
    return await auth.loadCurrentUser() ? true : router.createUrlTree(['/login']);
  } catch {
    return router.createUrlTree(['/login'], { queryParams: { error: 'server-unavailable' } });
  }
};

export const roleGuard = (role: UserRole): CanActivateFn => async () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  try {
    const user = await auth.loadCurrentUser();
    if (!user) return router.createUrlTree(['/login']);
    return user.role === role ? true : router.createUrlTree(['/board']);
  } catch {
    return router.createUrlTree(['/login'], { queryParams: { error: 'server-unavailable' } });
  }
};

export const guestGuard: CanActivateFn = async () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  try {
    return await auth.loadCurrentUser() ? router.createUrlTree(['/board']) : true;
  } catch {
    return true;
  }
};
