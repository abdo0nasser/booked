import { Injectable } from '@nestjs/common';
import { ValidationError } from '../../common/errors/database.error.js';
import {
  deriveTimeOffInterval,
  isCalendarDate,
} from './time-off/time-off-interval.js';
import { generateBookingSlots } from '../bookings/booking-slots.js';
import { DateTime } from 'luxon';
import {
  expandDailyAvailability,
  type AvailabilitySession,
} from './staff-availability-interval.js';
import { StaffAvailabilityRepository } from './staff-availability.repository.js';

@Injectable()
export class StaffAvailabilityService {
  constructor(
    private readonly availabilityRepository: StaffAvailabilityRepository,
  ) {}

  async getStaffAvailability(
    businessId: number,
    staffId: number,
    date: string,
  ): Promise<AvailabilitySession[]> {
    if (!isCalendarDate(date)) {
      throw new ValidationError(
        'Date must be a real calendar date in YYYY-MM-DD format',
      );
    }

    const dayData = await this.availabilityRepository.getStaffDayData(
      businessId,
      staffId,
      date,
    );

    return expandDailyAvailability(
      date,
      dayData.sessions,
      dayData.timezone,
      dayData.timeOff,
      new Date(),
    );
  }

  async getServiceSlots(
    businessId: number,
    staffId: number,
    serviceId: number,
    date: string,
  ): Promise<Array<{ startsAt: Date; endsAt: Date }>> {
    if (!isCalendarDate(date)) {
      throw new ValidationError(
        'Date must be a real calendar date in YYYY-MM-DD format',
      );
    }

    const dayData = await this.availabilityRepository.getServiceDayData(
      businessId,
      staffId,
      serviceId,
      date,
    );
    const workingIntervals = dayData.sessions.flatMap((session) => {
      try {
        const sessionDate =
          'sessionDate' in session && typeof session.sessionDate === 'string'
            ? session.sessionDate
            : date;
        const interval = deriveTimeOffInterval(
          sessionDate,
          session,
          dayData.timezone,
        );
        return [{ startsAt: interval.startsAt, endsAt: interval.endsAt }];
      } catch (error) {
        if (error instanceof ValidationError) return [];
        throw error;
      }
    });

    const unavailableIntervals = [...dayData.timeOff, ...dayData.bookings];
    const slots = generateBookingSlots({
      workingIntervals,
      durationInMinutes: dayData.durationInMinutes,
      unavailableIntervals,
      now: new Date(),
    });
    const requestedDay = DateTime.fromISO(date, { zone: dayData.timezone });
    const requestedDayStart = requestedDay.startOf('day').toUTC().toJSDate();
    const nextDayStart = requestedDay
      .plus({ days: 1 })
      .startOf('day')
      .toUTC()
      .toJSDate();
    return slots.filter(
      (slot) =>
        slot.startsAt >= requestedDayStart && slot.startsAt < nextDayStart,
    );
  }
}
