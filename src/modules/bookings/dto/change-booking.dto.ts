import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

export const changeBookingSchema = z.strictObject({
  cancellationReason: z.string().trim().max(512).optional(),
});

export class ChangeBookingDto extends createZodDto(changeBookingSchema) {}
