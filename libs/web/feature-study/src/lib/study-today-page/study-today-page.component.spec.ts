import { provideZonelessChangeDetection } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import {
  SelectedLanguageStore,
  StudyApiService,
  type StudyToday,
} from '@language-learning-platform/web-data-access';
import { StudyTodayPageComponent } from './study-today-page.component';

describe('StudyTodayPageComponent', () => {
  let fixture: ComponentFixture<StudyTodayPageComponent>;
  let component: StudyTodayPageComponent;
  let router: { navigate: jest.Mock };

  const completedPlan: StudyToday = {
    languageId: 2,
    languageName: 'English',
    currentCefrLevel: 'A1',
    levelProgress: {
      wordsAvailable: 600,
      wordsStarted: 10,
      wordsInProgress: 8,
      wordsMastered: 2,
      percentage: 1.7,
    },
    newWordsGoal: 10,
    newWordsStudiedToday: 10,
    reviewsGoal: 20,
    reviewsCompletedToday: 20,
    dailyGoalCompleted: true,
    newWordsGoalCompleted: true,
    reviewsGoalCompleted: true,
    wordsDueCount: 0,
    wordsStudiedToday: 20,
    wordsLearnedToday: 10,
    wordsAdvancedToday: 8,
    wordsMasteredToday: 2,
    estimatedMinutesRemaining: 4,
    scheduledWords: [
      {
        wordId: 31,
        word: 'banana',
        partOfSpeech: 'noun',
        learningStatus: 'new',
        nextReviewAt: null,
        scheduleType: 'new',
      },
    ],
  };

  beforeEach(async () => {
    router = { navigate: jest.fn().mockResolvedValue(true) };
    const languageStore = {
      ensureLoaded: jest.fn().mockResolvedValue(undefined),
      selectedLanguageId: jest.fn().mockReturnValue(2),
      profiles: jest.fn().mockReturnValue([]),
      select: jest.fn(),
    };
    const studyApi = {
      today: jest.fn().mockResolvedValue(completedPlan),
    };

    await TestBed.configureTestingModule({
      imports: [StudyTodayPageComponent],
      providers: [
        provideZonelessChangeDetection(),
        { provide: Router, useValue: router },
        { provide: SelectedLanguageStore, useValue: languageStore },
        { provide: StudyApiService, useValue: studyApi },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(StudyTodayPageComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
    await new Promise((resolve) => setTimeout(resolve, 0));
    fixture.detectChanges();
  });

  it('shows completion feedback without hiding continued study actions', () => {
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';

    expect(text).toContain('Today’s goal completed.');
    expect(text).toContain('Continue learning');
    expect(text).toContain('Practice more words');
    expect(text).toContain('Review more words');
    expect(text).toContain('banana');
  });

  it('opens an unlimited new-word session from the extra practice action', async () => {
    await component['startStudying'](undefined, 'new');

    expect(router.navigate).toHaveBeenCalledWith(['/study/exercise'], {
      queryParams: {
        languageId: 2,
        wordId: undefined,
        mode: 'new',
      },
    });
  });
});
