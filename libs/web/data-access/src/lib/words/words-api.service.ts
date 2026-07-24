import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import type { PaginatedResult } from '@language-learning-platform/shared-api-contracts';

const BASE = '/api/v1';

export interface WordTranslation {
  id: number;
  meaning: string;
  usageNote: string | null;
  isPrimary: boolean;
}

export interface WordCategory {
  category: { id: number; name: string; color: string | null };
}

export interface WordProgress {
  learningStatus: string;
  difficulty: number;
  totalReviews: number;
  correctReviews: number;
  currentCorrectStreak: number;
  nextReviewAt: string | null;
  lastReviewAt: string | null;
  masteredAt: string | null;
  personalNote: string | null;
}

export interface WordSummary {
  id: number;
  languageId: number;
  word: string;
  lemma: string | null;
  senseLabel: string;
  partOfSpeech: string;
  pronunciation: string | null;
  cefrLevel: string | null;
  translations: WordTranslation[];
  categories: WordCategory[];
  progress: WordProgress[];
}

export interface WordDetail extends WordSummary {
  definitionInTargetLanguage: string | null;
  examples: Array<{
    id: number;
    sentence: string;
    translatedSentence: string | null;
  }>;
}

export interface WordStatusHistoryEntry {
  id: number;
  oldStatus: string | null;
  newStatus: string;
  reason: string | null;
  changedAt: string;
}

export interface QueryWordsParams {
  page?: number;
  pageSize?: number;
  languageId?: number;
  cefrLevel?: string;
  categoryId?: number;
  status?: string;
  search?: string;
  dueForReview?: boolean;
}

export interface Category {
  id: number;
  name: string;
  description: string | null;
  color: string | null;
}

@Injectable({ providedIn: 'root' })
export class WordsApiService {
  private readonly http = inject(HttpClient);

  async findMany(
    params: QueryWordsParams,
  ): Promise<PaginatedResult<WordSummary>> {
    const httpParams: Record<string, string> = {};
    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined && value !== null && value !== '') {
        httpParams[key] = String(value);
      }
    }
    return firstValueFrom(
      this.http.get<PaginatedResult<WordSummary>>(`${BASE}/words`, {
        params: httpParams,
      }),
    );
  }

  async findOne(id: number): Promise<WordDetail> {
    return firstValueFrom(this.http.get<WordDetail>(`${BASE}/words/${id}`));
  }

  async history(id: number): Promise<WordStatusHistoryEntry[]> {
    return firstValueFrom(
      this.http.get<WordStatusHistoryEntry[]>(`${BASE}/words/${id}/history`),
    );
  }

  async listCategories(): Promise<Category[]> {
    return firstValueFrom(this.http.get<Category[]>(`${BASE}/categories`));
  }
}
