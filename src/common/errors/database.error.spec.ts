import { describe, expect, it } from 'vitest';
import { ConflictError, mapDatabaseError } from './database.error.js';

describe('mapDatabaseError', () => {
  it('maps PostgreSQL exclusion violations to booking conflicts', () => {
    const mapped = mapDatabaseError({
      code: '23P01',
      constraint: 'bookings_no_overlapping_confirmed_staff_time',
    });

    expect(mapped).toBeInstanceOf(ConflictError);
    expect(mapped.message).toBe(
      'This staff member already has a booking at that time',
    );
  });
});
