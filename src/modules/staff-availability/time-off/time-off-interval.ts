import { BadRequestException } from '@nestjs/common';
import type { WorkingHours } from '../../../database/schema/working-hours.schema.js';

type WorkingHoursSession = Pick<
  WorkingHours,
  'weekday' | 'startMinute' | 'durationMinutes'
>;

interface WholeSessionInterval {
  startsAt: Date;
  endsAt: Date;
}

const DATE_ONLY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

function parseDateOnly(value: string): {
  year: number;
  month: number;
  day: number;
} {
  const match = DATE_ONLY_PATTERN.exec(value);
  if (!match) {
    throw new BadRequestException('date must be in YYYY-MM-DD format');
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const parsed = new Date(year, month - 1, day);

  if (
    parsed.getFullYear() !== year ||
    parsed.getMonth() !== month - 1 ||
    parsed.getDate() !== day
  ) {
    throw new BadRequestException('date is not a valid calendar date');
  }

  return { year, month, day };
}

export function buildWholeSessionInterval(
  date: string,
  session: WorkingHoursSession,
): WholeSessionInterval {
  const { year, month, day } = parseDateOnly(date);
  const dateWeekday = new Date(year, month - 1, day).getDay();

  if (dateWeekday !== session.weekday) {
    throw new BadRequestException(
      'date does not fall on the weekday of the selected working-hours session',
    );
  }

  const startsAt = new Date(year, month - 1, day, 0, session.startMinute);
  const endsAt = new Date(
    year,
    month - 1,
    day,
    0,
    session.startMinute + session.durationMinutes,
  );

  return { startsAt, endsAt };
}
