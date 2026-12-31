import { DateTime } from 'luxon';
import { ValidationError } from '../../common/errors/database.error.js';
import { deriveTimeOffInterval } from '../staff-availability/time-off/time-off-interval.js';

export interface WorkingSession {
  weekday: number;
  startMinute: number;
  durationMinutes: number;
}

/**
 * Returns true when [startsAt, endsAt] fits inside a single working-hours
 * session. Sessions may start on the previous local day (overnight).
 *
 * A session whose local start time does not exist on a given date (DST
 * spring-forward gap) cannot be resolved to an interval; it is skipped for
 * that date instead of failing the whole check.
 */
export function isWithinWorkingHours(
  sessions: WorkingSession[],
  timezone: string,
  startsAt: Date,
  endsAt: Date,
): boolean {
  const localStart = DateTime.fromJSDate(startsAt, { zone: timezone });
  const localEnd = DateTime.fromJSDate(endsAt, { zone: timezone });
  const lastSessionDay = localEnd.minus({ milliseconds: 1 }).startOf('day');

  for (
    let day = localStart.startOf('day').minus({ days: 1 });
    day <= lastSessionDay;
    day = day.plus({ days: 1 })
  ) {
    const weekday = day.weekday % 7;
    const date = day.toISODate()!;
    for (const session of sessions) {
      if (session.weekday !== weekday) continue;
      try {
        const interval = deriveTimeOffInterval(date, session, timezone);
        if (
          interval.startsAt.getTime() <= startsAt.getTime() &&
          interval.endsAt.getTime() >= endsAt.getTime()
        ) {
          return true;
        }
      } catch (error) {
        if (error instanceof ValidationError) continue;
        throw error;
      }
    }
  }
  return false;
}
