import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

export const paginationSchema = z
  .strictObject({
    page: z.coerce.number().int().positive().max(1000).default(1),
    limit: z.coerce.number().int().positive().max(100).default(10),
  })
  .transform(({ page, limit }) => ({
    page,
    limit,
    offset: (page - 1) * limit,
  }));

export class PaginationDto extends createZodDto(paginationSchema) {}
