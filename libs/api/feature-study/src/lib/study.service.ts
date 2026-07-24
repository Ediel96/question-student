import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@language-learning-platform/api-database';

function startOfUtcDay(date: Date): Date {
  return new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()),
  );
}

function availableCefrLevels(currentLevel: string) {
  const orderedLevels = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'] as const;
  const index = orderedLevels.indexOf(
    currentLevel as (typeof orderedLevels)[number],
  );
  return index < 0 ? [] : orderedLevels.slice(0, index + 1);
}

@Injectable()
export class StudyService {
  constructor(private readonly prisma: PrismaService) {}

  async startSession(userId: number, languageId: number) {
    return this.prisma.studySession.create({
      data: { userId, languageId, startedAt: new Date() },
    });
  }

  async finishSession(userId: number, sessionId: number) {
    const session = await this.prisma.studySession.findFirst({
      where: { id: sessionId, userId },
    });
    if (!session) {
      throw new NotFoundException({
        code: 'STUDY_SESSION_NOT_FOUND',
        message: 'Study session not found.',
      });
    }
    return this.prisma.studySession.update({
      where: { id: sessionId },
      data: { endedAt: new Date() },
    });
  }

  async today(userId: number, languageId: number) {
    const profile = await this.prisma.userLanguageProfile.findUnique({
      where: { userId_languageId: { userId, languageId } },
    });
    if (!profile) {
      throw new NotFoundException({
        code: 'LANGUAGE_PROFILE_NOT_FOUND',
        message: 'You are not studying this language.',
      });
    }

    const today = startOfUtcDay(new Date());
    const stat = await this.prisma.dailyLearningStat.findUnique({
      where: {
        userId_languageId_progressDate: {
          userId,
          languageId,
          progressDate: today,
        },
      },
    });

    const dueWords = await this.prisma.userWordProgress.findMany({
      where: {
        userId,
        word: {
          languageId,
          cefrLevel: { in: availableCefrLevels(profile.currentCefrLevel) },
        },
        OR: [{ nextReviewAt: null }, { nextReviewAt: { lte: new Date() } }],
      },
      include: { word: true },
      orderBy: { nextReviewAt: 'asc' },
      take: 20,
    });

    const newWordsStudiedToday = stat?.newWordsStudied ?? 0;
    const reviewsCompletedToday = stat?.wordsReviewed ?? 0;
    const newWordsRemaining = Math.max(
      profile.dailyNewWordLimit - newWordsStudiedToday,
      0,
    );
    const reviewsRemaining = Math.max(
      profile.dailyReviewLimit - reviewsCompletedToday,
      dueWords.length > 0 ? 1 : 0,
    );
    const estimatedMinutes = Math.ceil(
      (newWordsRemaining + Math.min(reviewsRemaining, dueWords.length)) * 0.75,
    );

    return {
      languageId,
      newWordsGoal: profile.dailyNewWordLimit,
      newWordsStudiedToday,
      reviewsGoal: profile.dailyReviewLimit,
      reviewsCompletedToday,
      wordsDueCount: dueWords.length,
      estimatedMinutesRemaining: estimatedMinutes,
      dueWords: dueWords.map((entry) => ({
        wordId: entry.wordId,
        word: entry.word.word,
        partOfSpeech: entry.word.partOfSpeech,
        learningStatus: entry.learningStatus,
        nextReviewAt: entry.nextReviewAt,
      })),
    };
  }

  /**
   * `wordId` lets the Word Detail screen's "Practice" button fetch a
   * question for one specific word directly (e.g. re-practicing an
   * already-mastered word), bypassing the due-priority queue used by the
   * automatic Study Today flow.
   */
  async nextQuestion(userId: number, languageId: number, wordId?: number) {
    const profile = await this.prisma.userLanguageProfile.findUnique({
      where: { userId_languageId: { userId, languageId } },
    });
    if (!profile) {
      throw new NotFoundException({
        code: 'LANGUAGE_PROFILE_NOT_FOUND',
        message: 'You are not studying this language.',
      });
    }

    if (wordId) {
      const accessibleWord = await this.prisma.word.findFirst({
        where: {
          id: wordId,
          languageId,
          cefrLevel: {
            in: availableCefrLevels(profile.currentCefrLevel),
          },
        },
        select: { id: true },
      });
      if (!accessibleWord) {
        throw new NotFoundException({
          code: 'WORD_NOT_AVAILABLE_AT_LEVEL',
          message: 'This word is not available at the current CEFR level.',
        });
      }
      return this.questionForWord([wordId]);
    }

    const dueProgressRows = await this.prisma.userWordProgress.findMany({
      where: {
        userId,
        word: {
          languageId,
          cefrLevel: { in: availableCefrLevels(profile.currentCefrLevel) },
        },
        OR: [{ nextReviewAt: null }, { nextReviewAt: { lte: new Date() } }],
      },
      orderBy: { nextReviewAt: 'asc' },
      take: 20,
    });

    let candidateWordIds = dueProgressRows.map((row) => row.wordId);

    if (candidateWordIds.length === 0) {
      const today = startOfUtcDay(new Date());
      const stat = await this.prisma.dailyLearningStat.findUnique({
        where: {
          userId_languageId_progressDate: {
            userId,
            languageId,
            progressDate: today,
          },
        },
      });
      const newWordsStudiedToday = stat?.newWordsStudied ?? 0;
      if (newWordsStudiedToday >= profile.dailyNewWordLimit) {
        return null;
      }

      const freshWords = await this.prisma.word.findMany({
        where: {
          languageId,
          cefrLevel: { in: availableCefrLevels(profile.currentCefrLevel) },
          progress: { none: { userId } },
        },
        orderBy: [{ frequencyRank: 'asc' }, { id: 'asc' }],
        take: 20,
      });
      candidateWordIds = freshWords.map((word) => word.id);
    }

    if (candidateWordIds.length === 0) {
      return null;
    }

    // Not every seeded word necessarily has an authored question yet; try
    // each due/fresh candidate in order until one has an active question.
    return this.questionForWord(candidateWordIds);
  }

  private async questionForWord(candidateWordIds: number[]) {
    const question = await this.prisma.question.findFirst({
      where: { wordId: { in: candidateWordIds }, isActive: true },
      orderBy: { wordId: 'asc' },
      include: {
        options: { orderBy: { displayOrder: 'asc' } },
        word: true,
        exerciseType: true,
      },
    });

    if (!question) {
      return null;
    }

    return {
      questionId: question.id,
      wordId: question.wordId,
      word: question.word.word,
      exerciseCode: question.exerciseType.exerciseCode,
      questionText: question.questionText,
      audioUrl: question.audioUrl,
      options: question.options.map((option) => ({
        id: option.id,
        text: option.optionText,
      })),
    };
  }
}
