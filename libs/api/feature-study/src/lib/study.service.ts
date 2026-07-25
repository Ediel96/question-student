import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@language-learning-platform/api-database';
import { accessibleTargetCefrLevels } from '@language-learning-platform/shared-constants';

function startOfUtcDay(date: Date): Date {
  return new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()),
  );
}

function startOfNextUtcDay(date: Date): Date {
  const nextDay = startOfUtcDay(date);
  nextDay.setUTCDate(nextDay.getUTCDate() + 1);
  return nextDay;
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
    if (!currentLevel) {
      return this.emptyTodayPlan(
        languageId,
        profile.language.languageName,
        profile.currentCefrLevel,
        profile.dailyNewWordLimit,
        profile.dailyReviewLimit,
      );
    }

    const now = new Date();
    const today = startOfUtcDay(now);
    const tomorrow = startOfNextUtcDay(now);
    const wordScope = { languageId, cefrLevel: currentLevel };

    const [
      availableWords,
      statusCounts,
      attemptsToday,
      wordsDueCount,
      dueWords,
    ] = await Promise.all([
      this.prisma.word.count({ where: wordScope }),
      this.prisma.userWordProgress.groupBy({
        by: ['learningStatus'],
        where: { userId, word: wordScope },
        _count: { _all: true },
      }),
      this.prisma.reviewAttempt.findMany({
        where: {
          userId,
          reviewedAt: { gte: today, lt: tomorrow },
          word: wordScope,
        },
        select: {
          wordId: true,
          statusBefore: true,
          statusAfter: true,
        },
        orderBy: { reviewedAt: 'asc' },
      }),
      this.prisma.userWordProgress.count({
        where: {
          userId,
          word: wordScope,
          OR: [{ nextReviewAt: null }, { nextReviewAt: { lte: now } }],
        },
      }),
      this.prisma.userWordProgress.findMany({
        where: {
          userId,
          word: {
            ...wordScope,
            questions: { some: { isActive: true } },
          },
          OR: [{ nextReviewAt: null }, { nextReviewAt: { lte: now } }],
        },
        include: { word: true },
        orderBy: { nextReviewAt: 'asc' },
        take: profile.dailyReviewLimit,
      }),
    ]);

    const studiedWordIds = new Set(
      attemptsToday.map((attempt) => attempt.wordId),
    );
    const newWordIds = new Set(
      attemptsToday
        .filter((attempt) => attempt.statusBefore === 'new')
        .map((attempt) => attempt.wordId),
    );
    const learnedWordIds = new Set(
      attemptsToday
        .filter(
          (attempt) =>
            attempt.statusBefore === 'new' &&
            attempt.statusAfter !== 'new' &&
            attempt.statusAfter !== 'not_recognized',
        )
        .map((attempt) => attempt.wordId),
    );
    const advancedWordIds = new Set(
      attemptsToday
        .filter(
          (attempt) =>
            attempt.statusBefore !== null &&
            attempt.statusBefore !== attempt.statusAfter,
        )
        .map((attempt) => attempt.wordId),
    );
    const masteredTodayIds = new Set(
      attemptsToday
        .filter(
          (attempt) =>
            attempt.statusAfter === 'mastered' &&
            attempt.statusBefore !== 'mastered',
        )
        .map((attempt) => attempt.wordId),
    );
    const newWordsStudiedToday = newWordIds.size;
    const reviewsCompletedToday = attemptsToday.length;
    const newWordsRemaining = Math.max(
      profile.dailyNewWordLimit - newWordsStudiedToday,
      0,
    );
    const reviewsRemaining = Math.max(
      profile.dailyReviewLimit - reviewsCompletedToday,
      0,
    );
    const freshWords =
      newWordsRemaining > 0
        ? await this.prisma.word.findMany({
            where: {
              ...wordScope,
              questions: { some: { isActive: true } },
              progress: { none: { userId } },
            },
            orderBy: [{ frequencyRank: 'asc' }, { id: 'asc' }],
            take: newWordsRemaining,
          })
        : [];
    const scheduledReviewWords = dueWords.slice(0, reviewsRemaining);
    const scheduledWords = [
      ...scheduledReviewWords.map((entry) => ({
        wordId: entry.wordId,
        word: entry.word.word,
        partOfSpeech: entry.word.partOfSpeech,
        learningStatus: entry.learningStatus,
        nextReviewAt: entry.nextReviewAt,
        scheduleType: 'review' as const,
      })),
      ...freshWords.map((word) => ({
        wordId: word.id,
        word: word.word,
        partOfSpeech: word.partOfSpeech,
        learningStatus: 'new',
        nextReviewAt: null,
        scheduleType: 'new' as const,
      })),
    ];
    const estimatedMinutes = Math.ceil(scheduledWords.length * 0.75);
    const countByStatus = new Map(
      statusCounts.map((row) => [row.learningStatus, row._count._all]),
    );
    const wordsStarted = statusCounts.reduce(
      (total, row) => total + row._count._all,
      0,
    );
    const wordsMastered = countByStatus.get('mastered') ?? 0;

    return {
      languageId,
      languageName: profile.language.languageName,
      currentCefrLevel: currentLevel,
      levelProgress: {
        wordsAvailable: availableWords,
        wordsStarted,
        wordsInProgress: Math.max(wordsStarted - wordsMastered, 0),
        wordsMastered,
        percentage:
          availableWords === 0
            ? 0
            : Math.round((wordsStarted / availableWords) * 1000) / 10,
      },
      newWordsGoal: profile.dailyNewWordLimit,
      newWordsStudiedToday,
      reviewsGoal: profile.dailyReviewLimit,
      reviewsCompletedToday,
      wordsDueCount,
      wordsStudiedToday: studiedWordIds.size,
      wordsLearnedToday: learnedWordIds.size,
      wordsAdvancedToday: advancedWordIds.size,
      wordsMasteredToday: masteredTodayIds.size,
      estimatedMinutesRemaining: estimatedMinutes,
      scheduledWords,
    };
  }

  private emptyTodayPlan(
    languageId: number,
    languageName: string,
    currentCefrLevel: string,
    newWordsGoal: number,
    reviewsGoal: number,
  ) {
    return {
      languageId,
      languageName,
      currentCefrLevel,
      levelProgress: {
        wordsAvailable: 0,
        wordsStarted: 0,
        wordsInProgress: 0,
        wordsMastered: 0,
        percentage: 0,
      },
      newWordsGoal,
      newWordsStudiedToday: 0,
      reviewsGoal,
      reviewsCompletedToday: 0,
      wordsDueCount: 0,
      wordsStudiedToday: 0,
      wordsLearnedToday: 0,
      wordsAdvancedToday: 0,
      wordsMasteredToday: 0,
      estimatedMinutesRemaining: 0,
      scheduledWords: [],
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
    const currentLevel = accessibleTargetCefrLevels(
      profile.currentCefrLevel,
    ).at(-1);

    if (wordId) {
      const accessibleWord = await this.prisma.word.findFirst({
        where: {
          id: wordId,
          languageId,
          cefrLevel: {
            in: accessibleTargetCefrLevels(profile.currentCefrLevel),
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

    if (!currentLevel) return null;

    const dueProgressRows = await this.prisma.userWordProgress.findMany({
      where: {
        userId,
        word: {
          languageId,
          cefrLevel: currentLevel,
          questions: { some: { isActive: true } },
        },
        OR: [{ nextReviewAt: null }, { nextReviewAt: { lte: new Date() } }],
      },
      orderBy: { nextReviewAt: 'asc' },
      take: 20,
    });

    let candidateWordIds = dueProgressRows.map((row) => row.wordId);

    if (candidateWordIds.length === 0) {
      const today = startOfUtcDay(new Date());
      const tomorrow = startOfNextUtcDay(today);
      const newWordsStudied = await this.prisma.reviewAttempt.findMany({
        where: {
          userId,
          reviewedAt: { gte: today, lt: tomorrow },
          statusBefore: 'new',
          word: { languageId, cefrLevel: currentLevel },
        },
        distinct: ['wordId'],
        select: { wordId: true },
      });
      const newWordsStudiedToday = newWordsStudied.length;
      if (newWordsStudiedToday >= profile.dailyNewWordLimit) {
        return null;
      }

      const freshWords = await this.prisma.word.findMany({
        where: {
          languageId,
          cefrLevel: currentLevel,
          questions: { some: { isActive: true } },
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
