import { pgTable, integer, smallint, time, check } from 'drizzle-orm/pg-core';
import { staffMembers } from './staff-members.schema.js';
import { sql } from 'drizzle-orm';

export const workingHours = pgTable(
  'working_days',
  {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    staffId: integer('staff_id')
      .notNull()
      .references(() => staffMembers.id),
    weekday: smallint('weekday').notNull(),
    startTime: time('start_time').notNull(),
    endTime: time('end_time').notNull(),
  },
  (table) => [
    check(
      'weekday_between_0_and_6',
      sql`${table.weekday} >= 0 AND ${table.weekday} <= 6`,
    ),
    check(
      'working_days_end_after_start',
      sql`${table.endTime} > ${table.startTime}`,
    ),
  ],
);

export type WorkingHours = typeof workingHours.$inferSelect;
export type NewWorkingHours = typeof workingHours.$inferInsert;
