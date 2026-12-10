import { DateTime } from 'luxon';
import type { TimeOff } from '../../database/schema/time-off.schema.js';
import type { WorkingHours } from '../../database/schema/working-hours.schema.js';
import { ValidationError } from '../../common/errors/database.error.js';
import { deriveTimeOffInterval } from './time-off/time-off-interval.js';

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

function getLocalDate(date: string, timeZone: string): DateTime {
  const requestedDate = DateTime.fromISO(date, { zone: timeZone });
  if (!requestedDate.isValid || requestedDate.toISODate() !== date) {
    throw new ValidationError(`Invalid calendar date or timezone: ${date}`);
  }

  return requestedDate.startOf('day');
}

export function expandDailyAvailability(
  date: string,
  sessions: AvailabilityWorkingHours[],
  timeZone: string,
  timeOff: AvailabilityTimeOff[],
  now: Date,
): AvailabilitySession[] {
  const localDate = getLocalDate(date, timeZone);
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
