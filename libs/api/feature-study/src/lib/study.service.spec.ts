import { PrismaService } from '@language-learning-platform/api-database';
import { StudyService } from './study.service';

describe('StudyService today plan', () => {
  it('calculates and schedules only the selected language current CEFR level', async () => {
    const prisma = {
      userLanguageProfile: {
        findUnique: jest.fn().mockResolvedValue({
          currentCefrLevel: 'A1',
          dailyNewWordLimit: 10,
          dailyReviewLimit: 20,
          language: { languageName: 'English' },
        }),
      },
      learningGoal: {
        findFirst: jest.fn().mockResolvedValue(null),
      },
      word: {
        count: jest.fn().mockResolvedValue(600),
        findMany: jest.fn().mockResolvedValue([
          {
            id: 22,
            word: 'apple',
            partOfSpeech: 'noun',
          },
        ]),
      },
      userWordProgress: {
        groupBy: jest.fn().mockResolvedValue([
          { learningStatus: 'recognized', _count: { _all: 190 } },
          { learningStatus: 'mastered', _count: { _all: 170 } },
        ]),
        count: jest.fn().mockResolvedValue(8),
        findMany: jest.fn().mockResolvedValue([
          {
            wordId: 21,
            learningStatus: 'recognized',
            nextReviewAt: new Date(),
            word: { word: 'answer', partOfSpeech: 'noun' },
          },
        ]),
      },
      reviewAttempt: {
        findMany: jest.fn().mockResolvedValue([
          {
            wordId: 20,
            statusBefore: 'new',
            statusAfter: 'recognized',
          },
          {
            wordId: 21,
            statusBefore: 'recognized',
            statusAfter: 'mastered',
          },
        ]),
      },
    } as unknown as PrismaService;
    const service = new StudyService(prisma);

    const result = await service.today(7, 2);

    expect(result).toMatchObject({
      languageName: 'English',
      currentCefrLevel: 'A1',
      levelProgress: {
        wordsAvailable: 600,
        wordsStarted: 360,
        wordsInProgress: 190,
        wordsMastered: 170,
        percentage: 60,
      },
      wordsDueCount: 8,
      wordsStudiedToday: 2,
      wordsLearnedToday: 1,
      wordsAdvancedToday: 2,
      wordsMasteredToday: 1,
      dailyGoalCompleted: false,
    });
    expect(result.scheduledWords).toEqual([
      expect.objectContaining({ word: 'answer', scheduleType: 'review' }),
      expect.objectContaining({ word: 'apple', scheduleType: 'new' }),
    ]);
    expect(prisma.word.count).toHaveBeenCalledWith({
      where: { languageId: 2, cefrLevel: 'A1' },
    });
    expect(prisma.reviewAttempt.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          userId: 7,
          word: { languageId: 2, cefrLevel: 'A1' },
        }),
      }),
    );
  });

  it('keeps extra words available after the active daily goal is completed', async () => {
    const prisma = {
      userLanguageProfile: {
        findUnique: jest.fn().mockResolvedValue({
          currentCefrLevel: 'A1',
          dailyNewWordLimit: 10,
          dailyReviewLimit: 20,
          language: { languageName: 'English' },
        }),
      },
      learningGoal: {
        findFirst: jest.fn().mockResolvedValue({
          dailyNewWordTarget: 1,
          dailyReviewTarget: 2,
        }),
      },
      word: {
        count: jest.fn().mockResolvedValue(10),
        findMany: jest.fn().mockResolvedValue([
          { id: 31, word: 'banana', partOfSpeech: 'noun' },
        ]),
      },
      userWordProgress: {
        groupBy: jest.fn().mockResolvedValue([]),
        count: jest.fn().mockResolvedValue(0),
        findMany: jest.fn().mockResolvedValue([]),
      },
      reviewAttempt: {
        findMany: jest.fn().mockResolvedValue([
          {
            wordId: 20,
            statusBefore: 'new',
            statusAfter: 'recognized',
          },
          {
            wordId: 21,
            statusBefore: 'recognized',
            statusAfter: 'understood',
          },
        ]),
      },
    } as unknown as PrismaService;
    const service = new StudyService(prisma);

    const result = await service.today(7, 2);

    expect(result).toMatchObject({
      newWordsGoal: 1,
      reviewsGoal: 2,
      dailyGoalCompleted: true,
      newWordsGoalCompleted: true,
      reviewsGoalCompleted: true,
    });
    expect(result.scheduledWords).toEqual([
      expect.objectContaining({ word: 'banana', scheduleType: 'new' }),
    ]);
    expect(prisma.word.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ take: 5 }),
    );
  });
});

describe('StudyService beginner translation questions', () => {
  it('returns a clean prompt and four answer choices for an A1 translation', async () => {
    const prisma = {
      userLanguageProfile: {
        findUnique: jest
          .fn()
          .mockResolvedValue({ currentCefrLevel: 'A1' }),
      },
      word: {
        findFirst: jest.fn().mockResolvedValue({ id: 18 }),
        findMany: jest.fn().mockResolvedValue([
          { id: 17, word: 'actor' },
          { id: 19, word: 'singer' },
          { id: 20, word: 'teacher' },
        ]),
      },
      question: {
        findFirst: jest.fn().mockResolvedValue({
          id: 166,
          wordId: 18,
          questionLanguageId: 1,
          questionText: 'Traduce al ingles: Â«actrizÂ» (noun)',
          correctAnswer: 'actress',
          audioUrl: null,
          options: [],
          word: {
            id: 18,
            languageId: 2,
            word: 'actress',
            partOfSpeech: 'noun',
            cefrLevel: 'A1',
            language: { languageCode: 'en' },
            translations: [
              {
                translationLanguageId: 1,
                meaning: 'actriz',
                isPrimary: true,
              },
            ],
          },
          exerciseType: { exerciseCode: 'translation' },
        }),
      },
    } as unknown as PrismaService;
    const service = new StudyService(prisma);

    const result = await service.nextQuestion(7, 2, 18);

    expect(result).toMatchObject({
      questionId: 166,
      wordId: 18,
      questionText: 'Traduce al inglés',
      promptText: 'actriz',
      partOfSpeech: 'noun',
      cefrLevel: 'A1',
    });
    expect(result?.options.map((option) => option.text)).toEqual(
      expect.arrayContaining(['actress', 'actor', 'singer', 'teacher']),
    );
    expect(result?.options).toHaveLength(4);
  });
});

describe('StudyService unlimited study modes', () => {
  const question = {
    id: 40,
    wordId: 30,
    questionLanguageId: 2,
    questionText: 'Choose the word.',
    correctAnswer: 'apple',
    audioUrl: null,
    options: [
      { id: 1, optionText: 'apple' },
      { id: 2, optionText: 'orange' },
    ],
    word: {
      id: 30,
      languageId: 2,
      word: 'apple',
      partOfSpeech: 'noun',
      cefrLevel: 'A1',
      language: { languageCode: 'en' },
      translations: [],
    },
    exerciseType: { exerciseCode: 'multiple_choice' },
  };

  it('continues serving new words after the recommended daily goal is reached', async () => {
    const prisma = {
      userLanguageProfile: {
        findUnique: jest.fn().mockResolvedValue({
          currentCefrLevel: 'A1',
          dailyNewWordLimit: 0,
        }),
      },
      userWordProgress: {
        findMany: jest.fn().mockResolvedValue([]),
      },
      word: {
        findMany: jest.fn().mockResolvedValue([{ id: 30 }]),
      },
      question: {
        findFirst: jest.fn().mockResolvedValue(question),
      },
    } as unknown as PrismaService;
    const service = new StudyService(prisma);

    const result = await service.nextQuestion(
      7,
      2,
      undefined,
      undefined,
      12,
      'new',
    );

    expect(result?.word).toBe('apple');
    expect(prisma.word.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          progress: { none: { userId: 7 } },
        }),
      }),
    );
  });

  it('allows optional review practice when no review is currently due', async () => {
    const progressFindMany = jest
      .fn()
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([{ wordId: 30 }]);
    const prisma = {
      userLanguageProfile: {
        findUnique: jest
          .fn()
          .mockResolvedValue({ currentCefrLevel: 'A1' }),
      },
      userWordProgress: { findMany: progressFindMany },
      question: {
        findFirst: jest.fn().mockResolvedValue(question),
      },
    } as unknown as PrismaService;
    const service = new StudyService(prisma);

    const result = await service.nextQuestion(
      7,
      2,
      undefined,
      undefined,
      12,
      'review',
    );

    expect(result?.wordId).toBe(30);
    expect(progressFindMany).toHaveBeenCalledTimes(2);
    const dueQuery = progressFindMany.mock.calls[0][0];
    expect(dueQuery.where.word.reviewAttempts).toEqual({
      none: { userId: 7, studySessionId: 12 },
    });
    expect(dueQuery.where).not.toHaveProperty('reviewAttempts');
    expect(progressFindMany).toHaveBeenLastCalledWith(
      expect.objectContaining({
        orderBy: [{ lastReviewAt: 'asc' }, { wordId: 'asc' }],
      }),
    );
  });
});
