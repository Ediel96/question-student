import {
  ApplicationConfig,
  inject,
  provideAppInitializer,
  provideBrowserGlobalErrorListeners,
} from '@angular/core';
import { provideAnimationsAsync } from '@angular/platform-browser/animations/async';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { provideRouter } from '@angular/router';
import { provideCharts, withDefaultRegisterables } from 'ng2-charts';
import {
  AuthApiService,
  apiOriginInterceptor,
  authInterceptor,
  refreshOn401Interceptor,
} from '@language-learning-platform/web-data-access';
import { appRoutes } from './app.routes';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(appRoutes),
    provideAnimationsAsync(),
    provideHttpClient(
      withInterceptors([apiOriginInterceptor, authInterceptor, refreshOn401Interceptor]),
    ),
    provideAppInitializer(() => inject(AuthApiService).tryRestoreSession()),
    provideCharts(withDefaultRegisterables()),
  ],
};
