import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@language-learning-platform/api-database';
import {
  LEARNING_STATUSES,
  accessibleTargetCefrLevels,
  type LearningStatus,
} from '@language-learning-platform/shared-constants';

const RECOGNIZED_OR_BETTER: LearningStatus[] = [
  'recognized',
  'understood',
  'recalled',
  'used',
  'mastered',
];
const UNDERSTOOD_OR_BETTER: LearningStatus[] = [
  'understood',
  'recalled',
  'used',
  'mastered',
];

@Injectable()
export class ProgressService {
  constructor(private readonly prisma: PrismaService) {}

  /** Mirrors v_user_language_dashboard (database/original-schema). */
  async dashboard(userId: number, languageId: number) {
    const profile = await this.prisma.userLanguageProfile.findUnique({
      where: { userId_languageId: { userId, languageId } },
      include: { language: true },
    });
    if (!profile) {
      throw new NotFoundException({
        code: 'LANGUAGE_PROFILE_NOT_FOUND',
        message: 'You are not studying this language.',
      });
    }

    const currentLevel = accessibleTargetCefrLevels(
      profile.currentCefrLevel,
    ).at(-1);
    const wordScope = {
      languageId,
      ...(currentLevel ? { cefrLevel: currentLevel } : { id: -1 }),
    };
    const [statusCounts, reviewsDue, sums] = await Promise.all([
      this.prisma.userWordProgress.groupBy({
        by: ['learningStatus'],
        where: { userId, word: wordScope },
        _count: { _all: true },
      }),
      this.prisma.userWordProgress.count({
        where: {
          userId,
          word: wordScope,
          OR: [{ nextReviewAt: null }, { nextReviewAt: { lte: new Date() } }],
        },
      }),
      this.prisma.userWordProgress.aggregate({
        where: { userId, word: wordScope },
        _sum: { totalReviews: true, correctReviews: true },
      }),
    ]);

    const countByStatus = new Map(
      statusCounts.map((row) => [row.learningStatus, row._count._all]),
    );
    const totalWordsStarted = statusCounts.reduce(
      (sum, row) => sum + row._count._all,
      0,
    );
    const wordsRecognizedOrBetter = RECOGNIZED_OR_BETTER.reduce(
      (sum, s) => sum + (countByStatus.get(s) ?? 0),
      0,
    );
    const wordsUnderstoodOrBetter = UNDERSTOOD_OR_BETTER.reduce(
      (sum, s) => sum + (countByStatus.get(s) ?? 0),
      0,
    );
    const masteredWords = countByStatus.get('mastered') ?? 0;
    const totalReviews = sums._sum.totalReviews ?? 0;
    const correctReviews = sums._sum.correctReviews ?? 0;

    return {
      languageId,
      languageName: profile.language.languageName,
      currentCefrLevel: profile.currentCefrLevel,
      targetCefrLevel: profile.targetCefrLevel,
      totalWordsStarted,
      wordsRecognizedOrBetter,
      wordsUnderstoodOrBetter,
      masteredWords,
      reviewsDue,
      totalReviews,
      correctReviews,
      accuracyPercentage:
        totalReviews > 0
          ? Math.round((correctReviews / totalReviews) * 10000) / 100
          : null,
      totalStudyMinutes: profile.totalStudyMinutes,
      currentStudyStreak: profile.currentStudyStreak,
      longestStudyStreak: profile.longestStudyStreak,
    };
  }

  /** Mirrors v_learning_timeline. */
  async timeline(userId: number, languageId: number) {
    const rows = await this.prisma.dailyLearningStat.findMany({
      where: { userId, languageId },
      orderBy: { progressDate: 'asc' },
    });

    let cumulativeNewWords = 0;
    let cumulativeMasteredWords = 0;
    return rows.map((row) => {
      cumulativeNewWords += row.newWordsStudied;
      cumulativeMasteredWords += row.wordsMastered;
      return {
        progressDate: row.progressDate,
        newWordsStudied: row.newWordsStudied,
        wordsReviewed: row.wordsReviewed,
        wordsMastered: row.wordsMastered,
        correctAnswers: row.correctAnswers,
        incorrectAnswers: row.incorrectAnswers,
        studyMinutes: row.studyMinutes,
        cumulativeNewWords,
        cumulativeMasteredWords,
      };
    });
  }

  async statusDistribution(userId: number, languageId: number) {
    const statusCounts = await this.prisma.userWordProgress.groupBy({
      by: ['learningStatus'],
      where: { userId, word: { languageId } },
      _count: { _all: true },
    });
    const countByStatus = new Map(
      statusCounts.map((row) => [row.learningStatus, row._count._all]),
    );
    return LEARNING_STATUSES.map((status) => ({
      status,
      count: countByStatus.get(status) ?? 0,
    }));
  }

  async exerciseAccuracy(userId: number, languageId: number) {
    const attempts = await this.prisma.reviewAttempt.findMany({
      where: { userId, word: { languageId } },
      select: {
        result: true,
        question: {
          select: {
            exerciseType: {
              select: { exerciseCode: true, exerciseName: true },
            },
          },
        },
      },
    });

    const byExercise = new Map<
      string,
      { exerciseName: string; total: number; correct: number }
    >();
    for (const attempt of attempts) {
      const exerciseType = attempt.question?.exerciseType;
      if (!exerciseType) continue;
      const bucket = byExercise.get(exerciseType.exerciseCode) ?? {
        exerciseName: exerciseType.exerciseName,
        total: 0,
        correct: 0,
      };
      bucket.total += 1;
      if (attempt.result === 'correct') bucket.correct += 1;
      byExercise.set(exerciseType.exerciseCode, bucket);
    }

    return Array.from(byExercise.entries()).map(([exerciseCode, bucket]) => ({
      exerciseCode,
      exerciseName: bucket.exerciseName,
      totalAttempts: bucket.total,
      accuracyPercentage:
        bucket.total > 0
          ? Math.round((bucket.correct / bucket.total) * 10000) / 100
          : 0,
    }));
  }

  /** Mirrors v_word_learning_history. */
  async wordHistory(userId: number, wordId: number) {
    const word = await this.prisma.word.findUnique({ where: { id: wordId } });
    if (!word) {
      throw new NotFoundException({
        code: 'WORD_NOT_FOUND',
        message: 'Word not found.',
      });
    }

    return this.prisma.reviewAttempt.findMany({
      where: { userId, wordId },
      include: { question: { include: { exerciseType: true } } },
      orderBy: { reviewedAt: 'asc' },
    });
  }
}
