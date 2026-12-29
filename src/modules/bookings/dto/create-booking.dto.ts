import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

export const createBookingSchema = z.strictObject({
  businessId: z.number().int().positive(),
  serviceId: z.number().int().positive(),
  staffId: z.number().int().positive(),
  startsAt: z.coerce.date(),
  customerNotes: z.string().trim().max(512).optional(),
});

export class CreateBookingDto extends createZodDto(createBookingSchema) {}
