import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, eq, gt, lt } from 'drizzle-orm';
import { DateTime } from 'luxon';
import { type Database } from '../../database/database.js';
import { businesses } from '../../database/schema/businesses.schema.js';
import { staffMembers } from '../../database/schema/staff-members.schema.js';
import { timeOff } from '../../database/schema/time-off.schema.js';
import { ValidationError } from '../../common/errors/database.error.js';

@Injectable()
export class StaffAvailabilityRepository {
  constructor(@InjectDrizzle() private readonly db: Database) {}

  async getStaffDayData(businessId: number, staffId: number, date: string) {
    const [business] = await this.db
      .select()
      .from(businesses)
      .where(eq(businesses.id, businessId));

    if (!business || !business.isActive) {
      throw new NotFoundException('Business not found');
    }

    const [staff] = await this.db
      .select()
      .from(staffMembers)
      .where(
        and(
          eq(staffMembers.id, staffId),
          eq(staffMembers.businessId, businessId),
        ),
      );

    if (!staff || !staff.isActive) {
      throw new NotFoundException('Staff member not found');
    }

    const localDayStart = DateTime.fromISO(date, { zone: business.timezone });
    if (!localDayStart.isValid || localDayStart.toISODate() !== date) {
      throw new ValidationError(`Invalid calendar date or timezone: ${date}`);
    }
    const sessions = await this.db.query.workingHours.findMany({
      where: { staffId, weekday: localDayStart.weekday % 7 },
      orderBy: { startMinute: 'asc' },
    });

    const timeOffStart = localDayStart
      .startOf('day')
      .minus({ days: 1 })
      .toUTC()
      .toJSDate();
    const timeOffEnd = localDayStart
      .startOf('day')
      .plus({ days: 2 })
      .toUTC()
      .toJSDate();

    const timeOffRecords = await this.db
      .select({ startsAt: timeOff.startsAt, endsAt: timeOff.endsAt })
      .from(timeOff)
      .where(
        and(
          eq(timeOff.staffId, staffId),
          lt(timeOff.startsAt, timeOffEnd),
          gt(timeOff.endsAt, timeOffStart),
        ),
      );

    return {
      timezone: business.timezone,
      sessions,
      timeOff: timeOffRecords,
    };
  }
}
