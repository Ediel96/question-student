// ============================================================
// SHARED UTILITIES - Date Utils
// ============================================================

/**
 * Returns the start of the UTC day (midnight) for a given date.
 */
export function startOfUtcDay(date: Date): Date {
  return new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate())
  );
}

/**
 * Returns the start of the next UTC day (midnight tomorrow) for a given date.
 */
export function startOfNextUtcDay(date: Date): Date {
  const nextDay = startOfUtcDay(date);
  nextDay.setUTCDate(nextDay.getUTCDate() + 1);
  return nextDay;
}
