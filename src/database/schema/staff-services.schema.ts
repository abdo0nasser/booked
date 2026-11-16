import { pgTable, integer, uniqueIndex, foreignKey } from 'drizzle-orm/pg-core';
import { services } from './services.schema.js';
import { staffMembers } from './staff-members.schema.js';
import { businesses } from './businesses.schema.js';

export const staffServices = pgTable(
  'staff_services',
  {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    serviceId: integer('service_id')
      .notNull()
      .references(() => services.id),
    staffId: integer('staff_id')
      .notNull()
      .references(() => staffMembers.id),
    businessId: integer('business_id')
      .notNull()
      .references(() => businesses.id),
  },
  (table) => [
    uniqueIndex('staff_services_staff_id_service_id_idx').on(
      table.staffId,
      table.serviceId,
    ),
    foreignKey({
      name: 'staff_services_business_staff_fk',
      columns: [table.businessId, table.staffId],
      foreignColumns: [staffMembers.businessId, staffMembers.id],
    }), 
    foreignKey({
      name: 'staff_services_business_service_fk',
      columns: [table.businessId, table.serviceId],
      foreignColumns: [services.businessId, services.id],
    }),
  ],
);

export type StaffService = typeof staffServices.$inferSelect;
export type NewStaffService = typeof staffServices.$inferInsert;
