import type { LearningStatus } from '@language-learning-platform/shared-constants';

/**
 * Ports sp_record_review's status/interval tables from
 * database/original-schema/language_learning_platform.sql (see
 * docs/architecture.md §5). `totalReviewsBeforeThisAttempt` is the review
 * count *before* the current attempt is counted, matching the original
 * procedure's `v_total_reviews` check.
 */
export function nextLearningStatus(
  recallLevel: number,
  totalReviewsBeforeThisAttempt: number,
): LearningStatus {
  if (recallLevel <= 1) return 'not_recognized';
  if (recallLevel === 2) return 'recognized';
  if (recallLevel === 3) return 'understood';
  if (recallLevel === 4) return 'recalled';
  if (recallLevel === 5 && totalReviewsBeforeThisAttempt >= 4) return 'mastered';
  return 'used';
}

export function reviewIntervalDays(
  recallLevel: number,
  totalReviewsBeforeThisAttempt: number,
): number {
  if (recallLevel <= 1) return 1;
  if (recallLevel === 2) return 2;
  if (recallLevel === 3) return 4;
  if (recallLevel === 4) return 7;
  if (recallLevel === 5 && totalReviewsBeforeThisAttempt < 4) return 14;
  return 30;
}
