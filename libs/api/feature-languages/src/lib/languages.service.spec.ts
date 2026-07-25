import { PrismaService } from '@language-learning-platform/api-database';
import { LanguagesService } from './languages.service';

describe('LanguagesService', () => {
  it('always creates a first language profile at A1', async () => {
    const create = jest.fn().mockResolvedValue({
      userId: 7,
      languageId: 2,
      currentCefrLevel: 'A1',
    });
    const prisma = {
      language: {
        findUnique: jest.fn().mockResolvedValue({ id: 2, isActive: true }),
      },
      userLanguageProfile: {
        findUnique: jest.fn().mockResolvedValue(null),
        create,
      },
    } as unknown as PrismaService;
    const service = new LanguagesService(prisma);

    const result = await service.addUserLanguage(7, {
      languageId: 2,
      targetCefrLevel: 'B2',
    });

    expect(create).toHaveBeenCalledWith({
      data: {
        userId: 7,
        languageId: 2,
        currentCefrLevel: 'A1',
        targetCefrLevel: 'B2',
        dailyNewWordLimit: 10,
        dailyReviewLimit: 30,
      },
      include: { language: true },
    });
    expect(result.currentCefrLevel).toBe('A1');
  });
});
