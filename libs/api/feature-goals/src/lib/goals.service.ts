import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '@language-learning-platform/api-database';
import { accessibleTargetCefrLevels } from '@language-learning-platform/shared-constants';
import { CreateGoalDto } from './dto/create-goal.dto';
import { QueryGoalCatalogDto } from './dto/query-goal-catalog.dto';
import { UpdateGoalDto } from './dto/update-goal.dto';

const GOAL_INCLUDE = {
  language: true,
  words: { include: { word: true }, orderBy: { displayOrder: 'asc' as const } },
  exerciseTypes: { include: { exerciseType: true } },
  questions: {
    include: {
      question: { include: { word: true, exerciseType: true } },
    },
  },
} as const;

@Injectable()
export class GoalsService {
  constructor(private readonly prisma: PrismaService) {}

  async findMany(userId: number, languageId?: number) {
    return this.prisma.learningGoal.findMany({
      where: { userId, ...(languageId ? { languageId } : {}) },
      include: GOAL_INCLUDE,
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOne(userId: number, id: number) {
    const goal = await this.prisma.learningGoal.findFirst({
      where: { id, userId },
      include: GOAL_INCLUDE,
    });
    if (!goal) {
      throw new NotFoundException({
        code: 'GOAL_NOT_FOUND',
        message: 'Goal not found.',
      });
    }
    return goal;
  }

  async catalog(userId: number, query: QueryGoalCatalogDto) {
    const profile = await this.getProfile(userId, query.languageId);
    const cefrLevel = accessibleTargetCefrLevels(profile.currentCefrLevel).at(
      -1,
    );
    if (!cefrLevel) {
      return {
        languageId: query.languageId,
        languageName: profile.language.languageName,
        cefrLevel: profile.currentCefrLevel,
        words: [],
        exerciseTypes: [],
        meta: { page: query.page, pageSize: query.pageSize, total: 0 },
      };
    }

    const wordWhere = {
      languageId: query.languageId,
      cefrLevel,
      ...(query.search ? { word: { contains: query.search } } : {}),
      questions: { some: { isActive: true } },
    };
    const [total, words, exerciseTypes] = await Promise.all([
      this.prisma.word.count({ where: wordWhere }),
      this.prisma.word.findMany({
        where: wordWhere,
        orderBy: [{ frequencyRank: 'asc' }, { word: 'asc' }],
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
        select: {
          id: true,
          word: true,
          partOfSpeech: true,
          pronunciation: true,
          questions: {
            where: { isActive: true },
            orderBy: { id: 'asc' },
            select: {
              id: true,
              questionText: true,
              difficulty: true,
              exerciseType: {
                select: {
                  id: true,
                  exerciseCode: true,
                  exerciseName: true,
                },
              },
            },
          },
        },
      }),
      this.prisma.exerciseType.findMany({
        where: {
          isActive: true,
          questions: {
            some: {
              isActive: true,
              word: { languageId: query.languageId, cefrLevel },
            },
          },
        },
        orderBy: { exerciseName: 'asc' },
      }),
    ]);

    return {
      languageId: query.languageId,
      languageName: profile.language.languageName,
      cefrLevel,
      words,
      exerciseTypes,
      meta: { page: query.page, pageSize: query.pageSize, total },
    };
  }

  async create(userId: number, dto: CreateGoalDto) {
    this.assertDateOrder(dto.startDate, dto.targetDate);
    this.assertFrequency(dto.studyFrequency, dto.studyDays);
    if (dto.targetWordCount > dto.wordIds.length) {
      throw new BadRequestException({
        code: 'TARGET_EXCEEDS_SELECTED_WORDS',
        message: 'targetWordCount cannot exceed the selected words.',
      });
    }
    const profile = await this.getProfile(userId, dto.languageId);
    const cefrLevel = accessibleTargetCefrLevels(profile.currentCefrLevel).at(
      -1,
    );
    if (!cefrLevel) this.throwNoCurrentLevel();
    await this.validateSelections(dto, cefrLevel);

    return this.prisma.learningGoal.create({
      data: {
        userId,
        languageId: dto.languageId,
        goalName: dto.goalName,
        targetWordCount: dto.targetWordCount,
        startDate: new Date(dto.startDate),
        targetDate: new Date(dto.targetDate),
        dailyNewWordTarget: dto.dailyNewWordTarget,
        dailyReviewTarget: dto.dailyReviewTarget ?? 30,
        cefrLevel,
        studyFrequency: dto.studyFrequency,
        studyDays: dto.studyDays,
        targetCefrLevel: dto.targetCefrLevel,
        notes: dto.notes,
        words: {
          create: dto.wordIds.map((wordId, displayOrder) => ({
            wordId,
            displayOrder,
          })),
        },
        exerciseTypes: dto.exerciseTypeIds?.length
          ? {
              create: dto.exerciseTypeIds.map((exerciseTypeId) => ({
                exerciseTypeId,
              })),
            }
          : undefined,
        questions: dto.questionIds?.length
          ? {
              create: dto.questionIds.map((questionId) => ({ questionId })),
            }
          : undefined,
      },
      include: GOAL_INCLUDE,
    });
  }

  async update(userId: number, id: number, dto: UpdateGoalDto) {
    const existing = await this.findOne(userId, id);

    const startDate = dto.startDate
      ? new Date(dto.startDate)
      : existing.startDate;
    const targetDate = dto.targetDate
      ? new Date(dto.targetDate)
      : existing.targetDate;
    this.assertDateOrder(startDate.toISOString(), targetDate.toISOString());

    return this.prisma.learningGoal.update({
      where: { id },
      data: {
        goalName: dto.goalName,
        targetWordCount: dto.targetWordCount,
        startDate: dto.startDate ? startDate : undefined,
        targetDate: dto.targetDate ? targetDate : undefined,
        dailyNewWordTarget: dto.dailyNewWordTarget,
        dailyReviewTarget: dto.dailyReviewTarget,
        targetCefrLevel: dto.targetCefrLevel,
        notes: dto.notes,
        status: dto.status,
        completedAt: dto.status === 'completed' ? new Date() : undefined,
      },
      include: GOAL_INCLUDE,
    });
  }

  private async validateSelections(
    dto: CreateGoalDto,
    cefrLevel: 'A1' | 'A2' | 'B1' | 'B2' | 'C1' | 'C2',
  ): Promise<void> {
    const words = await this.prisma.word.findMany({
      where: {
        id: { in: dto.wordIds },
        languageId: dto.languageId,
        cefrLevel,
        questions: { some: { isActive: true } },
      },
      select: { id: true },
    });
    if (words.length !== dto.wordIds.length) {
      throw new BadRequestException({
        code: 'INVALID_GOAL_WORDS',
        message:
          'Every selected word must be available at the current CEFR level and have an active question.',
      });
    }

    const questionIds = dto.questionIds ?? [];
    if (questionIds.length > 0) {
      const questionCount = await this.prisma.question.count({
        where: {
          id: { in: questionIds },
          wordId: { in: dto.wordIds },
          isActive: true,
        },
      });
      if (questionCount !== questionIds.length) {
        throw new BadRequestException({
          code: 'INVALID_GOAL_QUESTIONS',
          message: 'Every question must belong to a selected word.',
        });
      }
    }

    const exerciseTypeIds = dto.exerciseTypeIds ?? [];
    if (exerciseTypeIds.length > 0) {
      const exerciseTypeCount = await this.prisma.exerciseType.count({
        where: {
          id: { in: exerciseTypeIds },
          isActive: true,
          questions: {
            some: { wordId: { in: dto.wordIds }, isActive: true },
          },
        },
      });
      if (exerciseTypeCount !== exerciseTypeIds.length) {
        throw new BadRequestException({
          code: 'INVALID_GOAL_EXERCISE_TYPES',
          message:
            'Every exercise type must have an active question for a selected word.',
        });
      }
    }

    if (questionIds.length === 0 && exerciseTypeIds.length === 0) {
      throw new BadRequestException({
        code: 'GOAL_PRACTICE_SELECTION_REQUIRED',
        message: 'Select at least one exercise type or specific question.',
      });
    }
  }

  private async getProfile(userId: number, languageId: number) {
    const profile = await this.prisma.userLanguageProfile.findUnique({
      where: { userId_languageId: { userId, languageId } },
      include: { language: true },
    });
    if (!profile?.isActive) {
      throw new NotFoundException({
        code: 'LANGUAGE_PROFILE_NOT_FOUND',
        message: 'You are not studying this language.',
      });
    }
    return profile;
  }

  private assertFrequency(
    frequency: CreateGoalDto['studyFrequency'],
    studyDays?: number[],
  ): void {
    if (frequency === 'custom' && (!studyDays || studyDays.length === 0)) {
      throw new BadRequestException({
        code: 'CUSTOM_STUDY_DAYS_REQUIRED',
        message: 'Select at least one study day for a custom frequency.',
      });
    }
  }

  private throwNoCurrentLevel(): never {
    throw new BadRequestException({
      code: 'CURRENT_LEVEL_REQUIRED',
      message: 'A current CEFR level is required to create a goal.',
    });
  }

  async remove(userId: number, id: number): Promise<void> {
    await this.findOne(userId, id);
    await this.prisma.learningGoal.delete({ where: { id } });
  }

  private assertDateOrder(startDate: string, targetDate: string): void {
    if (new Date(targetDate) < new Date(startDate)) {
      throw new BadRequestException({
        code: 'INVALID_GOAL_DATES',
        message: 'targetDate must be on or after startDate.',
      });
    }
  }
}
