import { Injectable } from '@nestjs/common';
import { type Database } from '../../database/database.js';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, asc, eq, gte, gt, lt, lte } from 'drizzle-orm';
import { DateTime } from 'luxon';
import {
  ConflictError,
  mapDatabaseError,
  NotFoundError,
  ValidationError,
} from '../../common/errors/database.error.js';
import { businesses } from '../../database/schema/businesses.schema.js';
import { bookings, type Bookings } from '../../database/schema/bookings.schema.js';
import { services } from '../../database/schema/services.schema.js';
import { staffMembers } from '../../database/schema/staff-members.schema.js';
import { staffServices } from '../../database/schema/staff-services.schema.js';
import { timeOff } from '../../database/schema/time-off.schema.js';
import { workingHours } from '../../database/schema/working-hours.schema.js';
import { deriveTimeOffInterval } from '../staff-availability/time-off/time-off-interval.js';

export interface BookingListFilters {
  from?: Date;
  to?: Date;
  status?: Bookings['status'];
  page?: number;
  limit?: number;
}

type BookingActorScope =
  | { kind: 'customer'; customerId: number }
  | { kind: 'owner'; businessId: number }
  | { kind: 'staff'; businessId: number; staffId: number };

@Injectable()
export class BookingsRepository {
  constructor(@InjectDrizzle() private readonly db: Database) {}

  async create(input: {
    customerId: number;
    businessId: number;
    staffId: number;
    serviceId: number;
    startsAt: Date;
    customerNotes?: string | null;
  }): Promise<Bookings> {
    try {
      return await this.db.transaction(async (tx) => {
        const [business] = await tx
          .select()
          .from(businesses)
          .where(eq(businesses.id, input.businessId))
          .for('update');
        if (!business?.isActive) throw new NotFoundError('Business not found');

        const [service] = await tx
          .select()
          .from(services)
          .where(
            and(
              eq(services.id, input.serviceId),
              eq(services.businessId, input.businessId),
              eq(services.isActive, true),
            ),
          )
          .for('update');
        if (!service) throw new NotFoundError('Service not found for staff member');

        const [assignment] = await tx
          .select({ id: staffServices.id })
          .from(staffServices)
          .where(
            and(
              eq(staffServices.businessId, input.businessId),
              eq(staffServices.staffId, input.staffId),
              eq(staffServices.serviceId, input.serviceId),
            ),
          );
        if (!assignment) throw new NotFoundError('Service not found for staff member');

        const [staff] = await tx
          .select()
          .from(staffMembers)
          .where(
            and(
              eq(staffMembers.id, input.staffId),
              eq(staffMembers.businessId, input.businessId),
            ),
          )
          .for('update');
        if (!staff?.isActive) throw new NotFoundError('Staff member not found');

        const durationInMinutes = service.durationInMinutes;
        const endsAt = new Date(
          input.startsAt.getTime() + durationInMinutes * 60_000,
        );
        if (!Number.isFinite(input.startsAt.getTime()) || endsAt <= input.startsAt) {
          throw new ValidationError('Booking start time or service duration is invalid');
        }
        if (input.startsAt <= new Date()) {
          throw new ConflictError('Booking start time must be in the future');
        }

        const localStart = DateTime.fromJSDate(input.startsAt, {
          zone: business.timezone,
        });
        const localEnd = DateTime.fromJSDate(endsAt, { zone: business.timezone });
        const firstSessionDay = localStart.startOf('day').minus({ days: 1 });
        const lastSessionDay = localEnd.minus({ milliseconds: 1 }).startOf('day');
        let day = firstSessionDay;
        let containedInWorkingHours = false;

        while (day <= lastSessionDay) {
          const sessions = await tx
            .select()
            .from(workingHours)
            .where(
              and(
                eq(workingHours.staffId, input.staffId),
                eq(workingHours.weekday, day.weekday % 7),
              ),
            );
          for (const session of sessions) {
            const interval = deriveTimeOffInterval(
              day.toISODate()!,
              session,
              business.timezone,
            );
            if (
              interval.startsAt.getTime() <= input.startsAt.getTime() &&
              interval.endsAt.getTime() >= endsAt.getTime()
            ) {
              containedInWorkingHours = true;
              break;
            }
          }
          if (containedInWorkingHours) break;
          day = day.plus({ days: 1 });
        }
        if (!containedInWorkingHours) {
          throw new ConflictError('Booking must fit within the staff working hours');
        }

        const [timeOffConflict] = await tx
          .select({ id: timeOff.id })
          .from(timeOff)
          .where(
            and(
              eq(timeOff.staffId, input.staffId),
              lt(timeOff.startsAt, endsAt),
              gt(timeOff.endsAt, input.startsAt),
            ),
          )
          .limit(1);
        if (timeOffConflict) {
          throw new ConflictError('Booking overlaps staff time off');
        }

        const [created] = await tx
          .insert(bookings)
          .values({
            customerId: input.customerId,
            businessId: input.businessId,
            staffId: input.staffId,
            serviceId: input.serviceId,
            startsAt: input.startsAt,
            endsAt,
            price: service.price,
            customer_notes: input.customerNotes ?? null,
          })
          .returning();

        return created;
      });
    } catch (error) {
      if (
        error instanceof ConflictError ||
        error instanceof NotFoundError ||
        error instanceof ValidationError
      ) {
        throw error;
      }
      throw mapDatabaseError(error);
    }
  }

  async reschedule(input: {
    bookingId: number;
    startsAt: Date;
    actorScope: BookingActorScope;
  }): Promise<Bookings> {
    try {
      return await this.db.transaction(async (tx) => {
        const actorConditions = [eq(bookings.id, input.bookingId)];
        if (input.actorScope.kind === 'customer') {
          actorConditions.push(eq(bookings.customerId, input.actorScope.customerId));
        } else {
          actorConditions.push(eq(bookings.businessId, input.actorScope.businessId));
          if (input.actorScope.kind === 'staff') {
            actorConditions.push(eq(bookings.staffId, input.actorScope.staffId));
          }
        }

        let [booking] = await tx
          .select()
          .from(bookings)
          .where(and(...actorConditions));
        if (!booking) throw new NotFoundError('Booking not found');
        const bookingSnapshot = booking;
        let [business] = await tx
          .select()
          .from(businesses)
          .where(eq(businesses.id, bookingSnapshot.businessId))
          .for('update');
        if (!business) throw new NotFoundError('Business not found');
        const [service] = await tx
          .select()
          .from(services)
          .where(
            and(
              eq(services.id, bookingSnapshot.serviceId),
              eq(services.businessId, bookingSnapshot.businessId),
              eq(services.isActive, true),
            ),
          )
          .for('update');
        if (!service) throw new ConflictError('Booking service is no longer available');
        const [assignment] = await tx
          .select({ id: staffServices.id })
          .from(staffServices)
          .where(
            and(
              eq(staffServices.businessId, bookingSnapshot.businessId),
              eq(staffServices.staffId, bookingSnapshot.staffId),
              eq(staffServices.serviceId, bookingSnapshot.serviceId),
            ),
          );
        if (!assignment) throw new ConflictError('Booking service is no longer available');
        let [staff] = await tx
          .select()
          .from(staffMembers)
          .where(
            and(
              eq(staffMembers.id, bookingSnapshot.staffId),
              eq(staffMembers.businessId, bookingSnapshot.businessId),
            ),
          )
          .for('update');
        if (!staff) throw new NotFoundError('Staff member not found');
        [booking] = await tx
          .select()
          .from(bookings)
          .where(and(...actorConditions))
          .for('update');
        if (!booking) throw new NotFoundError('Booking not found');
        [business] = await tx
          .select()
          .from(businesses)
          .where(eq(businesses.id, booking.businessId))
          .for('update');
        if (!business) throw new NotFoundError('Booking not found');
        [staff] = await tx
          .select()
          .from(staffMembers)
          .where(and(eq(staffMembers.id, booking.staffId), eq(staffMembers.businessId, booking.businessId)))
          .for('update');
        if (!staff) throw new NotFoundError('Staff member not found');
        [booking] = await tx
          .select()
          .from(bookings)
          .where(and(...actorConditions))
          .for('update');
        if (!booking) throw new NotFoundError('Booking not found');
        if (booking.status !== 'confirmed') {
          throw new ConflictError('Only confirmed bookings can be rescheduled');
        }
        if (input.actorScope.kind === 'customer') {
          const cutoffAt = new Date(
            booking.startsAt.getTime() - business.cancellationNoticeInMinutes * 60_000,
          );
          if (new Date() >= cutoffAt) {
            throw new ConflictError('Booking is inside the cancellation notice period');
          }
        }
        if (!Number.isFinite(input.startsAt.getTime()) || input.startsAt <= new Date()) {
          throw new ValidationError('Booking start time must be in the future');
        }

        if (!business?.isActive) throw new NotFoundError('Business not found');
        if (!staff?.isActive) throw new NotFoundError('Staff member not found');
        const endsAt = new Date(
          input.startsAt.getTime() + service.durationInMinutes * 60_000,
        );
        const localStart = DateTime.fromJSDate(input.startsAt, { zone: business.timezone });
        const localEnd = DateTime.fromJSDate(endsAt, { zone: business.timezone });
        const firstSessionDay = localStart.startOf('day').minus({ days: 1 });
        const lastSessionDay = localEnd.minus({ milliseconds: 1 }).startOf('day');
        let day = firstSessionDay;
        let contained = false;
        while (day <= lastSessionDay) {
          const sessions = await tx
            .select()
            .from(workingHours)
            .where(
              and(
                eq(workingHours.staffId, booking.staffId),
                eq(workingHours.weekday, day.weekday % 7),
              ),
            );
          for (const session of sessions) {
            const interval = deriveTimeOffInterval(day.toISODate()!, session, business.timezone);
            if (interval.startsAt <= input.startsAt && interval.endsAt >= endsAt) {
              contained = true;
              break;
            }
          }
          if (contained) break;
          day = day.plus({ days: 1 });
        }
        if (!contained) throw new ConflictError('Booking must fit within the staff working hours');

        const [timeOffConflict] = await tx
          .select({ id: timeOff.id })
          .from(timeOff)
          .where(
            and(
              eq(timeOff.staffId, booking.staffId),
              lt(timeOff.startsAt, endsAt),
              gt(timeOff.endsAt, input.startsAt),
            ),
          )
          .limit(1);
        if (timeOffConflict) throw new ConflictError('Booking overlaps staff time off');

        const [updated] = await tx
          .update(bookings)
          .set({ startsAt: input.startsAt, endsAt })
          .where(eq(bookings.id, booking.id))
          .returning();
        return updated;
      });
    } catch (error) {
      if (
        error instanceof ConflictError ||
        error instanceof NotFoundError ||
        error instanceof ValidationError
      ) {
        throw error;
      }
      throw mapDatabaseError(error);
    }
  }

  async setStatus(input: {
    bookingId: number;
    status: Bookings['status'];
    actorScope: BookingActorScope;
    cancellationReason?: string | null;
  }): Promise<Bookings> {
    try {
      const conditions = [eq(bookings.id, input.bookingId)];
      if (input.actorScope.kind === 'customer') {
        conditions.push(eq(bookings.customerId, input.actorScope.customerId));
      } else {
        conditions.push(eq(bookings.businessId, input.actorScope.businessId));
        if (input.actorScope.kind === 'staff') {
          conditions.push(eq(bookings.staffId, input.actorScope.staffId));
        }
      }

      return await this.db.transaction(async (tx) => {
        let [booking] = await tx
          .select()
          .from(bookings)
          .where(and(...conditions));
        if (!booking) throw new NotFoundError('Booking not found');
        const bookingSnapshot = booking;
        const [business] = await tx
          .select()
          .from(businesses)
          .where(eq(businesses.id, bookingSnapshot.businessId))
          .for('update');
        let [staff] = await tx
          .select()
          .from(staffMembers)
          .where(
            and(
              eq(staffMembers.id, bookingSnapshot.staffId),
              eq(staffMembers.businessId, bookingSnapshot.businessId),
            ),
          )
          .for('update');
        if (!business || !staff) throw new NotFoundError('Booking not found');
        [booking] = await tx
          .select()
          .from(bookings)
          .where(and(...conditions))
          .for('update');
        if (!booking) throw new NotFoundError('Booking not found');
        [staff] = await tx
          .select()
          .from(staffMembers)
          .where(
            and(
              eq(staffMembers.id, booking.staffId),
              eq(staffMembers.businessId, booking.businessId),
            ),
          )
          .for('update');
        if (!staff) throw new NotFoundError('Booking not found');
        if (
          input.actorScope.kind === 'customer' &&
          input.status === 'cancelled'
        ) {
          const [policyBusiness] = await tx
            .select()
            .from(businesses)
            .where(eq(businesses.id, booking.businessId));
          if (!policyBusiness) throw new NotFoundError('Booking not found');
          const cutoffAt = new Date(
            booking.startsAt.getTime() - policyBusiness.cancellationNoticeInMinutes * 60_000,
          );
          if (new Date() >= cutoffAt) {
            throw new ConflictError('Booking is inside the cancellation notice period');
          }
        }
        if (
          booking.status !== 'confirmed' ||
          !['cancelled', 'completed', 'no_show'].includes(input.status)
        ) {
          throw new ConflictError('Booking status transition is not allowed');
        }
        if (
          (input.status === 'completed' || input.status === 'no_show') &&
          booking.startsAt > new Date()
        ) {
          throw new ConflictError('A future booking cannot be completed or marked no-show');
        }
        const [updated] = await tx
          .update(bookings)
          .set({
            status: input.status,
            ...(input.status === 'cancelled'
              ? {
                  cancelledAt: new Date(),
                  cancellationReason: input.cancellationReason ?? null,
                }
              : {}),
          })
          .where(eq(bookings.id, booking.id))
          .returning();
        return updated;
      });
    } catch (error) {
      if (error instanceof ConflictError || error instanceof NotFoundError) throw error;
      throw mapDatabaseError(error);
    }
  }

  findCustomerBookings(customerId: number, filters: BookingListFilters = {}) {
    return this.listScoped(
      [eq(bookings.customerId, customerId)],
      filters,
    );
  }

  findBusinessBookings(businessId: number, filters: BookingListFilters = {}) {
    return this.listScoped([eq(bookings.businessId, businessId)], filters);
  }

  findStaffBookings(
    businessId: number,
    staffId: number,
    filters: BookingListFilters = {},
  ) {
    return this.listScoped(
      [eq(bookings.businessId, businessId), eq(bookings.staffId, staffId)],
      filters,
    );
  }

  async findCustomerBooking(
    customerId: number,
    bookingId: number,
  ): Promise<Bookings | undefined> {
      const [booking] = await this.db
        .select()
        .from(bookings)
        .where(and(eq(bookings.id, bookingId), eq(bookings.customerId, customerId)))
        .limit(1);
    return booking;
  }

  async findBusinessBooking(
    businessId: number,
    bookingId: number,
  ): Promise<Bookings | undefined> {
    const [booking] = await this.db
      .select()
      .from(bookings)
      .where(and(eq(bookings.id, bookingId), eq(bookings.businessId, businessId)))
      .limit(1);
    return booking;
  }

  async findStaffBooking(
    businessId: number,
    staffId: number,
    bookingId: number,
  ): Promise<Bookings | undefined> {
    const [booking] = await this.db
      .select()
      .from(bookings)
      .where(
        and(
          eq(bookings.id, bookingId),
          eq(bookings.businessId, businessId),
          eq(bookings.staffId, staffId),
        ),
      )
      .limit(1);
    return booking;
  }

  async getBookingCancellationContext(
    bookingId: number,
    customerId: number,
  ): Promise<{ booking: Bookings; cancellationNoticeInMinutes: number }> {
    const [result] = await this.db
      .select({
        booking: bookings,
        cancellationNoticeInMinutes: businesses.cancellationNoticeInMinutes,
      })
      .from(bookings)
      .innerJoin(businesses, eq(bookings.businessId, businesses.id))
      .where(and(eq(bookings.id, bookingId), eq(bookings.customerId, customerId)))
      .limit(1);
    if (!result) throw new NotFoundError('Booking not found');
    return result;
  }

  async getBookingStatus(bookingId: number) {
    const [booking] = await this.db
      .select()
      .from(bookings)
      .where(eq(bookings.id, bookingId))
      .limit(1);
    return booking;
  }

  private listScoped(
    scope: ReturnType<typeof eq>[],
    filters: BookingListFilters,
  ) {
    const conditions = [...scope];
    if (filters.from) conditions.push(gte(bookings.startsAt, filters.from));
    if (filters.to) conditions.push(lte(bookings.startsAt, filters.to));
    if (filters.status) conditions.push(eq(bookings.status, filters.status));
    const page = Math.max(1, Math.floor(filters.page ?? 1));
    const limit = Math.min(100, Math.max(1, Math.floor(filters.limit ?? 20)));
    return this.db
      .select()
      .from(bookings)
      .where(and(...conditions))
      .orderBy(asc(bookings.startsAt), asc(bookings.id))
      .limit(limit)
      .offset((page - 1) * limit);
  }
}
