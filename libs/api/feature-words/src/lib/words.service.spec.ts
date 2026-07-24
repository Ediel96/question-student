import { PrismaService } from '@language-learning-platform/api-database';
import { WordsService } from './words.service';

describe('WordsService CEFR access', () => {
  it('limits students to active languages and their current CEFR level', async () => {
    const count = jest.fn().mockResolvedValue(1);
    const findMany = jest.fn().mockResolvedValue([]);
    const prisma = {
      userLanguageProfile: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ languageId: 2, currentCefrLevel: 'B1' }]),
      },
      word: { count, findMany },
      $transaction: jest
        .fn()
        .mockImplementation(async (operations: Promise<unknown>[]) =>
          Promise.all(operations),
        ),
    } as unknown as PrismaService;
    const service = new WordsService(prisma);

    await service.findMany(
      { id: 7, email: 'student@example.com', role: 'STUDENT' },
      { languageId: 2, page: 1, pageSize: 20 },
    );

    expect(count).toHaveBeenCalledWith({
      where: {
        languageId: 2,
        AND: [
          {
            OR: [
              {
                languageId: 2,
                cefrLevel: { in: ['A1', 'A2', 'B1'] },
              },
            ],
          },
        ],
      },
    });
  });
});
