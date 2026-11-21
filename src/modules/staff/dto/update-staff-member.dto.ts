import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

const updateStaffMemberSchema = z.object({
  displayName: z.string().trim().min(2).max(256).optional(),
});

export class UpdateStaffMemberDto extends createZodDto(
  updateStaffMemberSchema,
) {}
