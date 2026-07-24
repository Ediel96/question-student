import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, from, switchMap, throwError } from 'rxjs';
import { AuthApiService } from '../auth/auth-api.service';
import { AuthStore } from '../auth/auth.store';

const AUTH_ENDPOINTS_WITHOUT_RETRY = ['/auth/login', '/auth/refresh', '/auth/register'];

/**
 * On a 401 from the API (access token expired), attempts one silent
 * refresh using the HttpOnly cookie and retries the original request. If
 * the refresh itself fails, the session is cleared and the error
 * propagates so route guards redirect to /login.
 */
export const refreshOn401Interceptor: HttpInterceptorFn = (req, next) => {
  const authApi = inject(AuthApiService);
  const authStore = inject(AuthStore);

  return next(req).pipe(
    catchError((error: unknown) => {
      const isUnauthorized = error instanceof HttpErrorResponse && error.status === 401;
      const isRetryExempt = AUTH_ENDPOINTS_WITHOUT_RETRY.some((path) => req.url.includes(path));

      if (!isUnauthorized || isRetryExempt) {
        return throwError(() => error);
      }

      return from(authApi.refresh()).pipe(
        switchMap((session) =>
          next(req.clone({ setHeaders: { Authorization: `Bearer ${session.accessToken}` } })),
        ),
        catchError((refreshError: unknown) => {
          authStore.clearSession();
          return throwError(() => refreshError);
        }),
      );
    }),
  );
};
