import { ConflictError } from '../../common/errors/database.error.js';
import type { Bookings } from '../../database/schema/bookings.schema.js';

export function assertCustomerCanChangeBooking(input: {
  startsAt: Date;
  now: Date;
  cancellationNoticeInMinutes: number;
}): void {
  const remainingMs = input.startsAt.getTime() - input.now.getTime();
  const noticeMs = input.cancellationNoticeInMinutes * 60_000;
  if (remainingMs <= noticeMs) {
    throw new ConflictError('Booking is inside the cancellation notice period');
  }
}

export function assertBookingTransition(input: {
  currentStatus: Bookings['status'];
  nextStatus: Bookings['status'];
}): void {
  if (
    input.currentStatus !== 'confirmed' ||
    !['cancelled', 'completed', 'no_show'].includes(input.nextStatus)
  ) {
    throw new ConflictError('Booking status transition is not allowed');
  }
}
