import {
  pgTable,
  integer,
  index,
  timestamp,
  varchar,
  pgEnum,
  check,
  foreignKey,
} from 'drizzle-orm/pg-core';
import { services } from './services.schema.js';
import { staffMembers } from './staff-members.schema.js';
import { businesses } from './businesses.schema.js';
import { users } from './users.schema.js';
import { sql } from 'drizzle-orm';

export const bookingStatusEnum = pgEnum('booking_status', [
  'confirmed',
  'completed',
  'cancelled',
  'no_show',
]);

export const bookings = pgTable(
  'bookings',
  {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    customerId: integer('customer_id')
      .notNull()
      .references(() => users.id),
    businessId: integer('business_id')
      .notNull()
      .references(() => businesses.id),
    staffId: integer('staff_id')
      .notNull()
      .references(() => staffMembers.id),
    serviceId: integer('service_id')
      .notNull()
      .references(() => services.id),
    startsAt: timestamp('starts_at', { withTimezone: true }).notNull(),
    endsAt: timestamp('ends_at', { withTimezone: true }).notNull(),
    price: integer('price').notNull(),
    customer_notes: varchar('customer_notes', { length: 512 }),
    cancelledAt: timestamp('cancelled_at', { withTimezone: true }),
    cancellationReason: varchar('cancellation_reason', { length: 512 }),
    createdAt: timestamp('created_at').notNull().defaultNow(),
    status: bookingStatusEnum('status').default('confirmed').notNull(),
    updatedAt: timestamp('updated_at')
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    index('bookings_staff_id_starts_at_idx').on(table.staffId, table.startsAt),
    index('bookings_customer_id_starts_at_idx').on(
      table.customerId,
      table.startsAt,
    ),
    index('bookings_business_id_starts_at_idx').on(
      table.businessId,
      table.startsAt,
    ),
    check('booking_price_nonnegative', sql`${table.price} >= 0`),
    check(
      'booking_ends_after_starting',
      sql`${table.endsAt} > ${table.startsAt}`,
    ),
    foreignKey({
      name: 'bookings_business_staff_fk',
      columns: [table.businessId, table.staffId],
      foreignColumns: [staffMembers.businessId, staffMembers.id],
    }),
    foreignKey({
      name: 'bookings_business_service_fk',
      columns: [table.businessId, table.serviceId],
      foreignColumns: [services.businessId, services.id],
    }),
  ],
);

export type Bookings = typeof bookings.$inferSelect;
export type NewBookings = typeof bookings.$inferInsert;
