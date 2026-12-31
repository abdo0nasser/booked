import { Module } from '@nestjs/common';
import {
  BookingsController,
  BusinessBookingsController,
  StaffBookingsController,
} from './bookings.controller.js';
import { BookingsService } from './bookings.service.js';
import { BookingsRepository } from './bookings.repository.js';
import { BusinessesModule } from '../businesses/businesses.module.js';
import { StaffModule } from '../staff/staff.module.js';

@Module({
  imports: [BusinessesModule, StaffModule],
  controllers: [
    BookingsController,
    BusinessBookingsController,
    StaffBookingsController,
  ],
  providers: [BookingsService, BookingsRepository],
})
export class BookingsModule {}
