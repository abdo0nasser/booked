import { ForbiddenException } from '@nestjs/common';
import type { JwtPayload } from './interfaces/jwt-payload.js';

/** Throws 403 with `message` unless `user` owns the business. */
export function assertBusinessOwner(
  business: { ownerId: number },
  user: JwtPayload,
  message: string,
): void {
  if (business.ownerId !== user.sub) throw new ForbiddenException(message);
}
