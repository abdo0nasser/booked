import type { TimeOff } from '../../../database/schema/time-off.schema.js';

type TimeOffInterval = Pick<TimeOff, 'startsAt' | 'endsAt'>;

export function findConflictingTimeOff(
  existing: TimeOffInterval[],
  candidate: TimeOffInterval,
): TimeOffInterval | undefined {
  return existing.find(
    (timeOff) =>
      timeOff.startsAt.getTime() < candidate.endsAt.getTime() &&
      candidate.startsAt.getTime() < timeOff.endsAt.getTime(),
  );
}
