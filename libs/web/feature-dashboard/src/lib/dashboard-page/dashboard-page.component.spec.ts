import { provideZonelessChangeDetection } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import {
  AuthStore,
  GoalsApiService,
  ProgressApiService,
  SelectedLanguageStore,
  StudyApiService,
} from '@language-learning-platform/web-data-access';
import { DashboardPageComponent } from './dashboard-page.component';

describe('DashboardPageComponent', () => {
  let fixture: ComponentFixture<DashboardPageComponent>;
  let progressApi: { dashboard: jest.Mock; timeline: jest.Mock };
  let goalsApi: { findMany: jest.Mock };
  let studyApi: { today: jest.Mock };
  let languageStore: SelectedLanguageStore;

  const dashboardSummary = {
    languageId: 2,
    languageName: 'English',
    currentCefrLevel: 'A1',
    targetCefrLevel: 'B2',
    totalWordsStarted: 4,
    wordsRecognizedOrBetter: 3,
    wordsUnderstoodOrBetter: 3,
    masteredWords: 1,
    reviewsDue: 2,
    totalReviews: 6,
    correctReviews: 6,
    accuracyPercentage: 100,
    totalStudyMinutes: 240,
    currentStudyStreak: 4,
    longestStudyStreak: 12,
  };
  const studyToday = {
    languageId: 2,
    languageName: 'English',
    currentCefrLevel: 'A1',
    levelProgress: {
      wordsAvailable: 600,
      wordsStarted: 360,
      wordsInProgress: 190,
      wordsMastered: 170,
      percentage: 60,
    },
    newWordsGoal: 10,
    newWordsStudiedToday: 7,
    reviewsGoal: 20,
    reviewsCompletedToday: 12,
    dailyGoalCompleted: false,
    newWordsGoalCompleted: false,
    reviewsGoalCompleted: false,
    wordsDueCount: 8,
    wordsStudiedToday: 12,
    wordsLearnedToday: 5,
    wordsAdvancedToday: 5,
    wordsMasteredToday: 2,
    estimatedMinutesRemaining: 8,
    scheduledWords: [],
  };

  beforeEach(async () => {
    progressApi = {
      dashboard: jest.fn().mockResolvedValue(dashboardSummary),
      timeline: jest.fn().mockResolvedValue([]),
    };
    goalsApi = { findMany: jest.fn().mockResolvedValue([]) };
    studyApi = { today: jest.fn().mockResolvedValue(studyToday) };

    await TestBed.configureTestingModule({
      imports: [DashboardPageComponent],
      providers: [
        provideZonelessChangeDetection(),
        provideRouter([]),
        { provide: ProgressApiService, useValue: progressApi },
        { provide: GoalsApiService, useValue: goalsApi },
        { provide: StudyApiService, useValue: studyApi },
      ],
    }).compileComponents();

    languageStore = TestBed.inject(SelectedLanguageStore);
    jest.spyOn(languageStore, 'ensureLoaded').mockImplementation(async () => {
      languageStore.select(2);
    });

    const authStore = TestBed.inject(AuthStore);
    authStore.setSession('token', {
      id: 1,
      username: 'student01',
      email: 'student01@example.com',
      displayName: 'Student 01',
      nativeLanguageId: null,
      role: 'STUDENT',
      emailVerifiedAt: null,
      createdAt: new Date().toISOString(),
    });

    fixture = TestBed.createComponent(DashboardPageComponent);
    // Triggers the real ngOnInit via Angular's lifecycle (do not also call it
    // manually — that double-invokes it and races the assertions below).
    // A macrotask flush drains every pending microtask regardless of the
    // async call chain's depth (more reliable than counting `await`s).
    fixture.detectChanges();
    await new Promise((resolve) => setTimeout(resolve, 0));
    fixture.detectChanges();
  });

  it('fetches and exposes the dashboard summary for the selected language', () => {
    expect(progressApi.dashboard).toHaveBeenCalledWith(2);
    expect(studyApi.today).toHaveBeenCalledWith(2);
    expect(fixture.componentInstance['dashboard']()).toEqual(dashboardSummary);
  });

  it('renders the real stat values in the DOM', () => {
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('4'); // words started
    expect(text).toContain('100%'); // accuracy
    expect(text).toContain('Student 01');
    expect(text).toContain('Study Today · English A1');
    expect(text).toContain('600');
  });

  it('is not stuck in the loading state once data resolves', () => {
    expect(fixture.componentInstance['loading']()).toBe(false);
  });
});
