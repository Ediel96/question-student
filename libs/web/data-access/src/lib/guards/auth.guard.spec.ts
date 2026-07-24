import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { AuthStore } from '../auth/auth.store';
import { authGuard } from './auth.guard';

describe('authGuard', () => {
  let authStore: AuthStore;
  let router: Router;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideZonelessChangeDetection(), provideRouter([])],
    });
    authStore = TestBed.inject(AuthStore);
    router = TestBed.inject(Router);
  });

  function runGuard() {
    return TestBed.runInInjectionContext(() =>
      authGuard({} as never, {} as never),
    );
  }

  it('allows navigation when authenticated', () => {
    authStore.setSession('token', {
      id: 1,
      username: 'student01',
      email: 'student01@example.com',
      displayName: null,
      nativeLanguageId: null,
      role: 'STUDENT',
      emailVerifiedAt: null,
      createdAt: new Date().toISOString(),
    });

    expect(runGuard()).toBe(true);
  });

  it('redirects to /login when not authenticated', () => {
    const result = runGuard();
    expect(result).not.toBe(true);
    expect(String(result)).toContain('/login');
    void router;
  });
});
