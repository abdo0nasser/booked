import {
  pgTable,
  integer,
  smallint,
  check,
  index,
  unique,
} from 'drizzle-orm/pg-core';
import { staffMembers } from './staff-members.schema.js';
import { sql } from 'drizzle-orm';

export const workingHours = pgTable(
  'working_hours',
  {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    staffId: integer('staff_id')
      .notNull()
      .references(() => staffMembers.id),
    // 0 = Sunday, 6 = Saturday (matches JS Date.getDay()).
    // This is the weekday on which the interval starts.
    weekday: smallint('weekday').notNull(),
    // Minutes from midnight: 0 = 00:00, 1439 = 23:59.
    startMinute: smallint('start_minute').notNull(),
    // Length of the interval in minutes. It may cross midnight into the next
    // weekday; end = startMinute + durationMinutes.
    durationMinutes: smallint('duration_minutes').notNull(),
  },
  (table) => [
    unique('working_hours_staff_id_id_unique').on(table.staffId, table.id),
    index('working_hours_staff_id_idx').on(table.staffId),
    check(
      'working_hours_weekday_between_0_and_6',
      sql`${table.weekday} >= 0 AND ${table.weekday} <= 6`,
    ),
    check(
      'working_hours_start_minute_range',
      sql`${table.startMinute} >= 0 AND ${table.startMinute} < 1440`,
    ),
    check('working_hours_duration_positive', sql`${table.durationMinutes} > 0`),
    check(
      'working_hours_duration_at_most_one_day',
      sql`${table.durationMinutes} <= 1440`,
    ),
    check(
      'working_hours_end_within_next_day',
      sql`${table.startMinute} + ${table.durationMinutes} <= 2880`,
    ),
  ],
);

export type WorkingHours = typeof workingHours.$inferSelect;
export type NewWorkingHours = typeof workingHours.$inferInsert;
