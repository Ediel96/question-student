import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { API_ORIGIN } from '../config/api-origin.token';

/** Rewrites relative `/api/...` requests to the configured API origin. */
export const apiOriginInterceptor: HttpInterceptorFn = (req, next) => {
  const origin = inject(API_ORIGIN);
  if (req.url.startsWith('/api/')) {
    return next(req.clone({ url: `${origin}${req.url}`, withCredentials: true }));
  }
  return next(req);
};
