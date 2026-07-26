import { PrismaService } from '@language-learning-platform/api-database';
import { GoalsService } from './goals.service';

describe('GoalsService personalized vocabulary goals', () => {
  const request = {
    languageId: 2,
    goalName: 'A1 travel words',
    targetWordCount: 2,
    wordIds: [10, 11],
    exerciseTypeIds: [3],
    questionIds: [100],
    startDate: '2026-07-25',
    targetDate: '2026-09-01',
    dailyNewWordTarget: 5,
    dailyReviewTarget: 20,
    studyFrequency: 'weekdays' as const,
  };

  function setup(wordCount = 2) {
    const prisma = {
      userLanguageProfile: {
        findUnique: jest.fn().mockResolvedValue({
          isActive: true,
          currentCefrLevel: 'A1',
          language: { languageName: 'English' },
        }),
      },
      word: {
        findMany: jest.fn().mockResolvedValue(
          Array.from({ length: wordCount }, (_, index) => ({
            id: index + 10,
          })),
        ),
      },
      question: { count: jest.fn().mockResolvedValue(1) },
      exerciseType: { count: jest.fn().mockResolvedValue(1) },
      learningGoal: {
        create: jest.fn().mockResolvedValue({ id: 90, cefrLevel: 'A1' }),
      },
    } as unknown as PrismaService;
    return { prisma, service: new GoalsService(prisma) };
  }

  it('stores the current level and all selected practice relations', async () => {
    const { prisma, service } = setup();

    await service.create(7, request);

    expect(prisma.learningGoal.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          userId: 7,
          cefrLevel: 'A1',
          studyFrequency: 'weekdays',
          words: {
            create: [
              { wordId: 10, displayOrder: 0 },
              { wordId: 11, displayOrder: 1 },
            ],
          },
          exerciseTypes: { create: [{ exerciseTypeId: 3 }] },
          questions: { create: [{ questionId: 100 }] },
        }),
      }),
    );
  });

  it('rejects words outside the current exact CEFR level', async () => {
    const { service } = setup(1);

    await expect(service.create(7, request)).rejects.toMatchObject({
      response: { code: 'INVALID_GOAL_WORDS' },
      status: 400,
    });
  });

  it('requires study days for a custom frequency', async () => {
    const { service } = setup();

    await expect(
      service.create(7, { ...request, studyFrequency: 'custom' }),
    ).rejects.toMatchObject({
      response: { code: 'CUSTOM_STUDY_DAYS_REQUIRED' },
      status: 400,
    });
  });
});
