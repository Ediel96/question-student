import { PrismaService } from '@language-learning-platform/api-database';
import { ReviewService } from './review.service';

describe('ReviewService feedback', () => {
  it('returns the explanation only with the evaluated review result', async () => {
    const transactionClient = {
      word: {
        findUnique: jest
          .fn()
          .mockResolvedValue({ id: 1, languageId: 2, cefrLevel: 'A1' }),
      },
      userLanguageProfile: {
        findUnique: jest.fn().mockResolvedValue({
          isActive: true,
          lastActivityAt: null,
          currentStudyStreak: 0,
          longestStudyStreak: 0,
          currentCefrLevel: 'A1',
        }),
        update: jest.fn().mockResolvedValue({}),
      },
      question: {
        findFirst: jest.fn().mockResolvedValue({
          correctAnswer: 'hello',
          acceptedAnswers: ['hello'],
          answerEvaluationStrategy: 'case_insensitive',
          explanation: 'La palabra en inglés es Â«helloÂ».',
        }),
      },
      userWordProgress: {
        upsert: jest.fn().mockResolvedValue({}),
        update: jest.fn().mockResolvedValue({}),
      },
      $queryRaw: jest.fn().mockResolvedValue([
        {
          id: 1,
          learning_status: 'new',
          total_reviews: 0,
          correct_reviews: 0,
          incorrect_reviews: 0,
          current_correct_streak: 0,
          longest_correct_streak: 0,
          first_studied_at: null,
          mastered_at: null,
        },
      ]),
      reviewAttempt: { create: jest.fn().mockResolvedValue({}) },
      wordStatusHistory: { create: jest.fn().mockResolvedValue({}) },
      dailyLearningStat: { upsert: jest.fn().mockResolvedValue({}) },
    };
    const prisma = {
      $transaction: jest
        .fn()
        .mockImplementation(
          async (
            operation: (tx: typeof transactionClient) => Promise<unknown>,
          ) => operation(transactionClient),
        ),
    } as unknown as PrismaService;
    const service = new ReviewService(prisma);

    const result = await service.recordAttempt(7, {
      wordId: 1,
      questionId: 10,
      userAnswer: 'HELLO',
      recallLevel: 4,
    });

    expect(result.result).toBe('correct');
    expect(result.correctAnswer).toBe('hello');
    expect(result.explanation).toBe('La palabra en inglés es «hello».');
    expect(transactionClient.question.findFirst).toHaveBeenCalledWith({
      where: { id: 10, wordId: 1, isActive: true },
    });
  });

  it('rejects reviews for words above the student current CEFR level', async () => {
    const transactionClient = {
      word: {
        findUnique: jest
          .fn()
          .mockResolvedValue({ id: 9, languageId: 2, cefrLevel: 'B2' }),
      },
      userLanguageProfile: {
        findUnique: jest.fn().mockResolvedValue({
          isActive: true,
          currentCefrLevel: 'A2',
        }),
      },
    };
    const prisma = {
      $transaction: jest
        .fn()
        .mockImplementation(
          async (
            operation: (tx: typeof transactionClient) => Promise<unknown>,
          ) => operation(transactionClient),
        ),
    } as unknown as PrismaService;
    const service = new ReviewService(prisma);

    await expect(
      service.recordAttempt(7, {
        wordId: 9,
        userAnswer: 'answer',
        recallLevel: 4,
      }),
    ).rejects.toMatchObject({
      response: { code: 'WORD_NOT_AVAILABLE_AT_LEVEL' },
      status: 403,
    });
  });
});
