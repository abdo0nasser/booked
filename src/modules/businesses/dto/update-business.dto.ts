import { createZodDto } from 'nestjs-zod';
import { createBusinessSchema } from './create-business.dto.js';

export class UpdateBusinessDto extends createZodDto(
  createBusinessSchema.partial(),
) {}
