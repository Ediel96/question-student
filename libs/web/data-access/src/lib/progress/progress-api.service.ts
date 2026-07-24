import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';

const BASE = '/api/v1';

export interface DashboardSummary {
  languageId: number;
  languageName: string;
  currentCefrLevel: string;
  targetCefrLevel: string | null;
  totalWordsStarted: number;
  wordsRecognizedOrBetter: number;
  wordsUnderstoodOrBetter: number;
  masteredWords: number;
  reviewsDue: number;
  totalReviews: number;
  correctReviews: number;
  accuracyPercentage: number | null;
  totalStudyMinutes: number;
  currentStudyStreak: number;
  longestStudyStreak: number;
}

export interface TimelinePoint {
  progressDate: string;
  newWordsStudied: number;
  wordsReviewed: number;
  wordsMastered: number;
  correctAnswers: number;
  incorrectAnswers: number;
  studyMinutes: number;
  cumulativeNewWords: number;
  cumulativeMasteredWords: number;
}

export interface StatusDistributionEntry {
  status: string;
  count: number;
}

export interface ExerciseAccuracyEntry {
  exerciseCode: string;
  exerciseName: string;
  totalAttempts: number;
  accuracyPercentage: number;
}

export interface WordHistoryAttempt {
  id: number;
  reviewedAt: string;
  userAnswer: string | null;
  correctAnswer: string | null;
  result: 'correct' | 'incorrect' | 'partial';
  recallLevel: number;
  responseTimeSeconds: string | null;
  statusBefore: string | null;
  statusAfter: string;
  nextReviewAt: string | null;
  question: { exerciseType: { exerciseName: string; exerciseCode: string } } | null;
}

@Injectable({ providedIn: 'root' })
export class ProgressApiService {
  private readonly http = inject(HttpClient);

  async dashboard(languageId: number): Promise<DashboardSummary> {
    return firstValueFrom(
      this.http.get<DashboardSummary>(`${BASE}/progress/dashboard`, { params: { languageId } }),
    );
  }

  async timeline(languageId: number): Promise<TimelinePoint[]> {
    return firstValueFrom(
      this.http.get<TimelinePoint[]>(`${BASE}/progress/timeline`, { params: { languageId } }),
    );
  }

  async statusDistribution(languageId: number): Promise<StatusDistributionEntry[]> {
    return firstValueFrom(
      this.http.get<StatusDistributionEntry[]>(`${BASE}/progress/status-distribution`, {
        params: { languageId },
      }),
    );
  }

  async exerciseAccuracy(languageId: number): Promise<ExerciseAccuracyEntry[]> {
    return firstValueFrom(
      this.http.get<ExerciseAccuracyEntry[]>(`${BASE}/progress/exercise-accuracy`, {
        params: { languageId },
      }),
    );
  }

  async wordHistory(wordId: number): Promise<WordHistoryAttempt[]> {
    return firstValueFrom(
      this.http.get<WordHistoryAttempt[]>(`${BASE}/progress/words/${wordId}/history`),
    );
  }
}
