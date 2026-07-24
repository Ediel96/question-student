import { Injectable, NotFoundException } from '@nestjs/common';
import {
  PrismaService,
  Prisma,
} from '@language-learning-platform/api-database';
import {
  paginate,
  skipFor,
  type PaginatedResult,
} from '@language-learning-platform/api-common';
import type { AuthenticatedUser } from '@language-learning-platform/api-auth';
import { accessibleTargetCefrLevels } from '@language-learning-platform/shared-constants';
import { CreateWordDto } from './dto/create-word.dto';
import { QueryWordsDto } from './dto/query-words.dto';
import { UpdateWordDto } from './dto/update-word.dto';

@Injectable()
export class WordsService {
  constructor(private readonly prisma: PrismaService) {}

  async findMany(
    user: AuthenticatedUser,
    query: QueryWordsDto,
  ): Promise<PaginatedResult<unknown>> {
    const where: Prisma.WordWhereInput = {};
    const userId = user.id;

    if (query.languageId) where.languageId = query.languageId;
    if (query.cefrLevel) where.cefrLevel = query.cefrLevel;
    if (query.categoryId)
      where.categories = { some: { categoryId: query.categoryId } };
    if (query.search) where.word = { contains: query.search };

    if (query.status === 'new') {
      where.progress = { none: { userId } };
    } else if (query.status) {
      where.progress = { some: { userId, learningStatus: query.status } };
    }

    if (query.dueForReview) {
      where.progress = {
        some: {
          userId,
          OR: [{ nextReviewAt: null }, { nextReviewAt: { lte: new Date() } }],
        },
      };
    }

    if (user.role === 'STUDENT') {
      where.AND = [await this.studentWordScope(user.id)];
    }

    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 20;

    const [total, words] = await this.prisma.$transaction([
      this.prisma.word.count({ where }),
      this.prisma.word.findMany({
        where,
        skip: skipFor(page, pageSize),
        take: pageSize,
        orderBy: { word: 'asc' },
        include: {
          translations: { where: { isPrimary: true }, take: 1 },
          categories: { include: { category: true } },
          progress: { where: { userId }, take: 1 },
        },
      }),
    ]);

    return paginate(words, total, page, pageSize);
  }

  async findOne(user: AuthenticatedUser, wordId: number) {
    const word = await this.prisma.word.findFirst({
      where: {
        id: wordId,
        ...(user.role === 'STUDENT'
          ? { AND: [await this.studentWordScope(user.id)] }
          : {}),
      },
      include: {
        translations: true,
        examples: true,
        categories: { include: { category: true } },
        progress: { where: { userId: user.id }, take: 1 },
      },
    });
    if (!word) {
      throw new NotFoundException({
        code: 'WORD_NOT_FOUND',
        message: 'Word not found.',
      });
    }
    return word;
  }

  async history(user: AuthenticatedUser, wordId: number) {
    await this.findOne(user, wordId);
    return this.prisma.wordStatusHistory.findMany({
      where: { userId: user.id, wordId },
      orderBy: { changedAt: 'asc' },
    });
  }

  async progress(user: AuthenticatedUser, wordId: number) {
    await this.findOne(user, wordId);
    const progress = await this.prisma.userWordProgress.findUnique({
      where: { userId_wordId: { userId: user.id, wordId } },
      select: {
        learningStatus: true,
        totalReviews: true,
        correctReviews: true,
        incorrectReviews: true,
        nextReviewAt: true,
        lastReviewAt: true,
      },
    });
    return {
      wordId,
      progress: progress
        ? {
            ...progress,
            accuracy:
              progress.totalReviews === 0
                ? 0
                : (progress.correctReviews / progress.totalReviews) * 100,
          }
        : null,
    };
  }

  async create(actorId: number, dto: CreateWordDto) {
    const { categoryIds, ...data } = dto;
    return this.prisma.$transaction(async (tx) => {
      const word = await tx.word.create({
        data: {
          ...data,
          categories: categoryIds
            ? { create: categoryIds.map((categoryId) => ({ categoryId })) }
            : undefined,
        },
        include: { categories: { include: { category: true } } },
      });
      await tx.auditLog.create({
        data: {
          actorUserId: actorId,
          action: 'WORD_CREATED',
          entityType: 'Word',
          entityId: String(word.id),
          changes: {
            word: word.word,
            partOfSpeech: word.partOfSpeech,
            cefrLevel: word.cefrLevel,
          },
        },
      });
      return word;
    });
  }

  async update(actorId: number, wordId: number, dto: UpdateWordDto) {
    await this.assertExists(wordId);
    const { categoryIds, ...data } = dto;

    return this.prisma.$transaction(async (tx) => {
      if (categoryIds) {
        await tx.wordCategory.deleteMany({ where: { wordId } });
        await tx.wordCategory.createMany({
          data: categoryIds.map((categoryId) => ({ wordId, categoryId })),
        });
      }
      const word = await tx.word.update({
        where: { id: wordId },
        data,
        include: { categories: { include: { category: true } } },
      });
      await tx.auditLog.create({
        data: {
          actorUserId: actorId,
          action: 'WORD_UPDATED',
          entityType: 'Word',
          entityId: String(wordId),
          changes: {
            fields: Object.keys(dto),
          },
        },
      });
      return word;
    });
  }

  async remove(actorId: number, wordId: number): Promise<void> {
    await this.assertExists(wordId);
    await this.prisma.$transaction(async (tx) => {
      const word = await tx.word.delete({ where: { id: wordId } });
      await tx.auditLog.create({
        data: {
          actorUserId: actorId,
          action: 'WORD_DELETED',
          entityType: 'Word',
          entityId: String(wordId),
          changes: {
            word: word.word,
            partOfSpeech: word.partOfSpeech,
          },
        },
      });
    });
  }

  private async assertExists(wordId: number): Promise<void> {
    const exists = await this.prisma.word.findUnique({
      where: { id: wordId },
      select: { id: true },
    });
    if (!exists) {
      throw new NotFoundException({
        code: 'WORD_NOT_FOUND',
        message: 'Word not found.',
      });
    }
  }

  private async studentWordScope(
    userId: number,
  ): Promise<Prisma.WordWhereInput> {
    const profiles = await this.prisma.userLanguageProfile.findMany({
      where: { userId, isActive: true },
      select: { languageId: true, currentCefrLevel: true },
    });
    return {
      OR: profiles.flatMap((profile) => {
        const levels = accessibleTargetCefrLevels(profile.currentCefrLevel);
        return levels.length === 0
          ? []
          : [
              {
                languageId: profile.languageId,
                cefrLevel: { in: levels },
              },
            ];
      }),
    };
  }
}
