import { InjectionToken } from '@angular/core';

/**
 * Origin (protocol + host + port) of the NestJS API. Requests to relative
 * `/api/...` paths are rewritten to this origin by `apiOriginInterceptor`.
 * Overridable per-environment; defaults to the local dev API.
 */
export const API_ORIGIN = new InjectionToken<string>('API_ORIGIN', {
  providedIn: 'root',
  factory: () => 'http://localhost:3000',
});
