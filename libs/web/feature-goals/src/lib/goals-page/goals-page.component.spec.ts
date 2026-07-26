import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import {
  GoalsApiService,
  SelectedLanguageStore,
} from '@language-learning-platform/web-data-access';
import { GoalsPageComponent } from './goals-page.component';

describe('GoalsPageComponent personalized goal assistant', () => {
  it('creates a goal with the selected words and exercise types', async () => {
    const goalsApi = {
      findMany: jest.fn().mockResolvedValue([]),
      catalog: jest.fn().mockResolvedValue({
        languageId: 2,
        languageName: 'English',
        cefrLevel: 'A1',
        words: [
          {
            id: 10,
            word: 'hello',
            partOfSpeech: 'exclamation',
            pronunciation: null,
            questions: [
              {
                id: 100,
                questionText: 'Type hello',
                difficulty: 1,
                exerciseType: {
                  id: 3,
                  exerciseCode: 'fill_blank',
                  exerciseName: 'Fill in the blank',
                },
              },
            ],
          },
        ],
        exerciseTypes: [
          {
            id: 3,
            exerciseCode: 'fill_blank',
            exerciseName: 'Fill in the blank',
          },
        ],
        meta: { page: 1, pageSize: 100, total: 1 },
      }),
      create: jest.fn().mockResolvedValue({ id: 90 }),
    };

    await TestBed.configureTestingModule({
      imports: [GoalsPageComponent],
      providers: [
        provideZonelessChangeDetection(),
        provideRouter([]),
        { provide: GoalsApiService, useValue: goalsApi },
      ],
    }).compileComponents();

    const languageStore = TestBed.inject(SelectedLanguageStore);
    jest.spyOn(languageStore, 'ensureLoaded').mockImplementation(async () => {
      languageStore.select(2);
    });
    const fixture = TestBed.createComponent(GoalsPageComponent);
    fixture.detectChanges();
    await new Promise((resolve) => setTimeout(resolve, 0));

    const component = fixture.componentInstance;
    component['form'].patchValue({
      languageId: 2,
      goalName: 'My A1 words',
      targetWordCount: 1,
    });
    component['toggleWord'](10, true);
    component['toggleExerciseType'](3, true);
    await component['createGoal']();

    expect(goalsApi.create).toHaveBeenCalledWith(
      expect.objectContaining({
        languageId: 2,
        wordIds: [10],
        exerciseTypeIds: [3],
        studyFrequency: 'daily',
      }),
    );
  });
});
