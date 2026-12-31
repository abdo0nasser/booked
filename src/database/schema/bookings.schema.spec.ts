import { describe, expect, it } from 'vitest';
import { getTableConfig, type PgTimestamp } from 'drizzle-orm/pg-core';
import { bookings } from './bookings.schema.js';

describe('bookings schema', () => {
  const config = getTableConfig(bookings);

  it('stores booking instants as timezone-aware timestamps', () => {
    for (const name of ['starts_at', 'ends_at', 'cancelled_at']) {
      const column = config.columns.find(
        (candidate) => candidate.name === name,
      );
      expect(
        (column as PgTimestamp | undefined)?.withTimezone,
        `${name} should be timezone-aware`,
      ).toBe(true);
    }
  });

  it('indexes customer, business and staff booking timelines', () => {
    const indexes = config.indexes.map((index) => index.config.name);
    expect(indexes).toContain('bookings_staff_id_starts_at_idx');
    expect(indexes).toContain('bookings_customer_id_starts_at_idx');
    expect(indexes).toContain('bookings_business_id_starts_at_idx');
  });
});
