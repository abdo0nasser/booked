import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

const SignupSchema = z.object({
  email: z.email(),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters long')
    .max(128, 'Password is too long')
    .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
    .regex(/[a-z]/, 'Password must contain at least one lowercase letter')
    .regex(/[0-9]/, 'Password must contain at least one number'),
  firstName: z.string().min(2).max(128),
  lastName: z.string().min(2).max(128),
  username: z.string().min(3).max(128),
});

export class SignupDto extends createZodDto(SignupSchema) {}
