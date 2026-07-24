import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';

const BASE = '/api/v1';

export interface StudyToday {
  languageId: number;
  newWordsGoal: number;
  newWordsStudiedToday: number;
  reviewsGoal: number;
  reviewsCompletedToday: number;
  wordsDueCount: number;
  estimatedMinutesRemaining: number;
  dueWords: Array<{
    wordId: number;
    word: string;
    partOfSpeech: string;
    learningStatus: string;
    nextReviewAt: string | null;
  }>;
}

export interface QuestionOption {
  id: number;
  text: string;
}

export interface NextQuestion {
  questionId: number;
  wordId: number;
  word: string;
  exerciseCode: string;
  questionText: string;
  audioUrl: string | null;
  options: QuestionOption[];
}

export interface StudySession {
  id: number;
  userId: number;
  languageId: number;
  startedAt: string;
  endedAt: string | null;
  newWordsCount: number;
  reviewedWordsCount: number;
  correctAnswers: number;
  incorrectAnswers: number;
}

export interface RecordReviewRequest {
  wordId: number;
  questionId?: number;
  studySessionId?: number;
  userAnswer: string;
  recallLevel: number;
  responseTimeSeconds?: number;
}

export interface RecordReviewResponse {
  result: 'correct' | 'incorrect' | 'partial';
  statusBefore: string;
  statusAfter: string;
  nextReviewAt: string;
  correctAnswer: string | null;
  explanation: string | null;
}

@Injectable({ providedIn: 'root' })
export class StudyApiService {
  private readonly http = inject(HttpClient);

  async today(languageId: number): Promise<StudyToday> {
    return firstValueFrom(
      this.http.get<StudyToday>(`${BASE}/study/today`, {
        params: { languageId },
      }),
    );
  }

  async nextQuestion(
    languageId: number,
    wordId?: number,
  ): Promise<NextQuestion | null> {
    const params: Record<string, string> = { languageId: String(languageId) };
    if (wordId) params['wordId'] = String(wordId);
    return firstValueFrom(
      this.http.get<NextQuestion | null>(`${BASE}/study/next-question`, {
        params,
      }),
    );
  }

  async startSession(languageId: number): Promise<StudySession> {
    return firstValueFrom(
      this.http.post<StudySession>(`${BASE}/study/sessions`, { languageId }),
    );
  }

  async finishSession(sessionId: number): Promise<StudySession> {
    return firstValueFrom(
      this.http.patch<StudySession>(
        `${BASE}/study/sessions/${sessionId}/finish`,
        {},
      ),
    );
  }

  async recordReview(
    request: RecordReviewRequest,
  ): Promise<RecordReviewResponse> {
    return firstValueFrom(
      this.http.post<RecordReviewResponse>(`${BASE}/reviews`, request),
    );
  }
}
