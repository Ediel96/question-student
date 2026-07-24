import { Injectable, computed, inject, signal } from '@angular/core';
import { LanguagesApiService, type UserLanguageProfile } from './languages-api.service';

const STORAGE_KEY = 'llp-selected-language-id';

/**
 * Holds the user's studied languages and which one is currently active in
 * the header switcher. A signal store is enough here — this is small,
 * single-purpose state shared by a handful of sibling routes (see
 * docs/architecture.md §7).
 */
@Injectable({ providedIn: 'root' })
export class SelectedLanguageStore {
  private readonly languagesApi = inject(LanguagesApiService);

  private readonly profilesSignal = signal<UserLanguageProfile[]>([]);
  private readonly selectedLanguageIdSignal = signal<number | null>(
    Number(localStorage.getItem(STORAGE_KEY)) || null,
  );
  private readonly loadedSignal = signal(false);

  readonly profiles = this.profilesSignal.asReadonly();
  readonly loaded = this.loadedSignal.asReadonly();
  readonly selectedLanguageId = this.selectedLanguageIdSignal.asReadonly();
  readonly selectedProfile = computed(() =>
    this.profilesSignal().find((profile) => profile.languageId === this.selectedLanguageIdSignal()),
  );

  async ensureLoaded(): Promise<void> {
    if (this.loadedSignal()) return;
    await this.reload();
  }

  async reload(): Promise<void> {
    const profiles = await this.languagesApi.listMine();
    this.profilesSignal.set(profiles);
    this.loadedSignal.set(true);

    const currentSelection = this.selectedLanguageIdSignal();
    const stillValid = profiles.some((profile) => profile.languageId === currentSelection);
    if (!stillValid) {
      this.select(profiles[0]?.languageId ?? null);
    }
  }

  select(languageId: number | null): void {
    this.selectedLanguageIdSignal.set(languageId);
    if (languageId) {
      localStorage.setItem(STORAGE_KEY, String(languageId));
    } else {
      localStorage.removeItem(STORAGE_KEY);
    }
  }
}
