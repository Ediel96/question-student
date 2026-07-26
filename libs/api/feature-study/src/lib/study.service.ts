import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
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

interface ExerciseQuestion {
  id: number;
  wordId: number;
  questionLanguageId: number | null;
  questionText: string;
  correctAnswer: string | null;
  audioUrl: string | null;
  options: Array<{ id: number; optionText: string }>;
  word: {
    id: number;
    languageId: number;
    word: string;
    partOfSpeech: string;
    cefrLevel: string | null;
    language: { languageCode: string };
    translations: Array<{
      translationLanguageId: number;
      meaning: string;
      isPrimary: boolean;
    }>;
  };
  exerciseType: { exerciseCode: string };
}

type StudyMode = 'balanced' | 'new' | 'review';

@Injectable()
export class StudyService {
  constructor(private readonly prisma: PrismaService) {}

  async startSession(userId: number, languageId: number, goalId?: number) {
    if (goalId) {
      const goal = await this.prisma.learningGoal.findFirst({
        where: {
          id: goalId,
          userId,
          languageId,
          status: { in: ['planned', 'active', 'paused'] },
        },
        select: { id: true },
      });
      if (!goal) {
        throw new NotFoundException({
          code: 'GOAL_NOT_AVAILABLE',
          message: 'The selected goal is not available for this language.',
        });
      }
    }
    return this.prisma.studySession.create({
      data: { userId, languageId, goalId, startedAt: new Date() },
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

    const activeGoal = await this.prisma.learningGoal.findFirst({
      where: { userId, languageId, status: 'active' },
      orderBy: { createdAt: 'desc' },
      select: { dailyNewWordTarget: true, dailyReviewTarget: true },
    });
    const newWordsGoal =
      activeGoal?.dailyNewWordTarget ?? profile.dailyNewWordLimit;
    const reviewsGoal =
      activeGoal?.dailyReviewTarget ?? profile.dailyReviewLimit;
    const currentLevel = accessibleTargetCefrLevels(
      profile.currentCefrLevel,
    ).at(-1);
    if (!currentLevel) {
      return this.emptyTodayPlan(
        languageId,
        profile.language.languageName,
        profile.currentCefrLevel,
        newWordsGoal,
        reviewsGoal,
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
        take: Math.max(reviewsGoal, 5),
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
      newWordsGoal - newWordsStudiedToday,
      0,
    );
    const reviewsRemaining = Math.max(
      reviewsGoal - reviewsCompletedToday,
      0,
    );
    const freshWords = await this.prisma.word.findMany({
      where: {
        ...wordScope,
        questions: { some: { isActive: true } },
        progress: { none: { userId } },
      },
      orderBy: [{ frequencyRank: 'asc' }, { id: 'asc' }],
      take: Math.max(newWordsRemaining, 5),
    });
    const scheduledReviewWords = dueWords.slice(
      0,
      Math.max(reviewsRemaining, 5),
    );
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
      newWordsGoal,
      newWordsStudiedToday,
      reviewsGoal,
      reviewsCompletedToday,
      dailyGoalCompleted:
        newWordsStudiedToday >= newWordsGoal &&
        reviewsCompletedToday >= reviewsGoal,
      newWordsGoalCompleted: newWordsStudiedToday >= newWordsGoal,
      reviewsGoalCompleted: reviewsCompletedToday >= reviewsGoal,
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
      dailyGoalCompleted: false,
      newWordsGoalCompleted: false,
      reviewsGoalCompleted: false,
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
  async nextQuestion(
    userId: number,
    languageId: number,
    wordId?: number,
    goalId?: number,
    sessionId?: number,
    mode?: string,
  ) {
    const requestedMode = mode ?? 'balanced';
    if (!['balanced', 'new', 'review'].includes(requestedMode)) {
      throw new BadRequestException({
        code: 'INVALID_STUDY_MODE',
        message: 'Study mode must be balanced, new, or review.',
      });
    }
    const studyMode = requestedMode as StudyMode;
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
    if (goalId) {
      return this.questionForGoal(
        userId,
        languageId,
        profile.currentCefrLevel,
        goalId,
        sessionId,
      );
    }

    const dueProgressRows =
      studyMode === 'new'
        ? []
        : await this.prisma.userWordProgress.findMany({
            where: {
              userId,
              word: {
                languageId,
                cefrLevel: currentLevel,
                questions: { some: { isActive: true } },
                ...(sessionId
                  ? {
                      reviewAttempts: {
                        none: { userId, studySessionId: sessionId },
                      },
                    }
                  : {}),
              },
              OR: [
                { nextReviewAt: null },
                { nextReviewAt: { lte: new Date() } },
              ],
            },
            orderBy: { nextReviewAt: 'asc' },
            take: 20,
          });

    let candidateWordIds = dueProgressRows.map((row) => row.wordId);

    if (candidateWordIds.length === 0 && studyMode === 'review') {
      const reviewWords = await this.prisma.userWordProgress.findMany({
        where: {
          userId,
          word: {
            languageId,
            cefrLevel: currentLevel,
            questions: { some: { isActive: true } },
            ...(sessionId
              ? {
                  reviewAttempts: {
                    none: { userId, studySessionId: sessionId },
                  },
                }
              : {}),
          },
        },
        orderBy: [{ lastReviewAt: 'asc' }, { wordId: 'asc' }],
        take: 20,
      });
      candidateWordIds = reviewWords.map((row) => row.wordId);
    }

    if (candidateWordIds.length === 0 && studyMode !== 'review') {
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

    if (candidateWordIds.length === 0 && studyMode === 'balanced') {
      const optionalReviewWords =
        await this.prisma.userWordProgress.findMany({
          where: {
            userId,
            word: {
              languageId,
              cefrLevel: currentLevel,
              questions: { some: { isActive: true } },
              ...(sessionId
                ? {
                    reviewAttempts: {
                      none: { userId, studySessionId: sessionId },
                    },
                  }
                : {}),
            },
          },
          orderBy: [{ lastReviewAt: 'asc' }, { wordId: 'asc' }],
          take: 20,
        });
      candidateWordIds = optionalReviewWords.map((row) => row.wordId);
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
        word: { include: { language: true, translations: true } },
        exerciseType: true,
      },
    });

    if (!question) {
      return null;
    }

    return this.toExerciseQuestion(question);
  }

  private async questionForGoal(
    userId: number,
    languageId: number,
    currentLevel: 'A0' | 'A1' | 'A2' | 'B1' | 'B2' | 'C1' | 'C2',
    goalId: number,
    sessionId?: number,
  ) {
    const goal = await this.prisma.learningGoal.findFirst({
      where: { id: goalId, userId, languageId },
      select: {
        id: true,
        cefrLevel: true,
        words: { select: { wordId: true } },
        exerciseTypes: { select: { exerciseTypeId: true } },
        questions: { select: { questionId: true } },
      },
    });
    if (
      !goal ||
      !accessibleTargetCefrLevels(currentLevel).includes(goal.cefrLevel)
    ) {
      throw new NotFoundException({
        code: 'GOAL_NOT_AVAILABLE_AT_LEVEL',
        message: 'This goal is not available at the current CEFR level.',
      });
    }

    const wordIds = goal.words.map((entry) => entry.wordId);
    const exerciseTypeIds = goal.exerciseTypes.map(
      (entry) => entry.exerciseTypeId,
    );
    const questionIds = goal.questions.map((entry) => entry.questionId);
    const selectionFilters = [
      ...(exerciseTypeIds.length
        ? [{ exerciseTypeId: { in: exerciseTypeIds } }]
        : []),
      ...(questionIds.length ? [{ id: { in: questionIds } }] : []),
    ];
    if (wordIds.length === 0 || selectionFilters.length === 0) return null;

    const question = await this.prisma.question.findFirst({
      where: {
        wordId: { in: wordIds },
        isActive: true,
        OR: selectionFilters,
        ...(sessionId
          ? {
              reviewAttempts: {
                none: { userId, studySessionId: sessionId },
              },
            }
          : {}),
      },
      orderBy: [{ difficulty: 'asc' }, { id: 'asc' }],
      include: {
        options: { orderBy: { displayOrder: 'asc' } },
        word: { include: { language: true, translations: true } },
        exerciseType: true,
      },
    });
    if (!question) return null;

    return this.toExerciseQuestion(question);
  }

  private async toExerciseQuestion(question: ExerciseQuestion) {
    const isBeginnerTranslation =
      ['translation', 'native_to_target'].includes(
        question.exerciseType.exerciseCode,
      ) &&
      (question.word.cefrLevel === 'A1' || question.word.cefrLevel === 'A2');
    const promptText = isBeginnerTranslation
      ? (question.word.translations.find(
          (translation) =>
            translation.translationLanguageId ===
              question.questionLanguageId && translation.isPrimary,
        )?.meaning ??
        question.word.translations.find((translation) => translation.isPrimary)
          ?.meaning ??
        null)
      : null;

    const storedOptions = question.options.map((option) => ({
      id: option.id,
      text: option.optionText,
    }));
    const options = isBeginnerTranslation
      ? await this.beginnerTranslationOptions(question, storedOptions)
      : storedOptions;

    return {
      questionId: question.id,
      wordId: question.wordId,
      word: question.word.word,
      exerciseCode: question.exerciseType.exerciseCode,
      questionText:
        isBeginnerTranslation && question.word.language.languageCode === 'en'
          ? 'Traduce al inglés'
          : question.questionText
              .split('Â«')
              .join('«')
              .split('Â»')
              .join('»'),
      promptText,
      partOfSpeech: question.word.partOfSpeech,
      cefrLevel: question.word.cefrLevel,
      audioUrl: question.audioUrl,
      options,
    };
  }

  private async beginnerTranslationOptions(
    question: ExerciseQuestion,
    storedOptions: Array<{ id: number; text: string }>,
  ) {
    const uniqueOptions = new Map<string, { id: number; text: string }>();
    for (const option of storedOptions) {
      uniqueOptions.set(option.text.trim().toLocaleLowerCase(), option);
    }

    if (question.correctAnswer) {
      uniqueOptions.set(question.correctAnswer.trim().toLocaleLowerCase(), {
        id: -(question.id * 10 + 1),
        text: question.correctAnswer,
      });
    }

    if (uniqueOptions.size < 4) {
      const candidates = await this.prisma.word.findMany({
        where: {
          id: { not: question.word.id },
          languageId: question.word.languageId,
          cefrLevel: question.word.cefrLevel as 'A1' | 'A2',
          partOfSpeech: question.word.partOfSpeech,
        },
        orderBy: [{ frequencyRank: 'asc' }, { id: 'asc' }],
        select: { id: true, word: true },
        take: 20,
      });
      for (const candidate of candidates) {
        const key = candidate.word.trim().toLocaleLowerCase();
        if (!uniqueOptions.has(key)) {
          uniqueOptions.set(key, { id: -candidate.id, text: candidate.word });
        }
        if (uniqueOptions.size === 4) break;
      }

      if (uniqueOptions.size < 4) {
        const fallbackCandidates = await this.prisma.word.findMany({
          where: {
            id: { not: question.word.id },
            languageId: question.word.languageId,
            cefrLevel: question.word.cefrLevel as 'A1' | 'A2',
          },
          orderBy: [{ frequencyRank: 'asc' }, { id: 'asc' }],
          select: { id: true, word: true },
          take: 20,
        });
        for (const candidate of fallbackCandidates) {
          const key = candidate.word.trim().toLocaleLowerCase();
          if (!uniqueOptions.has(key)) {
            uniqueOptions.set(key, {
              id: -candidate.id,
              text: candidate.word,
            });
          }
          if (uniqueOptions.size === 4) break;
        }
      }
    }

    const values = [...uniqueOptions.values()].slice(0, 4);
    if (values.length < 2) return [];
    const offset = question.id % values.length;
    return [...values.slice(offset), ...values.slice(0, offset)];
  }
}
