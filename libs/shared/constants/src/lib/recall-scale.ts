/**
 * Recall scale used by the exercise player after each answer, and by
 * ReviewService.recordAttempt() to compute the next status/interval.
 * Mirrors sp_record_review in database/original-schema (see docs/architecture.md §5).
 */
export const RECALL_LEVELS = [0, 1, 2, 3, 4, 5] as const;
export type RecallLevel = (typeof RECALL_LEVELS)[number];

export const RECALL_LEVEL_LABELS: Record<RecallLevel, string> = {
  0: "Didn't remember it",
  1: 'Incorrect answer',
  2: 'Remembered with a lot of difficulty',
  3: 'Correct but slow or unsure',
  4: 'Correct and confident',
  5: 'Correct, fast, and able to use it',
};
