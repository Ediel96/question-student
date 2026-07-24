import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import type {
  AuthResponse,
  ChangePasswordRequest,
  ForgotPasswordRequest,
  LoginRequest,
  RegisterRequest,
  ResetPasswordRequest,
  SessionSummary,
} from '@language-learning-platform/shared-api-contracts';
import type { UserProfile } from '@language-learning-platform/shared-models';
import { AuthStore } from './auth.store';

const BASE = '/api/v1';

@Injectable({ providedIn: 'root' })
export class AuthApiService {
  private readonly http = inject(HttpClient);
  private readonly authStore = inject(AuthStore);

  async register(request: RegisterRequest): Promise<UserProfile> {
    return firstValueFrom(this.http.post<UserProfile>(`${BASE}/auth/register`, request));
  }

  async login(request: LoginRequest): Promise<AuthResponse> {
    const response = await firstValueFrom(
      this.http.post<AuthResponse>(`${BASE}/auth/login`, request),
    );
    this.authStore.setSession(response.accessToken, response.user);
    return response;
  }

  /** Best-effort silent refresh on app bootstrap, relying on the HttpOnly cookie. Never throws. */
  async tryRestoreSession(): Promise<void> {
    try {
      const response = await firstValueFrom(
        this.http.post<AuthResponse>(`${BASE}/auth/refresh`, {}),
      );
      this.authStore.setSession(response.accessToken, response.user);
    } catch {
      this.authStore.clearSession();
    } finally {
      this.authStore.markInitialized();
    }
  }

  async refresh(): Promise<AuthResponse> {
    const response = await firstValueFrom(
      this.http.post<AuthResponse>(`${BASE}/auth/refresh`, {}),
    );
    this.authStore.setSession(response.accessToken, response.user);
    return response;
  }

  async logout(): Promise<void> {
    try {
      await firstValueFrom(this.http.post(`${BASE}/auth/logout`, {}));
    } finally {
      this.authStore.clearSession();
    }
  }

  async logoutAll(): Promise<void> {
    try {
      await firstValueFrom(this.http.post(`${BASE}/auth/logout-all`, {}));
    } finally {
      this.authStore.clearSession();
    }
  }

  async forgotPassword(request: ForgotPasswordRequest): Promise<{ message: string; devResetToken?: string }> {
    return firstValueFrom(
      this.http.post<{ message: string; devResetToken?: string }>(`${BASE}/auth/forgot-password`, request),
    );
  }

  async resetPassword(request: ResetPasswordRequest): Promise<void> {
    await firstValueFrom(this.http.post(`${BASE}/auth/reset-password`, request));
  }

  async me(): Promise<UserProfile> {
    const user = await firstValueFrom(this.http.get<UserProfile>(`${BASE}/users/me`));
    this.authStore.updateUser(user);
    return user;
  }

  async updateProfile(patch: { displayName?: string; nativeLanguageId?: number }): Promise<UserProfile> {
    const user = await firstValueFrom(this.http.patch<UserProfile>(`${BASE}/users/me`, patch));
    this.authStore.updateUser(user);
    return user;
  }

  async changePassword(request: ChangePasswordRequest): Promise<void> {
    await firstValueFrom(this.http.patch(`${BASE}/users/me/password`, request));
  }

  async listSessions(): Promise<SessionSummary[]> {
    return firstValueFrom(this.http.get<SessionSummary[]>(`${BASE}/users/me/sessions`));
  }

  async revokeSession(id: number): Promise<void> {
    await firstValueFrom(this.http.delete(`${BASE}/users/me/sessions/${id}`));
  }
}
