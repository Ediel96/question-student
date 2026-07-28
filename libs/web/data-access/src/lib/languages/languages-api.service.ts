import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import type { Language, UserLanguageProfile } from '@language-learning-platform/shared-models';

const BASE = '/api/v1';

// Re-export for backward compatibility
export type { Language, UserLanguageProfile } from '@language-learning-platform/shared-models';

export interface AddLanguageRequest {
  languageId: number;
  targetCefrLevel?: string;
  dailyNewWordLimit?: number;
  dailyReviewLimit?: number;
}

export interface UpdateLanguageProfileRequest {
  targetCefrLevel?: string;
  dailyNewWordLimit?: number;
  dailyReviewLimit?: number;
  isActive?: boolean;
}

@Injectable({ providedIn: 'root' })
export class LanguagesApiService {
  private readonly http = inject(HttpClient);

  async listAll(): Promise<Language[]> {
    return firstValueFrom(this.http.get<Language[]>(`${BASE}/languages`));
  }

  async listMine(): Promise<UserLanguageProfile[]> {
    return firstValueFrom(
      this.http.get<UserLanguageProfile[]>(`${BASE}/users/me/languages`),
    );
  }

  async add(request: AddLanguageRequest): Promise<UserLanguageProfile> {
    return firstValueFrom(
      this.http.post<UserLanguageProfile>(
        `${BASE}/users/me/languages`,
        request,
      ),
    );
  }

  async update(
    languageId: number,
    request: UpdateLanguageProfileRequest,
  ): Promise<UserLanguageProfile> {
    return firstValueFrom(
      this.http.patch<UserLanguageProfile>(
        `${BASE}/users/me/languages/${languageId}`,
        request,
      ),
    );
  }

  async remove(languageId: number): Promise<void> {
    await firstValueFrom(
      this.http.delete(`${BASE}/users/me/languages/${languageId}`),
    );
  }
}
