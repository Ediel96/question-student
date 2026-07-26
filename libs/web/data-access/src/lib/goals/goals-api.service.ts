import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';

const BASE = '/api/v1';

export interface Goal {
  id: number;
  userId: number;
  languageId: number;
  goalName: string;
  targetWordCount: number;
  startDate: string;
  targetDate: string;
  dailyNewWordTarget: number;
  dailyReviewTarget: number;
  cefrLevel: string;
  studyFrequency:
    | 'daily'
    | 'weekdays'
    | 'three_times_week'
    | 'weekly'
    | 'custom';
  studyDays: number[] | null;
  targetCefrLevel: string | null;
  status: 'planned' | 'active' | 'paused' | 'completed' | 'cancelled';
  completedAt: string | null;
  notes: string | null;
  language: { id: number; languageName: string };
  words: Array<{ wordId: number; word: GoalCatalogWord }>;
  exerciseTypes: Array<{
    exerciseTypeId: number;
    exerciseType: GoalExerciseType;
  }>;
  questions: Array<{
    questionId: number;
    question: GoalQuestion & {
      word: GoalCatalogWord;
      exerciseType: GoalExerciseType;
    };
  }>;
}

export interface GoalExerciseType {
  id: number;
  exerciseCode: string;
  exerciseName: string;
  description?: string | null;
}

export interface GoalQuestion {
  id: number;
  questionText: string;
  difficulty: number;
  exerciseType: GoalExerciseType;
}

export interface GoalCatalogWord {
  id: number;
  word: string;
  partOfSpeech: string;
  pronunciation: string | null;
  questions: GoalQuestion[];
}

export interface GoalCatalog {
  languageId: number;
  languageName: string;
  cefrLevel: string;
  words: GoalCatalogWord[];
  exerciseTypes: GoalExerciseType[];
  meta: { page: number; pageSize: number; total: number };
}

export interface CreateGoalRequest {
  languageId: number;
  goalName: string;
  targetWordCount: number;
  wordIds: number[];
  exerciseTypeIds?: number[];
  questionIds?: number[];
  startDate: string;
  targetDate: string;
  dailyNewWordTarget: number;
  dailyReviewTarget?: number;
  studyFrequency: Goal['studyFrequency'];
  studyDays?: number[];
  targetCefrLevel?: string;
  notes?: string;
}

export type UpdateGoalRequest = Partial<CreateGoalRequest> & {
  status?: Goal['status'];
};

@Injectable({ providedIn: 'root' })
export class GoalsApiService {
  private readonly http = inject(HttpClient);

  async findMany(languageId?: number): Promise<Goal[]> {
    const params = languageId ? { languageId: String(languageId) } : undefined;
    return firstValueFrom(this.http.get<Goal[]>(`${BASE}/goals`, { params }));
  }

  async findOne(id: number): Promise<Goal> {
    return firstValueFrom(this.http.get<Goal>(`${BASE}/goals/${id}`));
  }

  async catalog(
    languageId: number,
    search?: string,
    page = 1,
    pageSize = 50,
  ): Promise<GoalCatalog> {
    return firstValueFrom(
      this.http.get<GoalCatalog>(`${BASE}/goals/catalog`, {
        params: {
          languageId: String(languageId),
          page: String(page),
          pageSize: String(pageSize),
          ...(search ? { search } : {}),
        },
      }),
    );
  }

  async create(request: CreateGoalRequest): Promise<Goal> {
    return firstValueFrom(this.http.post<Goal>(`${BASE}/goals`, request));
  }

  async update(id: number, request: UpdateGoalRequest): Promise<Goal> {
    return firstValueFrom(
      this.http.patch<Goal>(`${BASE}/goals/${id}`, request),
    );
  }

  async remove(id: number): Promise<void> {
    await firstValueFrom(this.http.delete(`${BASE}/goals/${id}`));
  }
}
