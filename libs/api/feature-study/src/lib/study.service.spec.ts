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
});
