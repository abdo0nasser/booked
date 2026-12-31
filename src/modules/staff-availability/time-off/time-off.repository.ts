import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, eq, gt, lt, ne } from 'drizzle-orm';
import { type Database } from '../../../database/database.js';
import {
  ConflictError,
  mapDatabaseError,
  NotFoundError,
  ValidationError,
} from '../../../common/errors/database.error.js';
import {
  InactiveBusinessError,
  InactiveStaffError,
} from '../../../common/errors/inactive.error.js';
import { businesses } from '../../../database/schema/businesses.schema.js';
import { staffMembers } from '../../../database/schema/staff-members.schema.js';
import { workingHours } from '../../../database/schema/working-hours.schema.js';
import {
  NewTimeOff,
  timeOff,
} from '../../../database/schema/time-off.schema.js';
import { bookings } from '../../../database/schema/bookings.schema.js';
import { deriveTimeOffInterval } from './time-off-interval.js';

interface TimeOffInput {
  workingHoursId: number;
  date: string;
  reason: NewTimeOff['reason'];
}

@Injectable()
export class TimeOffRepository {
  constructor(@InjectDrizzle() private readonly db: Database) {}

  async createTimeOff(businessId: number, staffId: number, data: TimeOffInput) {
    try {
      return await this.db.transaction(async (tx) => {
        const business = await this.lockActiveBusinessAndStaff(
          tx,
          businessId,
          staffId,
          'record',
        );

        const session = await this.lockSession(
          tx,
          staffId,
          data.workingHoursId,
        );
        const { startsAt, endsAt } = this.deriveInterval(
          session,
          data.date,
          business.timezone,
        );

        await this.assertNoOverlap(tx, staffId, startsAt, endsAt);
        await this.assertNoConfirmedBookingOverlap(
          tx,
          staffId,
          startsAt,
          endsAt,
        );

        const [created] = await tx
          .insert(timeOff)
          .values({
            staffId,
            workingHoursId: data.workingHoursId,
            reason: data.reason,
            startsAt,
            endsAt,
          })
          .returning();

        return created;
      });
    } catch (err) {
      throw mapDatabaseError(err);
    }
  }

  async updateTimeOff(
    businessId: number,
    staffId: number,
    timeOffId: number,
    data: TimeOffInput,
  ) {
    try {
      return await this.db.transaction(async (tx) => {
        const business = await this.lockActiveBusinessAndStaff(
          tx,
          businessId,
          staffId,
          'update',
        );

        const [target] = await tx
          .select({ id: timeOff.id })
          .from(timeOff)
          .where(and(eq(timeOff.id, timeOffId), eq(timeOff.staffId, staffId)))
          .for('update');

        if (!target) throw new NotFoundError('Time off not found');

        const session = await this.lockSession(
          tx,
          staffId,
          data.workingHoursId,
        );
        const { startsAt, endsAt } = this.deriveInterval(
          session,
          data.date,
          business.timezone,
        );

        await this.assertNoOverlap(tx, staffId, startsAt, endsAt, timeOffId);
        await this.assertNoConfirmedBookingOverlap(
          tx,
          staffId,
          startsAt,
          endsAt,
        );

        const [updated] = await tx
          .update(timeOff)
          .set({
            workingHoursId: data.workingHoursId,
            reason: data.reason,
            startsAt,
            endsAt,
          })
          .where(and(eq(timeOff.id, timeOffId), eq(timeOff.staffId, staffId)))
          .returning();

        return updated;
      });
    } catch (err) {
      throw mapDatabaseError(err);
    }
  }

  async getStaffTimeOff(staffId: number) {
    return this.db.query.timeOff.findMany({
      where: { staffId },
      orderBy: { startsAt: 'asc' },
    });
  }

  async deleteTimeOff(staffId: number, timeOffId: number) {
    try {
      const [deleted] = await this.db
        .delete(timeOff)
        .where(and(eq(timeOff.id, timeOffId), eq(timeOff.staffId, staffId)))
        .returning();

      if (!deleted) throw new NotFoundError('Time off not found');

      return deleted;
    } catch (err) {
      throw mapDatabaseError(err);
    }
  }

  private async lockActiveBusinessAndStaff(
    tx: Parameters<Parameters<Database['transaction']>[0]>[0],
    businessId: number,
    staffId: number,
    action: 'record' | 'update',
  ) {
    const [business] = await tx
      .select()
      .from(businesses)
      .where(eq(businesses.id, businessId))
      .for('update');

    if (!business) throw new NotFoundError('Business not found');
    if (!business.isActive) {
      throw new InactiveBusinessError(
        `Cannot ${action} time off in an inactive business`,
      );
    }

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

    if (!staff) throw new NotFoundError('Staff member not found');
    if (!staff.isActive) {
      throw new InactiveStaffError(
        `Cannot ${action} time off for an inactive staff member`,
      );
    }

    return business;
  }

  private async lockSession(
    tx: Parameters<Parameters<Database['transaction']>[0]>[0],
    staffId: number,
    workingHoursId: number,
  ) {
    const [session] = await tx
      .select()
      .from(workingHours)
      .where(
        and(
          eq(workingHours.id, workingHoursId),
          eq(workingHours.staffId, staffId),
        ),
      )
      .for('update');

    if (!session) throw new NotFoundError('Working hours not found');

    return session;
  }

  private deriveInterval(
    session: {
      weekday: number;
      startMinute: number;
      durationMinutes: number;
    },
    date: string,
    timeZone: string,
  ) {
    const interval = deriveTimeOffInterval(date, session, timeZone);

    if (interval.weekday !== session.weekday) {
      throw new ValidationError(
        'Time-off date does not fall on the weekday of the selected working-hours session',
      );
    }

    return interval;
  }

  private async assertNoOverlap(
    tx: Parameters<Parameters<Database['transaction']>[0]>[0],
    staffId: number,
    startsAt: Date,
    endsAt: Date,
    excludeTimeOffId?: number,
  ) {
    const conditions = [
      eq(timeOff.staffId, staffId),
      lt(timeOff.startsAt, endsAt),
      gt(timeOff.endsAt, startsAt),
    ];

    if (excludeTimeOffId !== undefined) {
      conditions.push(ne(timeOff.id, excludeTimeOffId));
    }

    const [conflict] = await tx
      .select({ id: timeOff.id })
      .from(timeOff)
      .where(and(...conditions))
      .limit(1);

    if (conflict) {
      throw new ConflictError(
        'Time off overlaps an existing record for this staff member',
      );
    }
  }

  private async assertNoConfirmedBookingOverlap(
    tx: Parameters<Parameters<Database['transaction']>[0]>[0],
    staffId: number,
    startsAt: Date,
    endsAt: Date,
  ) {
    const [conflict] = await tx
      .select({ id: bookings.id })
      .from(bookings)
      .where(
        and(
          eq(bookings.staffId, staffId),
          eq(bookings.status, 'confirmed'),
          lt(bookings.startsAt, endsAt),
          gt(bookings.endsAt, startsAt),
          gt(bookings.endsAt, new Date()),
        ),
      )
      .limit(1);
    if (conflict) {
      throw new ConflictError('Time off conflicts with a confirmed booking');
    }
  }
}
