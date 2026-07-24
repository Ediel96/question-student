import { Injectable, computed, signal } from '@angular/core';
import type { UserProfile } from '@language-learning-platform/shared-models';

/**
 * Single source of truth for auth/session state. Signals are enough here —
 * there is no complex derived state graph that would justify a full store
 * library (see docs/architecture.md §7).
 */
@Injectable({ providedIn: 'root' })
export class AuthStore {
  private readonly currentUserSignal = signal<UserProfile | null>(null);
  private readonly accessTokenSignal = signal<string | null>(null);
  private readonly initializedSignal = signal(false);

  readonly currentUser = this.currentUserSignal.asReadonly();
  readonly isAuthenticated = computed(() => this.accessTokenSignal() !== null);
  readonly initialized = this.initializedSignal.asReadonly();

  getAccessToken(): string | null {
    return this.accessTokenSignal();
  }

  setSession(accessToken: string, user: UserProfile): void {
    this.accessTokenSignal.set(accessToken);
    this.currentUserSignal.set(user);
  }

  updateUser(user: UserProfile): void {
    this.currentUserSignal.set(user);
  }

  clearSession(): void {
    this.accessTokenSignal.set(null);
    this.currentUserSignal.set(null);
  }

  markInitialized(): void {
    this.initializedSignal.set(true);
  }
}
