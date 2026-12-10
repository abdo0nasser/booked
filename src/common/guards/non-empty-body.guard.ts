import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import type { Request } from 'express';
import { ZodValidationException } from 'nestjs-zod';
import { z } from 'zod';

/**
 * Rejects requests whose body is missing or an empty JSON object.
 *
 * Attach it to handlers where at least one body field is required, such as
 * update endpoints whose DTO fields are all optional.
 */
@Injectable()
export class NonEmptyBodyGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const body = context.switchToHttp().getRequest<Request>().body as unknown;
    if (!isEmptyBody(body)) return true;

    throw new ZodValidationException(
      new z.ZodError([
        {
          code: 'custom',
          path: [],
          message: 'Request body must contain at least one field',
        },
      ]),
    );
  }
}

function isEmptyBody(body: unknown): boolean {
  if (body === undefined || body === null) return true;

  return (
    typeof body === 'object' &&
    !Array.isArray(body) &&
    Object.keys(body as Record<string, unknown>).length === 0
  );
}
