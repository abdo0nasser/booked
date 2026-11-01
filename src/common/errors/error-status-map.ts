import { HttpStatus } from '@nestjs/common';

export const ERROR_STATUS_MAP: Record<string, HttpStatus> = {
  RESOURCE_NOT_FOUND: HttpStatus.NOT_FOUND,
  RESOURCE_CONFLICT: HttpStatus.CONFLICT,
  FOREIGN_KEY_VIOLATION: HttpStatus.BAD_REQUEST,
  VALIDATION_ERROR: HttpStatus.BAD_REQUEST,
  DATABASE_ERROR: HttpStatus.INTERNAL_SERVER_ERROR,
};
