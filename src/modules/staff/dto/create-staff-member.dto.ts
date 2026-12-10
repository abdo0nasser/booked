import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

const createStaffMemberSchema = z.strictObject({
  displayName: z.string().trim().min(2).max(256),
  userId: z.coerce.number().int().positive(),
});

export class CreateStaffMemberDto extends createZodDto(
  createStaffMemberSchema,
) {}
