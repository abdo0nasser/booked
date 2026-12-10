import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

export const workingHoursSchema = z.strictObject({
  weekday: z.coerce.number().int().min(0).max(6),
  startMinute: z.coerce.number().int().min(0).max(1439),
  durationMinutes: z.coerce.number().int().min(1).max(1440),
});

export class CreateOrUpdateWorkingHoursDto extends createZodDto(
  workingHoursSchema,
) {}
