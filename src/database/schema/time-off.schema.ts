import {
  integer,
  pgTable,
  timestamp,
  check,
  index,
  foreignKey,
  pgEnum,
} from 'drizzle-orm/pg-core';
import { staffMembers } from './staff-members.schema.js';
import { workingHours } from './working-hours.schema.js';
import { sql } from 'drizzle-orm';

export const timeOffReasonEnum = pgEnum('time_off_reason', [
  'sick',
  'vacation',
  'personal',
]);

export const timeOff = pgTable(
  'time_off',
  {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    staffId: integer('staff_id')
      .notNull()
      .references(() => staffMembers.id),
    // Every time-off record is derived from one of the staff member's
    // working-hours sessions.
    workingHoursId: integer('working_hours_id').notNull(),
    reason: timeOffReasonEnum().default('vacation').notNull(),
    // Concrete UTC interval derived from the business-local date and the
    // working-hours session.
    startsAt: timestamp('starts_at', { withTimezone: true }).notNull(),
    endsAt: timestamp('ends_at', { withTimezone: true }).notNull(),
    createdAt: timestamp('created_at').notNull().defaultNow(),
  },
  (table) => [
    index('time_off_staff_id_starts_at_idx').on(table.staffId, table.startsAt),
    index('time_off_working_hours_id_idx').on(table.workingHoursId),
    check(
      'time_off_ends_after_starting',
      sql`${table.endsAt} > ${table.startsAt}`,
    ),
    foreignKey({
      name: 'time_off_staff_working_hours_fk',
      columns: [table.staffId, table.workingHoursId],
      foreignColumns: [workingHours.staffId, workingHours.id],
    }),
  ],
);

export type TimeOff = typeof timeOff.$inferSelect;
export type NewTimeOff = typeof timeOff.$inferInsert;
