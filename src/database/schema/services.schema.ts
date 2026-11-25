import {
  pgTable,
  integer,
  varchar,
  timestamp,
  boolean,
  smallint,
  check,
  unique,
} from 'drizzle-orm/pg-core';
import { businesses } from './businesses.schema.js';
import { sql } from 'drizzle-orm';

export const services = pgTable(
  'services',
  {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    businessId: integer('business_id')
      .notNull()
      .references(() => businesses.id),
    name: varchar('name', { length: 64 }).notNull(),
    description: varchar('description', { length: 512 }).notNull(),
    price: integer('price').notNull(),
    durationInMinutes: smallint('duration_in_minutes').notNull(),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at').notNull().defaultNow(),
    updatedAt: timestamp('updated_at')
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    // Target for the composite (business_id, service_id) foreign keys in
    // bookings and staff_services; the primary key alone cannot satisfy them.
    unique('services_business_id_id_unique').on(table.businessId, table.id),
    unique('services_business_id_name_unique').on(table.businessId, table.name),
    check('service_price_nonnegative', sql`${table.price} >= 0`),
    check(
      'service_duration_in_minutes_nonnegative',
      sql`${table.durationInMinutes} >= 0`,
    ),
  ],
);

export type Service = typeof services.$inferSelect;
export type NewService = typeof services.$inferInsert;
