import { Route } from '@angular/router';
import {
  authGuard,
  guestGuard,
  roleGuard,
  roleHomeGuard,
} from '@language-learning-platform/web-data-access';
import { ShellContainer } from './layout/shell.container';
import { RoleWorkspacePageComponent } from './layout/role-workspace-page.component';

export const appRoutes: Route[] = [
  {
    path: 'login',
    canActivate: [guestGuard],
    loadComponent: () =>
      import('@language-learning-platform/web-feature-auth').then(
        (m) => m.LoginPageComponent,
      ),
  },
  {
    path: 'register',
    canActivate: [guestGuard],
    loadComponent: () =>
      import('@language-learning-platform/web-feature-auth').then(
        (m) => m.RegisterPageComponent,
      ),
  },
  {
    path: 'forgot-password',
    canActivate: [guestGuard],
    loadComponent: () =>
      import('@language-learning-platform/web-feature-auth').then(
        (m) => m.ForgotPasswordPageComponent,
      ),
  },
  {
    path: 'study/exercise',
    canActivate: [authGuard, roleGuard],
    data: { roles: ['STUDENT'] },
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
      {
        path: '',
        pathMatch: 'full',
        canActivate: [roleHomeGuard],
        component: RoleWorkspacePageComponent,
      },
      {
        path: 'dashboard',
        canActivate: [roleGuard],
        data: { roles: ['STUDENT'] },
        loadComponent: () =>
          import('@language-learning-platform/web-feature-dashboard').then(
            (m) => m.DashboardPageComponent,
          ),
      },
      {
        path: 'study',
        canActivate: [roleGuard],
        data: { roles: ['STUDENT'] },
        loadComponent: () =>
          import('@language-learning-platform/web-feature-study').then(
            (m) => m.StudyTodayPageComponent,
          ),
      },
      {
        path: 'vocabulary',
        canActivate: [roleGuard],
        data: { roles: ['STUDENT'] },
        loadComponent: () =>
          import('@language-learning-platform/web-feature-vocabulary').then(
            (m) => m.VocabularyListPageComponent,
          ),
      },
      {
        path: 'vocabulary/:id',
        canActivate: [roleGuard],
        data: { roles: ['STUDENT'] },
        loadComponent: () =>
          import('@language-learning-platform/web-feature-vocabulary').then(
            (m) => m.WordDetailPageComponent,
          ),
      },
      {
        path: 'progress',
        canActivate: [roleGuard],
        data: { roles: ['STUDENT'] },
        loadComponent: () =>
          import('@language-learning-platform/web-feature-progress').then(
            (m) => m.ProgressPageComponent,
          ),
      },
      {
        path: 'goals',
        canActivate: [roleGuard],
        data: { roles: ['STUDENT'] },
        loadComponent: () =>
          import('@language-learning-platform/web-feature-goals').then(
            (m) => m.GoalsPageComponent,
          ),
      },
      {
        path: 'languages',
        canActivate: [roleGuard],
        data: { roles: ['STUDENT'] },
        loadComponent: () =>
          import('@language-learning-platform/web-feature-languages').then(
            (m) => m.LanguagesPageComponent,
          ),
      },
      {
        path: 'workspace',
        canActivate: [roleGuard],
        data: { roles: ['TEACHER', 'ADMIN'] },
        component: RoleWorkspacePageComponent,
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
