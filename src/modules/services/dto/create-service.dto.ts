import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

export const serviceSchema = z.strictObject({
  name: z.string().trim().min(2).max(64),
  description: z.string().trim().min(2).max(512),
  durationInMinutes: z.number().int().min(1).max(32767),
  price: z.number().int().positive(),
});

export class CreateServiceDto extends createZodDto(serviceSchema) {}
