import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, eq, ne } from 'drizzle-orm';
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
import { workingHours } from '../../../database/schema/working-hours.schema.js';
import {
  NewTimeOff,
  timeOff,
} from '../../../database/schema/time-off.schema.js';
import { findConflictingTimeOff } from './time-off-overlap.js';

@Injectable()
export class TimeOffRepository {
  constructor(@InjectDrizzle() private readonly db: Database) {}

  async getWorkingHours(staffId: number, workingHoursId: number) {
    return this.db.query.workingHours.findFirst({
      where: { id: workingHoursId, staffId },
    });
  }

  async createTimeOff(
    businessId: number,
    staffId: number,
    data: Omit<NewTimeOff, 'staffId'>,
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
            'Cannot add time off to an inactive business',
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
            'Cannot add time off for an inactive staff member',
          );
        }

        if (data.workingHoursId !== null && data.workingHoursId !== undefined) {
          const [session] = await tx
            .select()
            .from(workingHours)
            .where(
              and(
                eq(workingHours.id, data.workingHoursId),
                eq(workingHours.staffId, staffId),
              ),
            )
            .for('update');

          if (!session) throw new NotFoundError('Working hours not found');
        }

        const existing = await tx
          .select()
          .from(timeOff)
          .where(eq(timeOff.staffId, staffId));

        const conflict = findConflictingTimeOff(existing, {
          startsAt: data.startsAt,
          endsAt: data.endsAt,
        });
        if (conflict) {
          throw new ConflictError(
            `Time off conflicts with an existing record starting at ${conflict.startsAt.toISOString()}`,
          );
        }

        const [created] = await tx
          .insert(timeOff)
          .values({ ...data, staffId })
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
    data: Omit<NewTimeOff, 'staffId'>,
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
            'Cannot update time off in an inactive business',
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
            'Cannot update time off for an inactive staff member',
          );
        }

        const [target] = await tx
          .select()
          .from(timeOff)
          .where(and(eq(timeOff.id, timeOffId), eq(timeOff.staffId, staffId)))
          .for('update');

        if (!target) throw new NotFoundError('Time off not found');

        if (data.workingHoursId !== null && data.workingHoursId !== undefined) {
          const [session] = await tx
            .select()
            .from(workingHours)
            .where(
              and(
                eq(workingHours.id, data.workingHoursId),
                eq(workingHours.staffId, staffId),
              ),
            )
            .for('update');

          if (!session) throw new NotFoundError('Working hours not found');
        }

        const existing = await tx
          .select()
          .from(timeOff)
          .where(and(eq(timeOff.staffId, staffId), ne(timeOff.id, timeOffId)));

        const conflict = findConflictingTimeOff(existing, {
          startsAt: data.startsAt,
          endsAt: data.endsAt,
        });
        if (conflict) {
          throw new ConflictError(
            `Time off conflicts with an existing record starting at ${conflict.startsAt.toISOString()}`,
          );
        }

        const [updated] = await tx
          .update(timeOff)
          .set(data)
          .where(and(eq(timeOff.id, timeOffId), eq(timeOff.staffId, staffId)))
          .returning();

        if (!updated) throw new NotFoundError('Time off not found');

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
}
