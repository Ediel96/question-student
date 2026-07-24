import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { provideHttpClient } from '@angular/common/http';
import type { AuthResponse } from '@language-learning-platform/shared-api-contracts';
import { AuthApiService } from './auth-api.service';
import { AuthStore } from './auth.store';

describe('AuthApiService', () => {
  let service: AuthApiService;
  let authStore: AuthStore;
  let httpMock: HttpTestingController;

  const mockUser = {
    id: 1,
    username: 'student01',
    email: 'student01@example.com',
    displayName: 'Student 01',
    nativeLanguageId: null,
    role: 'STUDENT' as const,
    emailVerifiedAt: null,
    createdAt: new Date().toISOString(),
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideZonelessChangeDetection(),
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    });
    service = TestBed.inject(AuthApiService);
    authStore = TestBed.inject(AuthStore);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  it('login() stores the access token and user in AuthStore on success', async () => {
    const promise = service.login({
      email: mockUser.email,
      password: 'secret',
    });

    const req = httpMock.expectOne('/api/v1/auth/login');
    expect(req.request.method).toBe('POST');
    req.flush({
      accessToken: 'jwt-token',
      user: mockUser,
    } satisfies AuthResponse);

    await promise;

    expect(authStore.isAuthenticated()).toBe(true);
    expect(authStore.currentUser()).toEqual(mockUser);
    expect(authStore.getAccessToken()).toBe('jwt-token');
  });

  it('tryRestoreSession() clears the session and never throws when refresh fails', async () => {
    const promise = service.tryRestoreSession();

    const req = httpMock.expectOne('/api/v1/auth/refresh');
    req.flush(
      { message: 'unauthorized' },
      { status: 401, statusText: 'Unauthorized' },
    );

    await expect(promise).resolves.toBeUndefined();
    expect(authStore.isAuthenticated()).toBe(false);
    expect(authStore.initialized()).toBe(true);
  });

  it('logout() clears the session even if the request fails', async () => {
    authStore.setSession('jwt-token', mockUser);

    const promise = service.logout();
    const req = httpMock.expectOne('/api/v1/auth/logout');
    req.flush(
      { message: 'server error' },
      { status: 500, statusText: 'Server Error' },
    );

    await expect(promise).rejects.toBeTruthy();
    expect(authStore.isAuthenticated()).toBe(false);
  });
});
