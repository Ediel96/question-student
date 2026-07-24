export const CEFR_LEVELS = ['A0', 'A1', 'A2', 'B1', 'B2', 'C1', 'C2'] as const;
export type CefrLevel = (typeof CEFR_LEVELS)[number];

export const TARGET_CEFR_LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'] as const;
export type TargetCefrLevel = (typeof TARGET_CEFR_LEVELS)[number];

export function accessibleTargetCefrLevels(
  currentLevel: CefrLevel,
): TargetCefrLevel[] {
  const index = TARGET_CEFR_LEVELS.indexOf(currentLevel as TargetCefrLevel);
  return index < 0 ? [] : TARGET_CEFR_LEVELS.slice(0, index + 1);
}

export function isTargetCefrLevelAccessible(
  wordLevel: TargetCefrLevel | null,
  currentLevel: CefrLevel,
): boolean {
  return (
    wordLevel !== null &&
    accessibleTargetCefrLevels(currentLevel).includes(wordLevel)
  );
}
