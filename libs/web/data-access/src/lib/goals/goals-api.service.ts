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
  targetCefrLevel: string | null;
  status: 'planned' | 'active' | 'paused' | 'completed' | 'cancelled';
  completedAt: string | null;
  notes: string | null;
  language: { id: number; languageName: string };
}

export interface CreateGoalRequest {
  languageId: number;
  goalName: string;
  targetWordCount: number;
  startDate: string;
  targetDate: string;
  dailyNewWordTarget: number;
  dailyReviewTarget?: number;
  targetCefrLevel?: string;
  notes?: string;
}

export type UpdateGoalRequest = Partial<CreateGoalRequest> & { status?: Goal['status'] };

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

  async create(request: CreateGoalRequest): Promise<Goal> {
    return firstValueFrom(this.http.post<Goal>(`${BASE}/goals`, request));
  }

  async update(id: number, request: UpdateGoalRequest): Promise<Goal> {
    return firstValueFrom(this.http.patch<Goal>(`${BASE}/goals/${id}`, request));
  }

  async remove(id: number): Promise<void> {
    await firstValueFrom(this.http.delete(`${BASE}/goals/${id}`));
  }
}
