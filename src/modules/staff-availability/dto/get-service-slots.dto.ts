import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { isCalendarDate } from '../time-off/time-off-interval.js';

export const getServiceSlotsSchema = z.strictObject({
  date: z.string().refine(isCalendarDate, {
    message: 'Date must be a real calendar date in YYYY-MM-DD format',
  }),
});

export class GetServiceSlotsDto extends createZodDto(getServiceSlotsSchema) {}
