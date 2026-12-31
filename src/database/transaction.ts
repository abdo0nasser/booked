import { and, eq, gt } from 'drizzle-orm';
import type { Database } from './database.js';
import { bookings } from './schema/bookings.schema.js';
import { businesses } from './schema/businesses.schema.js';
import { services } from './schema/services.schema.js';
import { staffMembers } from './schema/staff-members.schema.js';

export type Transaction = Parameters<Parameters<Database['transaction']>[0]>[0];

/*
 * Row-lock helpers. Every mutation that can change availability must take
 * its locks in the same order so concurrent mutations serialize instead of
 * deadlocking:
 *
 *   business -> service -> staff member -> (booking | working hours | ...)
 *
 * Each helper returns the locked row, or undefined when it does not exist.
 */

export async function lockBusiness(tx: Transaction, businessId: number) {
  const [business] = await tx
    .select()
    .from(businesses)
    .where(eq(businesses.id, businessId))
    .for('update');
  return business;
}

export async function lockService(
  tx: Transaction,
  businessId: number,
  serviceId: number,
) {
  const [service] = await tx
    .select()
    .from(services)
    .where(and(eq(services.id, serviceId), eq(services.businessId, businessId)))
    .for('update');
  return service;
}

export async function lockStaffMember(
  tx: Transaction,
  businessId: number,
  staffId: number,
) {
  const [staff] = await tx
    .select()
    .from(staffMembers)
    .where(
      and(
        eq(staffMembers.id, staffId),
        eq(staffMembers.businessId, businessId),
      ),
    )
    .for('update');
  return staff;
}

/** True when a confirmed booking that has not ended yet matches the filter. */
export async function hasConfirmedFutureBooking(
  tx: Transaction,
  filter: { businessId?: number; staffId?: number; serviceId?: number },
): Promise<boolean> {
  const conditions = [
    eq(bookings.status, 'confirmed'),
    gt(bookings.endsAt, new Date()),
  ];
  if (filter.businessId !== undefined) {
    conditions.push(eq(bookings.businessId, filter.businessId));
  }
  if (filter.staffId !== undefined) {
    conditions.push(eq(bookings.staffId, filter.staffId));
  }
  if (filter.serviceId !== undefined) {
    conditions.push(eq(bookings.serviceId, filter.serviceId));
  }
  const [found] = await tx
    .select({ id: bookings.id })
    .from(bookings)
    .where(and(...conditions))
    .limit(1);
  return found !== undefined;
}
