import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, eq, gt, lt } from 'drizzle-orm';
import { DateTime } from 'luxon';
import { type Database } from '../../database/database.js';
import { businesses } from '../../database/schema/businesses.schema.js';
import { staffMembers } from '../../database/schema/staff-members.schema.js';
import { timeOff } from '../../database/schema/time-off.schema.js';
import { services } from '../../database/schema/services.schema.js';
import { staffServices } from '../../database/schema/staff-services.schema.js';
import { bookings } from '../../database/schema/bookings.schema.js';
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
    const previousDate = localDayStart.minus({ days: 1 });
    const rawSessions = await this.db.query.workingHours.findMany({
      where: {
        staffId,
        weekday: { in: [previousDate.weekday % 7, localDayStart.weekday % 7] },
      },
      orderBy: { startMinute: 'asc' },
    });
    const sessions = rawSessions.map((session) => ({
      ...session,
      sessionDate:
        session.weekday === previousDate.weekday % 7
          ? previousDate.toISODate()!
          : localDayStart.toISODate()!,
    }));

    const timeOffStart = localDayStart
      .startOf('day')
      .minus({ days: 2 })
      .toUTC()
      .toJSDate();
    const timeOffEnd = localDayStart
      .startOf('day')
      .plus({ days: 3 })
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

  async getServiceDayData(
    businessId: number,
    staffId: number,
    serviceId: number,
    date: string,
  ) {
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

    const [service] = await this.db
      .select({ durationInMinutes: services.durationInMinutes })
      .from(services)
      .innerJoin(
        staffServices,
        and(
          eq(staffServices.businessId, businessId),
          eq(staffServices.staffId, staffId),
          eq(staffServices.serviceId, services.id),
        ),
      )
      .where(
        and(
          eq(services.id, serviceId),
          eq(services.businessId, businessId),
          eq(services.isActive, true),
        ),
      );
    if (!service) {
      throw new NotFoundException('Service not found for staff member');
    }

    const localDayStart = DateTime.fromISO(date, { zone: business.timezone });
    if (!localDayStart.isValid || localDayStart.toISODate() !== date) {
      throw new ValidationError(`Invalid calendar date or timezone: ${date}`);
    }

    const previousDate = localDayStart.minus({ days: 1 });
    const rawSessions = await this.db.query.workingHours.findMany({
      where: {
        staffId,
        weekday: { in: [previousDate.weekday % 7, localDayStart.weekday % 7] },
      },
      orderBy: { startMinute: 'asc' },
    });
    const sessions = rawSessions.map((session) => ({
      ...session,
      sessionDate:
        session.weekday === previousDate.weekday % 7
          ? previousDate.toISODate()!
          : localDayStart.toISODate()!,
    }));
    const queryStart = localDayStart
      .startOf('day')
      .minus({ days: 2 })
      .toUTC()
      .toJSDate();
    const queryEnd = localDayStart
      .startOf('day')
      .plus({ days: 3 })
      .toUTC()
      .toJSDate();

    const timeOffRecords = await this.db
      .select({ startsAt: timeOff.startsAt, endsAt: timeOff.endsAt })
      .from(timeOff)
      .where(
        and(
          eq(timeOff.staffId, staffId),
          lt(timeOff.startsAt, queryEnd),
          gt(timeOff.endsAt, queryStart),
        ),
      );

    const bookingRecords = await this.db
      .select({ startsAt: bookings.startsAt, endsAt: bookings.endsAt })
      .from(bookings)
      .where(
        and(
          eq(bookings.businessId, businessId),
          eq(bookings.staffId, staffId),
          eq(bookings.status, 'confirmed'),
          lt(bookings.startsAt, queryEnd),
          gt(bookings.endsAt, queryStart),
        ),
      );

    return {
      timezone: business.timezone,
      durationInMinutes: service.durationInMinutes,
      sessions,
      timeOff: timeOffRecords,
      bookings: bookingRecords,
    };
  }
}
