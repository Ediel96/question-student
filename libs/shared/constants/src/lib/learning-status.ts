export const LEARNING_STATUSES = [
  'new',
  'not_recognized',
  'recognized',
  'understood',
  'recalled',
  'used',
  'mastered',
] as const;

export type LearningStatus = (typeof LEARNING_STATUSES)[number];

export const LEARNING_STATUS_LABELS: Record<LearningStatus, string> = {
  new: 'New',
  not_recognized: 'Not recognized',
  recognized: 'Recognized',
  understood: 'Understood',
  recalled: 'Recalled',
  used: 'Used',
  mastered: 'Mastered',
};
