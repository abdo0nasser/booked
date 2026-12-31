import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

export const rescheduleBookingSchema = z.strictObject({
  startsAt: z.coerce.date(),
});

export class RescheduleBookingDto extends createZodDto(
  rescheduleBookingSchema,
) {}
