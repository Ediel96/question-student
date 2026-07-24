import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, Router, provideRouter } from '@angular/router';
import type { UserRole } from '@language-learning-platform/shared-models';
import { AuthStore } from '../auth/auth.store';
import { guestGuard, roleGuard } from './role.guard';

describe('role guards', () => {
  let authStore: AuthStore;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideZonelessChangeDetection(), provideRouter([])],
    });
    authStore = TestBed.inject(AuthStore);
  });

  function authenticate(role: UserRole): void {
    authStore.setSession('token', {
      id: 1,
      username: role.toLowerCase(),
      email: `${role.toLowerCase()}@example.com`,
      displayName: role,
      nativeLanguageId: null,
      role,
      emailVerifiedAt: null,
      createdAt: new Date().toISOString(),
    });
  }

  function runRoleGuard(roles: UserRole[]) {
    return TestBed.runInInjectionContext(() =>
      roleGuard(
        { data: { roles } } as unknown as ActivatedRouteSnapshot,
        {} as never,
      ),
    );
  }

  it('allows only a listed role', () => {
    authenticate('STUDENT');
    expect(runRoleGuard(['STUDENT'])).toBe(true);
  });

  it.each([
    ['STUDENT', '/dashboard'],
    ['TEACHER', '/workspace'],
    ['ADMIN', '/workspace'],
  ] as const)('redirects a disallowed %s to its home', (role, destination) => {
    authenticate(role);
    const result = runRoleGuard(role === 'STUDENT' ? ['ADMIN'] : ['STUDENT']);
    expect(String(result)).toContain(destination);
  });

  it('keeps authenticated users away from the login page', () => {
    authenticate('ADMIN');
    const result = TestBed.runInInjectionContext(() =>
      guestGuard({} as never, {} as never),
    );
    expect(String(result)).toContain('/workspace');
    void TestBed.inject(Router);
  });
});
