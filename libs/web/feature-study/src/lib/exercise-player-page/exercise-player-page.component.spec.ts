import { provideZonelessChangeDetection } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import {
  ActivatedRoute,
  convertToParamMap,
  provideRouter,
} from '@angular/router';
import { StudyApiService } from '@language-learning-platform/web-data-access';
import { ExercisePlayerPageComponent } from './exercise-player-page.component';

describe('ExercisePlayerPageComponent', () => {
  let fixture: ComponentFixture<ExercisePlayerPageComponent>;
  let component: ExercisePlayerPageComponent;
  let studyApi: {
    startSession: jest.Mock;
    nextQuestion: jest.Mock;
    recordReview: jest.Mock;
    finishSession: jest.Mock;
  };

  const crossQuestion = {
    questionId: 1,
    wordId: 1,
    word: 'cross',
    exerciseCode: 'fill_in_the_blank',
    questionText: 'Look both ways before you ___ the road.',
    promptText: null,
    partOfSpeech: 'verb',
    cefrLevel: 'A1',
    audioUrl: null,
    options: [
      { id: 1, text: 'cross' },
      { id: 2, text: 'arrive' },
      { id: 3, text: 'travel' },
      { id: 4, text: 'stop' },
    ],
  };

  beforeEach(async () => {
    studyApi = {
      startSession: jest.fn().mockResolvedValue({ id: 42 }),
      nextQuestion: jest.fn().mockResolvedValue(crossQuestion),
      recordReview: jest.fn().mockResolvedValue({
        result: 'correct',
        statusBefore: 'recalled',
        statusAfter: 'used',
        nextReviewAt: new Date().toISOString(),
        correctAnswer: 'cross',
        explanation:
          '"Cross the road" means to move from one side to the other.',
      }),
      finishSession: jest.fn().mockResolvedValue({}),
    };

    await TestBed.configureTestingModule({
      imports: [ExercisePlayerPageComponent],
      providers: [
        provideZonelessChangeDetection(),
        provideRouter([]),
        { provide: StudyApiService, useValue: studyApi },
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: { queryParamMap: convertToParamMap({ languageId: '2' }) },
          },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ExercisePlayerPageComponent);
    component = fixture.componentInstance;
    // Triggers the real ngOnInit via Angular's lifecycle (do not also call it
    // manually — that double-invokes it and races the assertions below).
    fixture.detectChanges();
    await new Promise((resolve) => setTimeout(resolve, 0));
    fixture.detectChanges();
  });

  it('starts a study session and loads the first question', () => {
    expect(studyApi.startSession).toHaveBeenCalledWith(2, undefined);
    expect(studyApi.nextQuestion).toHaveBeenCalledWith(
      2,
      undefined,
      undefined,
      42,
      'balanced',
    );
    expect(component['phase']()).toBe('answering');
    expect(component['question']()?.word).toBe('cross');
  });

  it('keeps the question visible until the selected option is confirmed', () => {
    component.selectOption('cross');
    expect(component['phase']()).toBe('answering');
    expect(component['selectedOption']()).toBe('cross');
    expect(component['submittedAnswer']()).toBe('cross');

    component.confirmSelectedOption();
    expect(component['phase']()).toBe('rating');
  });

  it('rating submits the review with the answer and recall level, then shows the result', async () => {
    component.selectOption('cross');
    component.confirmSelectedOption();
    await component.rate(4);

    expect(studyApi.recordReview).toHaveBeenCalledWith(
      expect.objectContaining({
        wordId: 1,
        questionId: 1,
        userAnswer: 'cross',
        recallLevel: 4,
        studySessionId: 42,
      }),
    );
    expect(component['phase']()).toBe('result');
    expect(component['result']()?.result).toBe('correct');
    expect(component['result']()?.explanation).toContain('Cross the road');
  });

  it('shows "done" when no more questions are available', async () => {
    studyApi.nextQuestion.mockResolvedValue(null);
    await component.nextWord();
    expect(component['phase']()).toBe('done');
  });
});
