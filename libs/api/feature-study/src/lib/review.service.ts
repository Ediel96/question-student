import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '@language-learning-platform/api-database';
import { isTargetCefrLevelAccessible } from '@language-learning-platform/shared-constants';
import { evaluateAnswer } from './answer-evaluator';
import { nextLearningStatus, reviewIntervalDays } from './review-rules';
import { RecordReviewDto } from './dto/record-review.dto';

/**
 * The `mariadb` driver returns MySQL UNSIGNED INT/BIGINT columns as JS
 * `bigint` for raw queries (unlike Prisma's typed API, which normalizes
 * this). All numeric fields here are converted to `number` immediately
 * after the query — see `toLockedProgress()`.
 */
interface RawLockedProgressRow {
  id: bigint | number;
  learning_status: string;
  total_reviews: bigint | number;
  correct_reviews: bigint | number;
  incorrect_reviews: bigint | number;
  current_correct_streak: bigint | number;
  longest_correct_streak: bigint | number;
  first_studied_at: Date | null;
  mastered_at: Date | null;
}

interface LockedProgressRow {
  id: number;
  learning_status: string;
  total_reviews: number;
  correct_reviews: number;
  incorrect_reviews: number;
  current_correct_streak: number;
  longest_correct_streak: number;
  first_studied_at: Date | null;
  mastered_at: Date | null;
}

function toLockedProgress(row: RawLockedProgressRow): LockedProgressRow {
  return {
    id: Number(row.id),
    learning_status: row.learning_status,
    total_reviews: Number(row.total_reviews),
    correct_reviews: Number(row.correct_reviews),
    incorrect_reviews: Number(row.incorrect_reviews),
    current_correct_streak: Number(row.current_correct_streak),
    longest_correct_streak: Number(row.longest_correct_streak),
    first_studied_at: row.first_studied_at,
    mastered_at: row.mastered_at,
  };
}

export interface RecordReviewResult {
  result: 'correct' | 'incorrect' | 'partial';
  statusBefore: string;
  statusAfter: string;
  nextReviewAt: Date;
  correctAnswer: string | null;
  explanation: string | null;
}

function isSameUtcDay(a: Date, b: Date): boolean {
  return (
    a.getUTCFullYear() === b.getUTCFullYear() &&
    a.getUTCMonth() === b.getUTCMonth() &&
    a.getUTCDate() === b.getUTCDate()
  );
}

function isConsecutiveUtcDay(previous: Date, current: Date): boolean {
  const next = new Date(previous);
  next.setUTCDate(next.getUTCDate() + 1);
  return isSameUtcDay(next, current);
}

@Injectable()
export class ReviewService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Single transaction implementing the 12-step flow from spec §6 / the
   * original sp_record_review procedure (docs/architecture.md §5):
   * validate access → lock progress → evaluate answer → insert attempt →
   * compute new status/interval → update progress → log status change →
   * update daily stats → update profile activity → update session counters.
   */
  async recordAttempt(
    userId: number,
    dto: RecordReviewDto,
  ): Promise<RecordReviewResult> {
    return this.prisma.$transaction(async (tx) => {
      const word = await tx.word.findUnique({ where: { id: dto.wordId } });
      if (!word) {
        throw new NotFoundException({
          code: 'WORD_NOT_FOUND',
          message: 'Word not found.',
        });
      }

      const profile = await tx.userLanguageProfile.findUnique({
        where: { userId_languageId: { userId, languageId: word.languageId } },
      });
      if (!profile || !profile.isActive) {
        throw new ForbiddenException({
          code: 'LANGUAGE_NOT_STUDIED',
          message: 'You are not currently studying this word’s language.',
        });
      }
      if (
        !isTargetCefrLevelAccessible(word.cefrLevel, profile.currentCefrLevel)
      ) {
        throw new ForbiddenException({
          code: 'WORD_NOT_AVAILABLE_AT_LEVEL',
          message: 'This word is not available at the current CEFR level.',
        });
      }

      let question: {
        correctAnswer: string | null;
        acceptedAnswers: unknown;
        answerEvaluationStrategy: string;
        explanation: string | null;
      } | null = null;
      if (dto.questionId) {
        question = await tx.question.findFirst({
          where: {
            id: dto.questionId,
            wordId: dto.wordId,
            isActive: true,
          },
        });
        if (!question) {
          throw new NotFoundException({
            code: 'QUESTION_NOT_FOUND',
            message: 'Question not found.',
          });
        }
      }

      if (dto.studySessionId) {
        const session = await tx.studySession.findFirst({
          where: { id: dto.studySessionId, userId },
        });
        if (!session) {
          throw new NotFoundException({
            code: 'STUDY_SESSION_NOT_FOUND',
            message: 'Study session not found.',
          });
        }
      }

      await tx.userWordProgress.upsert({
        where: { userId_wordId: { userId, wordId: dto.wordId } },
        create: { userId, wordId: dto.wordId, firstSeenAt: new Date() },
        update: {},
      });

      const [rawLocked] = await tx.$queryRaw<RawLockedProgressRow[]>`
        SELECT id, learning_status, total_reviews, correct_reviews, incorrect_reviews,
               current_correct_streak, longest_correct_streak, first_studied_at, mastered_at
        FROM user_word_progress
        WHERE user_id = ${userId} AND word_id = ${dto.wordId}
        FOR UPDATE
      `;
      if (!rawLocked) {
        throw new BadRequestException({
          code: 'PROGRESS_ROW_MISSING',
          message: 'Progress row not found.',
        });
      }
      const locked = toLockedProgress(rawLocked);

      const result = question
        ? evaluateAnswer(question, dto.userAnswer)
        : dto.recallLevel >= 3
          ? 'correct'
          : 'incorrect';

      const isFirstExposure = locked.first_studied_at === null;
      const statusBefore = locked.learning_status;
      const statusAfter = nextLearningStatus(
        dto.recallLevel,
        locked.total_reviews,
      );
      const intervalDays = reviewIntervalDays(
        dto.recallLevel,
        locked.total_reviews,
      );
      const now = new Date();
      const nextReviewAt = new Date(now);
      nextReviewAt.setUTCDate(nextReviewAt.getUTCDate() + intervalDays);

      const newStreak =
        result === 'correct' ? locked.current_correct_streak + 1 : 0;
      const longestStreak = Math.max(locked.longest_correct_streak, newStreak);
      const becameMastered =
        statusBefore !== 'mastered' && statusAfter === 'mastered';

      await tx.reviewAttempt.create({
        data: {
          userId,
          wordId: dto.wordId,
          questionId: dto.questionId,
          studySessionId: dto.studySessionId,
          userAnswer: dto.userAnswer,
          correctAnswer: question?.correctAnswer ?? null,
          result,
          responseTimeSeconds: dto.responseTimeSeconds,
          recallLevel: dto.recallLevel,
          statusBefore,
          statusAfter,
          nextReviewAt,
        },
      });

      await tx.userWordProgress.update({
        where: { userId_wordId: { userId, wordId: dto.wordId } },
        data: {
          learningStatus: statusAfter as never,
          firstStudiedAt: locked.first_studied_at ?? now,
          lastReviewAt: now,
          nextReviewAt,
          masteredAt: becameMastered
            ? (locked.mastered_at ?? now)
            : locked.mastered_at,
          totalReviews: locked.total_reviews + 1,
          correctReviews:
            locked.correct_reviews + (result === 'correct' ? 1 : 0),
          incorrectReviews:
            locked.incorrect_reviews + (result === 'incorrect' ? 1 : 0),
          currentCorrectStreak: newStreak,
          longestCorrectStreak: longestStreak,
          reviewIntervalDays: intervalDays,
        },
      });

      if (statusBefore !== statusAfter) {
        await tx.wordStatusHistory.create({
          data: {
            userId,
            wordId: dto.wordId,
            oldStatus: statusBefore === 'new' ? null : statusBefore,
            newStatus: statusAfter,
            reason: `Recall level: ${dto.recallLevel}; result: ${result}`,
            changedAt: now,
          },
        });
      }

      const today = new Date(
        Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()),
      );
      await tx.dailyLearningStat.upsert({
        where: {
          userId_languageId_progressDate: {
            userId,
            languageId: word.languageId,
            progressDate: today,
          },
        },
        create: {
          userId,
          languageId: word.languageId,
          progressDate: today,
          newWordsStudied: isFirstExposure ? 1 : 0,
          wordsRecognized: statusAfter === 'recognized' ? 1 : 0,
          wordsUnderstood: statusAfter === 'understood' ? 1 : 0,
          wordsMastered: becameMastered ? 1 : 0,
          wordsReviewed: 1,
          correctAnswers: result === 'correct' ? 1 : 0,
          incorrectAnswers: result === 'incorrect' ? 1 : 0,
        },
        update: {
          newWordsStudied: { increment: isFirstExposure ? 1 : 0 },
          wordsRecognized: { increment: statusAfter === 'recognized' ? 1 : 0 },
          wordsUnderstood: { increment: statusAfter === 'understood' ? 1 : 0 },
          wordsMastered: { increment: becameMastered ? 1 : 0 },
          wordsReviewed: { increment: 1 },
          correctAnswers: { increment: result === 'correct' ? 1 : 0 },
          incorrectAnswers: { increment: result === 'incorrect' ? 1 : 0 },
        },
      });

      const streakUpdate = this.computeStreakUpdate(
        profile.lastActivityAt,
        now,
        profile.currentStudyStreak,
      );
      await tx.userLanguageProfile.update({
        where: { userId_languageId: { userId, languageId: word.languageId } },
        data: {
          lastActivityAt: now,
          currentStudyStreak: streakUpdate.currentStudyStreak,
          longestStudyStreak: Math.max(
            profile.longestStudyStreak,
            streakUpdate.currentStudyStreak,
          ),
        },
      });

      if (dto.studySessionId) {
        await tx.studySession.update({
          where: { id: dto.studySessionId },
          data: {
            newWordsCount: { increment: isFirstExposure ? 1 : 0 },
            reviewedWordsCount: { increment: 1 },
            correctAnswers: { increment: result === 'correct' ? 1 : 0 },
            incorrectAnswers: { increment: result === 'incorrect' ? 1 : 0 },
          },
        });
      }

      return {
        result,
        statusBefore,
        statusAfter,
        nextReviewAt,
        correctAnswer: question?.correctAnswer ?? null,
        explanation: question?.explanation
          ? this.normalizeLegacyText(question.explanation)
          : null,
      };
    });
  }

  private normalizeLegacyText(value: string): string {
    return value
      .split('Â«')
      .join('«')
      .split('Â»')
      .join('»')
      .split('Â¿')
      .join('¿')
      .split('Â¡')
      .join('¡');
  }

  private computeStreakUpdate(
    lastActivityAt: Date | null,
    now: Date,
    currentStreak: number,
  ): { currentStudyStreak: number } {
    if (!lastActivityAt) {
      return { currentStudyStreak: 1 };
    }
    if (isSameUtcDay(lastActivityAt, now)) {
      return { currentStudyStreak: Math.max(currentStreak, 1) };
    }
    if (isConsecutiveUtcDay(lastActivityAt, now)) {
      return { currentStudyStreak: currentStreak + 1 };
    }
    return { currentStudyStreak: 1 };
  }
}
