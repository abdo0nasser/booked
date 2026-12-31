import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import type { JwtPayload } from '../../common/interfaces/jwt-payload.js';
import { CreateBookingDto } from './dto/create-booking.dto.js';
import { BookingListQueryDto } from './dto/booking-list-query.dto.js';
import { ChangeBookingDto } from './dto/change-booking.dto.js';
import { RescheduleBookingDto } from './dto/reschedule-booking.dto.js';
import { BookingsService } from './bookings.service.js';

@Controller('bookings')
export class BookingsController {
  constructor(private readonly bookingsService: BookingsService) {}

  @Post()
  createCustomerBooking(
    @CurrentUser() user: JwtPayload,
    @Body() dto: CreateBookingDto,
  ) {
    return this.bookingsService.createCustomerBooking(user, dto);
  }

  @Get()
  listCustomerBookings(
    @CurrentUser() user: JwtPayload,
    @Query() query: BookingListQueryDto,
  ) {
    return this.bookingsService.listCustomerBookings(user, query);
  }

  @Get(':bookingId')
  getCustomerBooking(
    @CurrentUser() user: JwtPayload,
    @Param('bookingId', ParseIntPipe) bookingId: number,
  ) {
    return this.bookingsService.getCustomerBooking(user, bookingId);
  }

  @Delete(':bookingId')
  @HttpCode(HttpStatus.OK)
  cancelCustomerBooking(
    @CurrentUser() user: JwtPayload,
    @Param('bookingId', ParseIntPipe) bookingId: number,
    @Body() dto: ChangeBookingDto,
  ) {
    return this.bookingsService.cancelCustomerBooking(user, bookingId, dto);
  }

  @Patch(':bookingId/reschedule')
  rescheduleCustomerBooking(
    @CurrentUser() user: JwtPayload,
    @Param('bookingId', ParseIntPipe) bookingId: number,
    @Body() dto: RescheduleBookingDto,
  ) {
    return this.bookingsService.rescheduleCustomerBooking(
      user,
      bookingId,
      dto.startsAt,
    );
  }
}

@Controller('businesses/:businessId/bookings')
export class BusinessBookingsController {
  constructor(private readonly bookingsService: BookingsService) {}

  @Get()
  list(
    @Param('businessId', ParseIntPipe) businessId: number,
    @CurrentUser() user: JwtPayload,
    @Query() query: BookingListQueryDto,
  ) {
    return this.bookingsService.listBusinessBookings(businessId, user, query);
  }

  @Get(':bookingId')
  get(
    @Param('businessId', ParseIntPipe) businessId: number,
    @Param('bookingId', ParseIntPipe) bookingId: number,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.bookingsService.getBusinessBooking(businessId, bookingId, user);
  }

  @Delete(':bookingId')
  @HttpCode(HttpStatus.OK)
  cancel(
    @Param('businessId', ParseIntPipe) businessId: number,
    @Param('bookingId', ParseIntPipe) bookingId: number,
    @CurrentUser() user: JwtPayload,
    @Body() dto: ChangeBookingDto,
  ) {
    return this.bookingsService.cancelBusinessBooking(
      businessId,
      bookingId,
      user,
      dto,
    );
  }

  @Patch(':bookingId/reschedule')
  reschedule(
    @Param('businessId', ParseIntPipe) businessId: number,
    @Param('bookingId', ParseIntPipe) bookingId: number,
    @CurrentUser() user: JwtPayload,
    @Body() dto: RescheduleBookingDto,
  ) {
    return this.bookingsService.rescheduleBusinessBooking(
      businessId,
      bookingId,
      user,
      dto.startsAt,
    );
  }

  @Patch(':bookingId/complete')
  complete(
    @Param('businessId', ParseIntPipe) businessId: number,
    @Param('bookingId', ParseIntPipe) bookingId: number,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.bookingsService.completeBusinessBooking(
      businessId,
      bookingId,
      user,
    );
  }

  @Patch(':bookingId/no-show')
  noShow(
    @Param('businessId', ParseIntPipe) businessId: number,
    @Param('bookingId', ParseIntPipe) bookingId: number,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.bookingsService.markBusinessBookingNoShow(
      businessId,
      bookingId,
      user,
    );
  }
}

@Controller('businesses/:businessId/staff/:staffId/bookings')
export class StaffBookingsController {
  constructor(private readonly bookingsService: BookingsService) {}

  @Get()
  list(
    @Param('businessId', ParseIntPipe) businessId: number,
    @Param('staffId', ParseIntPipe) staffId: number,
    @CurrentUser() user: JwtPayload,
    @Query() query: BookingListQueryDto,
  ) {
    return this.bookingsService.listStaffBookings(
      businessId,
      staffId,
      user,
      query,
    );
  }

  @Get(':bookingId')
  get(
    @Param('businessId', ParseIntPipe) businessId: number,
    @Param('staffId', ParseIntPipe) staffId: number,
    @Param('bookingId', ParseIntPipe) bookingId: number,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.bookingsService.getStaffBooking(
      businessId,
      staffId,
      bookingId,
      user,
    );
  }

  @Delete(':bookingId')
  @HttpCode(HttpStatus.OK)
  cancel(
    @Param('businessId', ParseIntPipe) businessId: number,
    @Param('staffId', ParseIntPipe) staffId: number,
    @Param('bookingId', ParseIntPipe) bookingId: number,
    @CurrentUser() user: JwtPayload,
    @Body() dto: ChangeBookingDto,
  ) {
    return this.bookingsService.cancelStaffBooking(
      businessId,
      staffId,
      bookingId,
      user,
      dto,
    );
  }

  @Patch(':bookingId/reschedule')
  reschedule(
    @Param('businessId', ParseIntPipe) businessId: number,
    @Param('staffId', ParseIntPipe) staffId: number,
    @Param('bookingId', ParseIntPipe) bookingId: number,
    @CurrentUser() user: JwtPayload,
    @Body() dto: RescheduleBookingDto,
  ) {
    return this.bookingsService.rescheduleStaffBooking(
      businessId,
      staffId,
      bookingId,
      user,
      dto.startsAt,
    );
  }

  @Patch(':bookingId/complete')
  complete(
    @Param('businessId', ParseIntPipe) businessId: number,
    @Param('staffId', ParseIntPipe) staffId: number,
    @Param('bookingId', ParseIntPipe) bookingId: number,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.bookingsService.completeStaffBooking(
      businessId,
      staffId,
      bookingId,
      user,
    );
  }

  @Patch(':bookingId/no-show')
  noShow(
    @Param('businessId', ParseIntPipe) businessId: number,
    @Param('staffId', ParseIntPipe) staffId: number,
    @Param('bookingId', ParseIntPipe) bookingId: number,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.bookingsService.markStaffBookingNoShow(
      businessId,
      staffId,
      bookingId,
      user,
    );
  }
}
