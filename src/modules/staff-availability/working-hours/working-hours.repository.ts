import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, eq, gt, ne } from 'drizzle-orm';
import { type Database } from '../../../database/database.js';
import {
  ConflictError,
  mapDatabaseError,
  NotFoundError,
} from '../../../common/errors/database.error.js';
import {
  InactiveBusinessError,
  InactiveStaffError,
} from '../../../common/errors/inactive.error.js';
import { businesses } from '../../../database/schema/businesses.schema.js';
import { staffMembers } from '../../../database/schema/staff-members.schema.js';
import { bookings } from '../../../database/schema/bookings.schema.js';
import { DateTime } from 'luxon';
import {
  NewWorkingHours,
  workingHours,
} from '../../../database/schema/working-hours.schema.js';
import { findConflictingWorkingHours } from './working-hours-overlap.js';
import { deriveTimeOffInterval } from '../time-off/time-off-interval.js';

@Injectable()
export class WorkingHoursRepository {
  constructor(@InjectDrizzle() private readonly db: Database) {}

  async createWorkingHours(businessId: number, data: NewWorkingHours) {
    try {
      return await this.db.transaction(async (tx) => {
        const [business] = await tx
          .select()
          .from(businesses)
          .where(eq(businesses.id, businessId))
          .for('update');

        if (!business) throw new NotFoundError('Business not found');
        if (!business.isActive) {
          throw new InactiveBusinessError(
            'Cannot add working hours to an inactive business',
          );
        }

        const [staff] = await tx
          .select()
          .from(staffMembers)
          .where(
            and(
              eq(staffMembers.id, data.staffId),
              eq(staffMembers.businessId, businessId),
            ),
          )
          .for('update');

        if (!staff) throw new NotFoundError('Staff member not found');
        if (!staff.isActive) {
          throw new InactiveStaffError(
            'Cannot add availability for an inactive staff member',
          );
        }

        const existing = await tx
          .select()
          .from(workingHours)
          .where(eq(workingHours.staffId, data.staffId));

        const conflict = findConflictingWorkingHours(existing, data);
        if (conflict) {
          throw new ConflictError(
            `Working hours conflict with an existing session ` +
              `(weekday ${conflict.weekday}, starts at minute ${conflict.startMinute})`,
          );
        }

        const [created] = await tx
          .insert(workingHours)
          .values(data)
          .returning();

        await this.assertConfirmedBookingsRemainCovered(
          tx,
          business.timezone,
          data.staffId,
          [...existing, created],
        );

        return created;
      });
    } catch (err) {
      if (err instanceof ConflictError) throw err;
      throw mapDatabaseError(err);
    }
  }

  async updateWorkingHours(
    businessId: number,
    staffId: number,
    workingHoursId: number,
    data: Omit<NewWorkingHours, 'staffId'>,
  ) {
    try {
      return await this.db.transaction(async (tx) => {
        const [business] = await tx
          .select()
          .from(businesses)
          .where(eq(businesses.id, businessId))
          .for('update');

        if (!business) throw new NotFoundError('Business not found');
        if (!business.isActive) {
          throw new InactiveBusinessError(
            'Cannot update working hours in an inactive business',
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
            'Cannot update availability for an inactive staff member',
          );
        }

        const [target] = await tx
          .select()
          .from(workingHours)
          .where(
            and(
              eq(workingHours.id, workingHoursId),
              eq(workingHours.staffId, staffId),
            ),
          )
          .for('update');

        if (!target) throw new NotFoundError('Working hours not found');

        const existing = await tx
          .select()
          .from(workingHours)
          .where(
            and(
              eq(workingHours.staffId, staffId),
              ne(workingHours.id, workingHoursId),
            ),
          );

        const conflict = findConflictingWorkingHours(existing, data);
        if (conflict) {
          throw new ConflictError(
            `Working hours conflict with an existing session ` +
              `(weekday ${conflict.weekday}, starts at minute ${conflict.startMinute})`,
          );
        }

        const [updated] = await tx
          .update(workingHours)
          .set(data)
          .where(
            and(
              eq(workingHours.id, workingHoursId),
              eq(workingHours.staffId, staffId),
            ),
          )
          .returning();

        if (!updated) throw new NotFoundError('Working hours not found');

        await this.assertConfirmedBookingsRemainCovered(
          tx,
          business.timezone,
          staffId,
          [...existing, updated],
        );

        return updated;
      });
    } catch (err) {
      if (err instanceof ConflictError) throw err;
      throw mapDatabaseError(err);
    }
  }

  async getStaffWorkingHours(staffId: number) {
    return this.db.query.workingHours.findMany({
      where: { staffId },
      orderBy: { weekday: 'asc', startMinute: 'asc' },
    });
  }

  async deleteWorkingHours(
    businessId: number,
    staffId: number,
    workingHoursId: number,
  ) {
    try {
      return await this.db.transaction(async (tx) => {
        const [business] = await tx
          .select()
          .from(businesses)
          .where(eq(businesses.id, businessId))
          .for('update');
        if (!business) throw new NotFoundError('Business not found');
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

        const [target] = await tx
          .select()
          .from(workingHours)
          .where(
            and(
              eq(workingHours.id, workingHoursId),
              eq(workingHours.staffId, staffId),
            ),
          )
          .for('update');
        if (!target) throw new NotFoundError('Working hours not found');
        const remaining = await tx
          .select()
          .from(workingHours)
          .where(
            and(
              eq(workingHours.staffId, staffId),
              ne(workingHours.id, workingHoursId),
            ),
          );
        await this.assertConfirmedBookingsRemainCovered(
          tx,
          business.timezone,
          staffId,
          remaining,
        );
        const [deleted] = await tx
          .delete(workingHours)
          .where(eq(workingHours.id, workingHoursId))
          .returning();
        return deleted;
      });
    } catch (err) {
      if (err instanceof ConflictError) throw err;
      throw mapDatabaseError(err);
    }
  }

  private async assertConfirmedBookingsRemainCovered(
    tx: Parameters<Parameters<Database['transaction']>[0]>[0],
    timezone: string,
    staffId: number,
    sessions: Array<{
      id?: number;
      staffId: number;
      weekday: number;
      startMinute: number;
      durationMinutes: number;
    }>,
  ) {
    const futureBookings = await tx
      .select({ startsAt: bookings.startsAt, endsAt: bookings.endsAt })
      .from(bookings)
      .where(
        and(
          eq(bookings.staffId, staffId),
          eq(bookings.status, 'confirmed'),
          gt(bookings.endsAt, new Date()),
        ),
      );

    for (const booking of futureBookings) {
      const localStart = DateTime.fromJSDate(booking.startsAt, { zone: timezone });
      const covered = [-1, 0].some((dayOffset) => {
        const sessionDate = localStart
          .startOf('day')
          .plus({ days: dayOffset })
          .toISODate()!;
        return sessions.some((session) => {
          if (session.weekday !== DateTime.fromISO(sessionDate, { zone: timezone }).weekday % 7) {
            return false;
          }
          const interval = deriveTimeOffInterval(sessionDate, session, timezone);
          return interval.startsAt <= booking.startsAt && interval.endsAt >= booking.endsAt;
        });
      });
      if (!covered) {
        throw new ConflictError(
          'Working-hours change conflicts with a confirmed booking',
        );
      }
    }
  }
}
