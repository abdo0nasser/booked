import { Injectable } from '@nestjs/common';
import { ValidationError } from '../../common/errors/database.error.js';
import { isCalendarDate } from './time-off/time-off-interval.js';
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
}
