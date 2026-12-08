import { sql } from 'drizzle-orm';
import {
  pgTable,
  integer,
  varchar,
  timestamp,
  index,
  boolean,
  smallint,
  check,
} from 'drizzle-orm/pg-core';
import { users } from './users.schema.js';

export const businesses = pgTable(
  'businesses',
  {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    name: varchar('name', { length: 256 }).notNull(),
    handle: varchar('handle', { length: 256 }).unique().notNull(),
    address: varchar('address', { length: 256 }).notNull(),
    email: varchar('email', { length: 256 }),
    phone: varchar('phone', { length: 16 }),
    description: varchar('description', { length: 512 }),
    isActive: boolean('is_active').notNull().default(true),
    cancellationNoticeInMinutes: smallint(
      'cancellation_notice_in_minutes',
    ).notNull(),
    ownerId: integer('owner_id')
      .notNull()
      .references(() => users.id),
    createdAt: timestamp('created_at').notNull().defaultNow(),
    timezone: varchar('timezone', { length: 64 })
      .notNull()
      .default('Africa/Cairo'),
    updatedAt: timestamp('updated_at')
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    index('businesses_owner_id_idx').on(table.ownerId),
    // Database-level lowercase enforcement for checking
    index('businesses_email_lower_uidx').on(sql`lower(${table.email})`),
    check(
      'businesses_cancellation_notice_nonnegative',
      sql`${table.cancellationNoticeInMinutes} >= 0`,
    ),
  ],
);

export type Business = typeof businesses.$inferSelect;
export type NewBusiness = typeof businesses.$inferInsert;
