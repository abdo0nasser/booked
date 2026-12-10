import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { isValidIanaZone } from '../../../common/timezone.js';

export const createBusinessSchema = z.strictObject({
  name: z.string().trim().min(2).max(256),
  address: z.string().trim().min(2).max(256),
  email: z.string().trim().toLowerCase().pipe(z.email().max(255)),
  phone: z.e164('not a valid phone number'),
  description: z.string().trim().min(2).max(512).optional(),
  cancellationNoticeInMinutes: z.int().positive().max(15000),
  timezone: z
    .string()
    .trim()
    .max(64)
    .refine(isValidIanaZone, 'Invalid IANA timezone')
    .optional(),
  handle: z
    .string()
    .trim()
    .toLowerCase()
    .min(3, 'Handle must be at least 3 characters')
    .max(30, 'Handle must not exceed 30 characters')
    .regex(/^[a-z0-9_-]+$/, {
      error: 'Only letters, numbers, "-" and "_" are allowed',
      abort: true,
    })
    .regex(/^[a-z0-9].*[a-z0-9]$/, {
      error: 'Must start and end with a letter or number',
      abort: true,
    })
    .regex(/^(?!.*[_-]{2})/, {
      error: 'Separators cannot be consecutive',
      abort: true,
    })
    .regex(/[a-z]/, {
      error: 'Must contain at least one letter',
      abort: true,
    }),
});

export class CreateBusinessDto extends createZodDto(createBusinessSchema) {}
