import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';

const BASE = '/api/v1';

export type StudyMode = 'balanced' | 'new' | 'review';

export interface StudyToday {
  languageId: number;
  languageName: string;
  currentCefrLevel: string;
  levelProgress: {
    wordsAvailable: number;
    wordsStarted: number;
    wordsInProgress: number;
    wordsMastered: number;
    percentage: number;
  };
  newWordsGoal: number;
  newWordsStudiedToday: number;
  reviewsGoal: number;
  reviewsCompletedToday: number;
  dailyGoalCompleted: boolean;
  newWordsGoalCompleted: boolean;
  reviewsGoalCompleted: boolean;
  wordsDueCount: number;
  wordsStudiedToday: number;
  wordsLearnedToday: number;
  wordsAdvancedToday: number;
  wordsMasteredToday: number;
  estimatedMinutesRemaining: number;
  scheduledWords: Array<{
    wordId: number;
    word: string;
    partOfSpeech: string;
    learningStatus: string;
    nextReviewAt: string | null;
    scheduleType: 'new' | 'review';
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
  promptText: string | null;
  partOfSpeech: string;
  cefrLevel: string | null;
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
    goalId?: number,
    sessionId?: number,
    mode?: StudyMode,
  ): Promise<NextQuestion | null> {
    const params: Record<string, string> = { languageId: String(languageId) };
    if (wordId) params['wordId'] = String(wordId);
    if (goalId) params['goalId'] = String(goalId);
    if (sessionId) params['sessionId'] = String(sessionId);
    if (mode) params['mode'] = mode;
    return firstValueFrom(
      this.http.get<NextQuestion | null>(`${BASE}/study/next-question`, {
        params,
      }),
    );
  }

  async startSession(
    languageId: number,
    goalId?: number,
  ): Promise<StudySession> {
    return firstValueFrom(
      this.http.post<StudySession>(`${BASE}/study/sessions`, {
        languageId,
        goalId,
      }),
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
