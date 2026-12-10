import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { isCalendarDate } from '../time-off-interval.js';

export const timeOffSchema = z.strictObject({
  workingHoursId: z.coerce.number().int().positive(),
  date: z
    .string()
    .refine(
      isCalendarDate,
      'Date must be a real calendar date in YYYY-MM-DD format',
    ),
  reason: z.enum(['sick', 'vacation', 'personal']).default('vacation'),
});

export class CreateOrUpdateTimeOffDto extends createZodDto(timeOffSchema) {}
