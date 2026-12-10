import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { isCalendarDate } from '../time-off/time-off-interval.js';

export const getAvailabilitySchema = z.strictObject({
  date: z
    .string()
    .refine(
      isCalendarDate,
      'Date must be a real calendar date in YYYY-MM-DD format',
    ),
});

export class GetAvailabilityDto extends createZodDto(getAvailabilitySchema) {}
