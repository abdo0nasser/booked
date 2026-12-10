import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

const SignupSchema = z.strictObject({
  email: z.string().trim().toLowerCase().pipe(z.email().max(255)),
  password: z
    .string()
    .trim()
    .min(8, 'Password must be at least 8 characters long')
    .max(128, 'Password is too long')
    .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
    .regex(/[a-z]/, 'Password must contain at least one lowercase letter')
    .regex(/[0-9]/, 'Password must contain at least one number'),
  firstName: z.string().trim().min(2).max(32),
  lastName: z.string().trim().min(2).max(32),
  username: z
    .string()
    .trim()
    .min(3)
    .max(32)
    .regex(/^[A-Za-z0-9_-]+$/, {
      error: 'Only letters, numbers, "-" and "_" are allowed',
      abort: true,
    })
    .regex(/^[A-Za-z].*[A-Za-z0-9]$/, {
      error: 'Must start with a letter and end with a letter or number',
      abort: true,
    })
    .regex(/^(?!.*[_-]{2})/, {
      error: 'Separators cannot be consecutive',
      abort: true,
    }),
});

export class SignupDto extends createZodDto(SignupSchema) {}
