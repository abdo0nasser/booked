import { describe, expect, it } from 'vitest';
import {
  assertBookingTransition,
  assertCustomerCanChangeBooking,
} from './booking-policy.js';

const startsAt = new Date('2026-01-01T10:00:00.000Z');
const now = new Date('2026-01-01T09:00:00.000Z');

describe('booking policy', () => {
  it('allows customer changes strictly before the cancellation cutoff', () => {
    expect(() =>
      assertCustomerCanChangeBooking({
        startsAt,
        now: new Date(now.getTime() - 1),
        cancellationNoticeInMinutes: 60,
      }),
    ).not.toThrow();
  });

  it('rejects customer changes exactly at the cancellation cutoff', () => {
    expect(() =>
      assertCustomerCanChangeBooking({
        startsAt,
        now,
        cancellationNoticeInMinutes: 60,
      }),
    ).toThrow('Booking is inside the cancellation notice period');
  });

  it('rejects customer changes inside the cancellation cutoff', () => {
    expect(() =>
      assertCustomerCanChangeBooking({
        startsAt,
        now: new Date(now.getTime() + 1),
        cancellationNoticeInMinutes: 60,
      }),
    ).toThrow('Booking is inside the cancellation notice period');
  });

  it('allows only supported transitions from a confirmed booking', () => {
    for (const nextStatus of ['cancelled', 'completed', 'no_show'] as const) {
      expect(() =>
        assertBookingTransition({ currentStatus: 'confirmed', nextStatus }),
      ).not.toThrow();
    }
  });

  it('rejects transitions from terminal booking statuses', () => {
    for (const currentStatus of [
      'cancelled',
      'completed',
      'no_show',
    ] as const) {
      expect(() =>
        assertBookingTransition({ currentStatus, nextStatus: 'confirmed' }),
      ).toThrow('Booking status transition is not allowed');
    }
  });
});
