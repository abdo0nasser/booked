import { DateTime } from 'luxon';
import type { WorkingHours } from '../../../database/schema/working-hours.schema.js';
import { ValidationError } from '../../../common/errors/database.error.js';

type WorkingHoursSession = Pick<
  WorkingHours,
  'weekday' | 'startMinute' | 'durationMinutes'
>;

export interface TimeOffInterval {
  startsAt: Date;
  endsAt: Date;
  /**
   * Weekday of the requested calendar date in the business timezone.
   * 0 = Sunday, 6 = Saturday, matching the working-hours schema.
   */
  weekday: number;
}

function parseDateParts(
  value: string,
): [year: number, month: number, day: number] | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;

  return [Number(match[1]), Number(match[2]), Number(match[3])];
}

export function isCalendarDate(value: string): boolean {
  const parts = parseDateParts(value);
  if (!parts) return false;

  const [year, month, day] = parts;
  // Date.UTC only builds the calendar date; it does not apply a business
  // timezone. The value is checked for a real calendar date here.
  const date = new Date(Date.UTC(year, month - 1, day));

  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

/**
 * Parses a YYYY-MM-DD calendar date as midnight in `timeZone`. Throws a
 * ValidationError for impossible dates and unknown time zones.
 */
export function parseLocalDay(date: string, timeZone: string): DateTime {
  const localDay = DateTime.fromISO(date, { zone: timeZone });
  if (!localDay.isValid || localDay.toISODate() !== date) {
    throw new ValidationError(`Invalid calendar date or timezone: ${date}`);
  }
  return localDay.startOf('day');
}

export function deriveTimeOffInterval(
  date: string,
  session: WorkingHoursSession,
  timeZone: string,
): TimeOffInterval {
  const parts = parseDateParts(date);
  if (!parts) {
    throw new ValidationError(`Invalid date: ${date}`);
  }

  const [year, month, day] = parts;

  // Luxon uses 1 = Monday ... 7 = Sunday. The schema uses
  // 0 = Sunday ... 6 = Saturday, so normalize with `% 7`.
  const localDate = DateTime.fromObject(
    { year, month, day },
    { zone: timeZone },
  );

  if (!localDate.isValid) {
    throw new ValidationError(
      localDate.invalidReason === 'unsupported zone'
        ? `Invalid timezone: ${timeZone}`
        : `Invalid date: ${date}`,
    );
  }

  if (
    localDate.year !== year ||
    localDate.month !== month ||
    localDate.day !== day
  ) {
    throw new ValidationError(
      `Date ${date} does not exist in timezone ${timeZone}`,
    );
  }

  const hour = Math.floor(session.startMinute / 60);
  const minute = session.startMinute % 60;

  const startLocal = DateTime.fromObject(
    { year, month, day, hour, minute },
    { zone: timeZone },
  );

  // A DST spring-forward gap means the requested wall-clock time does not
  // exist. Luxon silently shifts it forward; reject instead of storing an
  // interval that no longer matches the working-hours session.
  if (startLocal.hour !== hour || startLocal.minute !== minute) {
    throw new ValidationError(
      `Time-off start ${date} ${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')} does not exist in timezone ${timeZone} (DST transition)`,
    );
  }

  // Ambiguous fall-back times have two valid instants. Resolve to the first
  // (earlier) occurrence explicitly instead of depending on Luxon's default.
  const possibleStarts = startLocal.getPossibleOffsets();
  const resolvedStart = possibleStarts.reduce(
    (earliest, candidate) =>
      candidate.toMillis() < earliest.toMillis() ? candidate : earliest,
    startLocal,
  );

  // Add the duration on the UTC value; duration is elapsed real time.
  const startsAtUtc = resolvedStart.toUTC();
  const endsAtUtc = startsAtUtc.plus({ minutes: session.durationMinutes });

  return {
    startsAt: startsAtUtc.toJSDate(),
    endsAt: endsAtUtc.toJSDate(),
    weekday: localDate.weekday % 7,
  };
}
