import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@language-learning-platform/api-database';
import { CreateGoalDto } from './dto/create-goal.dto';
import { UpdateGoalDto } from './dto/update-goal.dto';

@Injectable()
export class GoalsService {
  constructor(private readonly prisma: PrismaService) {}

  async findMany(userId: number, languageId?: number) {
    return this.prisma.learningGoal.findMany({
      where: { userId, ...(languageId ? { languageId } : {}) },
      include: { language: true },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOne(userId: number, id: number) {
    const goal = await this.prisma.learningGoal.findFirst({
      where: { id, userId },
      include: { language: true },
    });
    if (!goal) {
      throw new NotFoundException({ code: 'GOAL_NOT_FOUND', message: 'Goal not found.' });
    }
    return goal;
  }

  async create(userId: number, dto: CreateGoalDto) {
    this.assertDateOrder(dto.startDate, dto.targetDate);

    const language = await this.prisma.language.findUnique({ where: { id: dto.languageId } });
    if (!language) {
      throw new NotFoundException({ code: 'LANGUAGE_NOT_FOUND', message: 'Language not found.' });
    }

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
        targetCefrLevel: dto.targetCefrLevel,
        notes: dto.notes,
      },
      include: { language: true },
    });
  }

  async update(userId: number, id: number, dto: UpdateGoalDto) {
    const existing = await this.findOne(userId, id);

    const startDate = dto.startDate ? new Date(dto.startDate) : existing.startDate;
    const targetDate = dto.targetDate ? new Date(dto.targetDate) : existing.targetDate;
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
      include: { language: true },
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
