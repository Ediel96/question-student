import { nextLearningStatus, reviewIntervalDays } from './review-rules';

describe('nextLearningStatus', () => {
  it.each([
    [0, 'not_recognized'],
    [1, 'not_recognized'],
    [2, 'recognized'],
    [3, 'understood'],
    [4, 'recalled'],
  ])('recallLevel %i -> %s regardless of review history', (recallLevel, expected) => {
    expect(nextLearningStatus(recallLevel, 0)).toBe(expected);
    expect(nextLearningStatus(recallLevel, 10)).toBe(expected);
  });

  it('recallLevel 5 with fewer than 4 prior reviews -> used, not mastered', () => {
    expect(nextLearningStatus(5, 0)).toBe('used');
    expect(nextLearningStatus(5, 3)).toBe('used');
  });

  it('recallLevel 5 with 4+ prior reviews -> mastered', () => {
    expect(nextLearningStatus(5, 4)).toBe('mastered');
    expect(nextLearningStatus(5, 20)).toBe('mastered');
  });

  it('never reaches mastered on the very first exposure (0 prior reviews)', () => {
    expect(nextLearningStatus(5, 0)).not.toBe('mastered');
  });
});

describe('reviewIntervalDays', () => {
  it.each([
    [0, 1],
    [1, 1],
    [2, 2],
    [3, 4],
    [4, 7],
  ])('recallLevel %i -> %i day interval', (recallLevel, expectedDays) => {
    expect(reviewIntervalDays(recallLevel, 0)).toBe(expectedDays);
  });

  it('recallLevel 5 with fewer than 4 prior reviews -> 14 days', () => {
    expect(reviewIntervalDays(5, 3)).toBe(14);
  });

  it('recallLevel 5 with 4+ prior reviews -> 30 days', () => {
    expect(reviewIntervalDays(5, 4)).toBe(30);
  });
});
