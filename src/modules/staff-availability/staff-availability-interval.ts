import type { TimeOff } from '../../database/schema/time-off.schema.js';
import type { WorkingHours } from '../../database/schema/working-hours.schema.js';
import {
  deriveTimeOffInterval,
  parseLocalDay,
} from './time-off/time-off-interval.js';

type AvailabilityWorkingHours = Pick<
  WorkingHours,
  'id' | 'weekday' | 'startMinute' | 'durationMinutes'
>;

type AvailabilityTimeOff = Pick<TimeOff, 'startsAt' | 'endsAt'>;

export interface AvailabilitySession {
  date: string;
  workingHoursId: number;
  startsAt: Date;
  endsAt: Date;
}

export function expandDailyAvailability(
  date: string,
  sessions: AvailabilityWorkingHours[],
  timeZone: string,
  timeOff: AvailabilityTimeOff[],
  now: Date,
): AvailabilitySession[] {
  const localDate = parseLocalDay(date, timeZone);
  const dateString = localDate.toISODate()!;
  const weekday = localDate.weekday % 7;
  const availability: AvailabilitySession[] = [];

  for (const session of sessions) {
    if (session.weekday !== weekday) continue;

    const interval = deriveTimeOffInterval(dateString, session, timeZone);
    if (interval.startsAt <= now) continue;

    const overlapsTimeOff = timeOff.some(
      (off) => interval.startsAt < off.endsAt && interval.endsAt > off.startsAt,
    );
    if (overlapsTimeOff) continue;

    availability.push({
      date: dateString,
      workingHoursId: session.id,
      startsAt: interval.startsAt,
      endsAt: interval.endsAt,
    });
  }

  return availability.sort(
    (left, right) => left.startsAt.getTime() - right.startsAt.getTime(),
  );
}
