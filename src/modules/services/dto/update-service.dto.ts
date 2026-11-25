import { createZodDto } from 'nestjs-zod';
import { serviceSchema } from './create-service.dto.js';

export class UpdateServiceDto extends createZodDto(serviceSchema.partial()) {}
