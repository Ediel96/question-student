import { provideZonelessChangeDetection } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { ProgressApiService, WordsApiService } from '@language-learning-platform/web-data-access';
import { WordDetailPageComponent } from './word-detail-page.component';

describe('WordDetailPageComponent', () => {
  let fixture: ComponentFixture<WordDetailPageComponent>;
  let wordsApi: { findOne: jest.Mock };
  let progressApi: { wordHistory: jest.Mock };

  const crossWord = {
    id: 1,
    languageId: 2,
    word: 'cross',
    lemma: 'cross',
    partOfSpeech: 'verb',
    pronunciation: '/krɒs/',
    cefrLevel: 'A2',
    definitionInTargetLanguage: 'to go from one side of something to the other',
    translations: [{ id: 1, meaning: 'cruzar; atravesar', usageNote: null, isPrimary: true }],
    categories: [],
    examples: [],
    progress: [
      {
        learningStatus: 'mastered',
        difficulty: 2,
        totalReviews: 6,
        correctReviews: 6,
        currentCorrectStreak: 6,
        nextReviewAt: null,
        lastReviewAt: null,
        masteredAt: null,
        personalNote: null,
      },
    ],
  };

  async function setup(findOneImpl: () => Promise<unknown>) {
    wordsApi = { findOne: jest.fn().mockImplementation(findOneImpl) };
    progressApi = { wordHistory: jest.fn().mockResolvedValue([]) };

    await TestBed.configureTestingModule({
      imports: [WordDetailPageComponent],
      providers: [
        provideZonelessChangeDetection(),
        provideRouter([]),
        { provide: WordsApiService, useValue: wordsApi },
        { provide: ProgressApiService, useValue: progressApi },
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: convertToParamMap({ id: '1' }) } } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(WordDetailPageComponent);
    // Triggers the real ngOnInit via Angular's lifecycle (do not also call it
    // manually — that double-invokes it and races the assertions below).
    // `whenStable()` doesn't reliably track a raw jest-mocked promise in
    // zoneless mode; a macrotask flush drains every pending microtask
    // regardless of the async call chain's depth.
    fixture.detectChanges();
    await new Promise((resolve) => setTimeout(resolve, 0));
    fixture.detectChanges();
  }

  it('loads and renders the word detail', async () => {
    await setup(() => Promise.resolve(crossWord));

    expect(wordsApi.findOne).toHaveBeenCalledWith(1);
    expect(fixture.componentInstance['word']()).toEqual(crossWord);

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('cross');
    expect(text).toContain('cruzar; atravesar');
    expect(text).toContain('mastered');
    expect(text).toContain('Practice');
    expect(text).not.toMatch(/Add word|Edit word|Delete word/);
  });

  it('shows an empty state instead of crashing when the word fails to load', async () => {
    await setup(() => Promise.reject(new Error('Network error')));

    expect(fixture.componentInstance['word']()).toBeNull();
    expect(fixture.componentInstance['loading']()).toBe(false);
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Word not found');
  });
});
