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
    // Nullable: whole-session time off points at the selected working-hours
    // row; custom intervals leave this null.
    workingHoursId: integer('working_hours_id'),
    reason: timeOffReasonEnum().default('vacation').notNull(),
    // Concrete local interval. A full-day absence is
    // [date 00:00, next date 00:00).
    startsAt: timestamp('starts_at').notNull(),
    endsAt: timestamp('ends_at').notNull(),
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
