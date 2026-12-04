import type { WorkingHours } from '../../../database/schema/working-hours.schema.js';

const MINUTES_PER_DAY = 1440;
const MINUTES_PER_WEEK = 7 * MINUTES_PER_DAY;

type WorkingHoursInterval = Pick<
  WorkingHours,
  'weekday' | 'startMinute' | 'durationMinutes'
>;

function intervalsOverlap(
  a: WorkingHoursInterval,
  b: WorkingHoursInterval,
): boolean {
  const aStart = a.weekday * MINUTES_PER_DAY + a.startMinute;
  const aEnd = aStart + a.durationMinutes;
  const bStart = b.weekday * MINUTES_PER_DAY + b.startMinute;
  const bEnd = bStart + b.durationMinutes;

  // A session is at most one day long, so only the same week and the two
  // neighbouring weeks can overlap. The shifts cover the Saturday→Sunday
  // week boundary; they are harmless for every other pair.
  return [-MINUTES_PER_WEEK, 0, MINUTES_PER_WEEK].some(
    (shift) => aStart < bEnd + shift && bStart + shift < aEnd,
  );
}

export function findConflictingWorkingHours(
  existing: WorkingHours[],
  candidate: WorkingHoursInterval,
): WorkingHours | undefined {
  return existing.find((wh) => intervalsOverlap(wh, candidate));
}
