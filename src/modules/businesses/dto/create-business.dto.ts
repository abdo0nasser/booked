import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

const createBusinessSchema = z.object({
  name: z.string().trim().min(2).max(256),
  address: z.string().trim().min(2).max(256),
  email: z.string().trim().toLowerCase().pipe(z.email().max(255)),
  phone: z.e164('not a valid phone number'),
  description: z.string().trim().min(2).max(512).optional(),
  cancellationNoticeInMinutes: z.int().positive().max(3000),
  handle: z
    .string()
    .trim()
    .min(3, 'Handle must be at least 3 characters')
    .max(30, 'Handle must not exceed 30 characters')
    .regex(
      /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
      'Handle can only contain lowercase letters, numbers, and hyphens. It cannot start or end with a hyphen or contain consecutive hyphens.',
    ),
});

export class CreateBusinessDto extends createZodDto(createBusinessSchema) {}
