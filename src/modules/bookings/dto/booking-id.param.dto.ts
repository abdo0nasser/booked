import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

export const bookingIdParamSchema = z.strictObject({
  bookingId: z.coerce.number().int().positive(),
});

export class BookingIdParamDto extends createZodDto(bookingIdParamSchema) {}
