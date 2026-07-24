import { Route } from '@angular/router';
import { authGuard } from '@language-learning-platform/web-data-access';
import { ShellContainer } from './layout/shell.container';

export const appRoutes: Route[] = [
  {
    path: 'login',
    loadComponent: () =>
      import('@language-learning-platform/web-feature-auth').then(
        (m) => m.LoginPageComponent,
      ),
  },
  {
    path: 'register',
    loadComponent: () =>
      import('@language-learning-platform/web-feature-auth').then(
        (m) => m.RegisterPageComponent,
      ),
  },
  {
    path: 'forgot-password',
    loadComponent: () =>
      import('@language-learning-platform/web-feature-auth').then(
        (m) => m.ForgotPasswordPageComponent,
      ),
  },
  {
    path: 'study/exercise',
    canActivate: [authGuard],
    loadComponent: () =>
      import('@language-learning-platform/web-feature-study').then(
        (m) => m.ExercisePlayerPageComponent,
      ),
  },
  {
    path: '',
    component: ShellContainer,
    canActivate: [authGuard],
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
      {
        path: 'dashboard',
        loadComponent: () =>
          import('@language-learning-platform/web-feature-dashboard').then(
            (m) => m.DashboardPageComponent,
          ),
      },
      {
        path: 'study',
        loadComponent: () =>
          import('@language-learning-platform/web-feature-study').then(
            (m) => m.StudyTodayPageComponent,
          ),
      },
      {
        path: 'vocabulary',
        loadComponent: () =>
          import('@language-learning-platform/web-feature-vocabulary').then(
            (m) => m.VocabularyListPageComponent,
          ),
      },
      {
        path: 'vocabulary/:id',
        loadComponent: () =>
          import('@language-learning-platform/web-feature-vocabulary').then(
            (m) => m.WordDetailPageComponent,
          ),
      },
      {
        path: 'progress',
        loadComponent: () =>
          import('@language-learning-platform/web-feature-progress').then(
            (m) => m.ProgressPageComponent,
          ),
      },
      {
        path: 'goals',
        loadComponent: () =>
          import('@language-learning-platform/web-feature-goals').then(
            (m) => m.GoalsPageComponent,
          ),
      },
      {
        path: 'languages',
        loadComponent: () =>
          import('@language-learning-platform/web-feature-languages').then(
            (m) => m.LanguagesPageComponent,
          ),
      },
      {
        path: 'profile',
        loadComponent: () =>
          import('@language-learning-platform/web-feature-profile').then(
            (m) => m.ProfilePageComponent,
          ),
      },
    ],
  },
  { path: '**', redirectTo: 'dashboard' },
];
