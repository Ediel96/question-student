import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService, Prisma } from '@language-learning-platform/api-database';
import { paginate, skipFor, type PaginatedResult } from '@language-learning-platform/api-common';
import { CreateWordDto } from './dto/create-word.dto';
import { QueryWordsDto } from './dto/query-words.dto';
import { UpdateWordDto } from './dto/update-word.dto';

@Injectable()
export class WordsService {
  constructor(private readonly prisma: PrismaService) {}

  async findMany(userId: number, query: QueryWordsDto): Promise<PaginatedResult<unknown>> {
    const where: Prisma.WordWhereInput = {};

    if (query.languageId) where.languageId = query.languageId;
    if (query.cefrLevel) where.cefrLevel = query.cefrLevel;
    if (query.categoryId) where.categories = { some: { categoryId: query.categoryId } };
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

  async findOne(userId: number, wordId: number) {
    const word = await this.prisma.word.findUnique({
      where: { id: wordId },
      include: {
        translations: true,
        examples: true,
        categories: { include: { category: true } },
        progress: { where: { userId }, take: 1 },
      },
    });
    if (!word) {
      throw new NotFoundException({ code: 'WORD_NOT_FOUND', message: 'Word not found.' });
    }
    return word;
  }

  async history(userId: number, wordId: number) {
    await this.findOne(userId, wordId);
    return this.prisma.wordStatusHistory.findMany({
      where: { userId, wordId },
      orderBy: { changedAt: 'asc' },
    });
  }

  async create(dto: CreateWordDto) {
    const { categoryIds, ...data } = dto;
    return this.prisma.word.create({
      data: {
        ...data,
        categories: categoryIds
          ? { create: categoryIds.map((categoryId) => ({ categoryId })) }
          : undefined,
      },
      include: { categories: { include: { category: true } } },
    });
  }

  async update(wordId: number, dto: UpdateWordDto) {
    await this.assertExists(wordId);
    const { categoryIds, ...data } = dto;

    return this.prisma.$transaction(async (tx) => {
      if (categoryIds) {
        await tx.wordCategory.deleteMany({ where: { wordId } });
        await tx.wordCategory.createMany({
          data: categoryIds.map((categoryId) => ({ wordId, categoryId })),
        });
      }
      return tx.word.update({
        where: { id: wordId },
        data,
        include: { categories: { include: { category: true } } },
      });
    });
  }

  async remove(wordId: number): Promise<void> {
    await this.assertExists(wordId);
    await this.prisma.word.delete({ where: { id: wordId } });
  }

  private async assertExists(wordId: number): Promise<void> {
    const exists = await this.prisma.word.findUnique({ where: { id: wordId }, select: { id: true } });
    if (!exists) {
      throw new NotFoundException({ code: 'WORD_NOT_FOUND', message: 'Word not found.' });
    }
  }
}
