import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

const SigninSchema = z.strictObject({
  email: z.string().trim().toLowerCase().pipe(z.email()),
  password: z.string().min(1, 'Password must be at least 1 character long'),
});
export class SigninDto extends createZodDto(SigninSchema) {}
