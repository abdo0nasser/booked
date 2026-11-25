import {
  pgTable,
  integer,
  varchar,
  timestamp,
  boolean,
  uniqueIndex,
  unique,
} from 'drizzle-orm/pg-core';
import { users } from './users.schema.js';
import { businesses } from './businesses.schema.js';

export const staffMembers = pgTable(
  'staff_members',
  {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    businessId: integer('business_id')
      .notNull()
      .references(() => businesses.id),
    userId: integer('user_id')
      .notNull()
      .references(() => users.id),
    displayName: varchar('display_name', { length: 256 }).notNull(),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at').notNull().defaultNow(),
    updatedAt: timestamp('updated_at')
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    unique('staff_business_id_id_unique').on(table.businessId, table.id),
    uniqueIndex('staff_business_id_user_id_idx').on(
      table.businessId,
      table.userId,
    ),
  ],
);

export type StaffMember = typeof staffMembers.$inferSelect;
export type NewStaffMember = typeof staffMembers.$inferInsert;
