import {
  accessibleTargetCefrLevels,
  isTargetCefrLevelAccessible,
} from './cefr-level';

describe('CEFR access', () => {
  it('returns no vocabulary levels for A0', () => {
    expect(accessibleTargetCefrLevels('A0')).toEqual([]);
  });

  it('includes current and earlier levels only', () => {
    expect(accessibleTargetCefrLevels('B1')).toEqual(['A1', 'A2', 'B1']);
    expect(isTargetCefrLevelAccessible('B2', 'B1')).toBe(false);
    expect(isTargetCefrLevelAccessible('A2', 'B1')).toBe(true);
  });
});
