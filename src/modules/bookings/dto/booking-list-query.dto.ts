import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { bookingStatusEnum } from '../../../database/schema/bookings.schema.js';

export const bookingListQuerySchema = z
  .strictObject({
    from: z.coerce.date().optional(),
    to: z.coerce.date().optional(),
    status: z.enum(bookingStatusEnum.enumValues).optional(),
    page: z.coerce.number().int().min(1).max(1000).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
  })
  .refine((query) => !query.from || !query.to || query.from <= query.to, {
    message: 'from must be less than or equal to to',
  });

export class BookingListQueryDto extends createZodDto(bookingListQuerySchema) {}
