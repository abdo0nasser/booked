import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { JwtPayload } from '../../common/interfaces/jwt-payload.js';
import { ConflictError } from '../../common/errors/database.error.js';
import { assertBusinessOwner } from '../../common/ownership.js';
import {
  assertBookingTransition,
  assertCustomerCanChangeBooking,
} from './booking-policy.js';
import {
  BookingsRepository,
  type BookingListFilters,
} from './bookings.repository.js';
import type { Bookings } from '../../database/schema/bookings.schema.js';
import { BusinessesService } from '../businesses/businesses.service.js';
import { StaffService } from '../staff/staff.service.js';

export interface CreateCustomerBookingInput {
  businessId: number;
  serviceId: number;
  staffId: number;
  startsAt: Date;
  customerNotes?: string | null;
}

export interface ChangeBookingInput {
  cancellationReason?: string | null;
}

@Injectable()
export class BookingsService {
  constructor(
    private readonly bookingsRepository: BookingsRepository,
    private readonly businessesService: BusinessesService,
    private readonly staffService: StaffService,
  ) {}

  createCustomerBooking(user: JwtPayload, input: CreateCustomerBookingInput) {
    return this.bookingsRepository.create({ ...input, customerId: user.sub });
  }

  listCustomerBookings(user: JwtPayload, filters: BookingListFilters) {
    return this.bookingsRepository.findCustomerBookings(user.sub, filters);
  }

  async getCustomerBooking(user: JwtPayload, bookingId: number) {
    return this.requireBooking(
      await this.bookingsRepository.findCustomerBooking(user.sub, bookingId),
    );
  }

  async listBusinessBookings(
    businessId: number,
    user: JwtPayload,
    filters: BookingListFilters,
  ) {
    await this.assertBusinessOwner(businessId, user);
    return this.bookingsRepository.findBusinessBookings(businessId, filters);
  }

  async getBusinessBooking(
    businessId: number,
    bookingId: number,
    user: JwtPayload,
  ) {
    await this.assertBusinessOwner(businessId, user);
    return this.requireBooking(
      await this.bookingsRepository.findBusinessBooking(businessId, bookingId),
    );
  }

  async listStaffBookings(
    businessId: number,
    staffId: number,
    user: JwtPayload,
    filters: BookingListFilters,
  ) {
    await this.assertStaffActor(businessId, staffId, user);
    return this.bookingsRepository.findStaffBookings(
      businessId,
      staffId,
      filters,
    );
  }

  async getStaffBooking(
    businessId: number,
    staffId: number,
    bookingId: number,
    user: JwtPayload,
  ) {
    await this.assertStaffActor(businessId, staffId, user);
    return this.requireBooking(
      await this.bookingsRepository.findStaffBooking(
        businessId,
        staffId,
        bookingId,
      ),
    );
  }

  async cancelCustomerBooking(
    user: JwtPayload,
    bookingId: number,
    input: ChangeBookingInput,
  ) {
    const { booking, cancellationNoticeInMinutes } =
      await this.bookingsRepository.getBookingCancellationContext(
        bookingId,
        user.sub,
      );
    assertBookingTransition({
      currentStatus: booking.status,
      nextStatus: 'cancelled',
    });
    assertCustomerCanChangeBooking({
      startsAt: booking.startsAt,
      now: new Date(),
      cancellationNoticeInMinutes,
    });
    return this.bookingsRepository.setStatus({
      bookingId,
      status: 'cancelled',
      actorScope: { kind: 'customer', customerId: user.sub },
      cancellationReason: input.cancellationReason,
    });
  }

  async rescheduleCustomerBooking(
    user: JwtPayload,
    bookingId: number,
    startsAt: Date,
  ) {
    const { booking, cancellationNoticeInMinutes } =
      await this.bookingsRepository.getBookingCancellationContext(
        bookingId,
        user.sub,
      );
    if (booking.status !== 'confirmed') {
      throw new ConflictError('Only confirmed bookings can be rescheduled');
    }
    assertCustomerCanChangeBooking({
      startsAt: booking.startsAt,
      now: new Date(),
      cancellationNoticeInMinutes,
    });
    return this.bookingsRepository.reschedule({
      bookingId,
      startsAt,
      actorScope: { kind: 'customer', customerId: user.sub },
    });
  }

  async rescheduleBusinessBooking(
    businessId: number,
    bookingId: number,
    user: JwtPayload,
    startsAt: Date,
  ) {
    await this.assertBusinessOwner(businessId, user);
    return this.bookingsRepository.reschedule({
      bookingId,
      startsAt,
      actorScope: { kind: 'owner', businessId },
    });
  }

  async rescheduleStaffBooking(
    businessId: number,
    staffId: number,
    bookingId: number,
    user: JwtPayload,
    startsAt: Date,
  ) {
    await this.assertStaffActor(businessId, staffId, user);
    return this.bookingsRepository.reschedule({
      bookingId,
      startsAt,
      actorScope: { kind: 'staff', businessId, staffId },
    });
  }

  async cancelBusinessBooking(
    businessId: number,
    bookingId: number,
    user: JwtPayload,
    input: ChangeBookingInput,
  ) {
    await this.assertBusinessOwner(businessId, user);
    const booking = this.requireBooking(
      await this.bookingsRepository.findBusinessBooking(businessId, bookingId),
    );
    assertBookingTransition({
      currentStatus: booking.status,
      nextStatus: 'cancelled',
    });
    return this.bookingsRepository.setStatus({
      bookingId,
      status: 'cancelled',
      actorScope: { kind: 'owner', businessId },
      cancellationReason: input.cancellationReason,
    });
  }

  async cancelStaffBooking(
    businessId: number,
    staffId: number,
    bookingId: number,
    user: JwtPayload,
    input: ChangeBookingInput,
  ) {
    await this.assertStaffActor(businessId, staffId, user);
    const booking = this.requireBooking(
      await this.bookingsRepository.findStaffBooking(
        businessId,
        staffId,
        bookingId,
      ),
    );
    assertBookingTransition({
      currentStatus: booking.status,
      nextStatus: 'cancelled',
    });
    return this.bookingsRepository.setStatus({
      bookingId,
      status: 'cancelled',
      actorScope: { kind: 'staff', businessId, staffId },
      cancellationReason: input.cancellationReason,
    });
  }

  completeBusinessBooking(
    businessId: number,
    bookingId: number,
    user: JwtPayload,
  ) {
    return this.setManagerStatus(businessId, bookingId, user, 'completed');
  }

  markBusinessBookingNoShow(
    businessId: number,
    bookingId: number,
    user: JwtPayload,
  ) {
    return this.setManagerStatus(businessId, bookingId, user, 'no_show');
  }

  completeStaffBooking(
    businessId: number,
    staffId: number,
    bookingId: number,
    user: JwtPayload,
  ) {
    return this.setStaffStatus(
      businessId,
      staffId,
      bookingId,
      user,
      'completed',
    );
  }

  markStaffBookingNoShow(
    businessId: number,
    staffId: number,
    bookingId: number,
    user: JwtPayload,
  ) {
    return this.setStaffStatus(businessId, staffId, bookingId, user, 'no_show');
  }

  private async setManagerStatus(
    businessId: number,
    bookingId: number,
    user: JwtPayload,
    status: 'completed' | 'no_show',
  ) {
    await this.assertBusinessOwner(businessId, user);
    return this.setStatusForCompletion(
      bookingId,
      { kind: 'owner', businessId },
      status,
    );
  }

  private async setStaffStatus(
    businessId: number,
    staffId: number,
    bookingId: number,
    user: JwtPayload,
    status: 'completed' | 'no_show',
  ) {
    await this.assertStaffActor(businessId, staffId, user);
    return this.setStatusForCompletion(
      bookingId,
      { kind: 'staff', businessId, staffId },
      status,
    );
  }

  private async setStatusForCompletion(
    bookingId: number,
    actorScope:
      | { kind: 'owner'; businessId: number }
      | { kind: 'staff'; businessId: number; staffId: number },
    status: 'completed' | 'no_show',
  ) {
    const booking =
      actorScope.kind === 'staff'
        ? await this.bookingsRepository.findStaffBooking(
            actorScope.businessId,
            actorScope.staffId,
            bookingId,
          )
        : await this.bookingsRepository.findBusinessBooking(
            actorScope.businessId,
            bookingId,
          );
    if (!booking) {
      throw new NotFoundException('Booking not found');
    }
    if (booking.status !== 'confirmed') {
      throw new ConflictError('Booking status transition is not allowed');
    }
    assertBookingTransition({
      currentStatus: booking.status,
      nextStatus: status,
    });
    if (booking.startsAt > new Date()) {
      throw new ConflictError(
        'A future booking cannot be completed or marked no-show',
      );
    }
    return this.bookingsRepository.setStatus({ bookingId, status, actorScope });
  }

  private async assertBusinessOwner(businessId: number, user: JwtPayload) {
    const business = await this.businessesService.getBusinessById(businessId);
    assertBusinessOwner(
      business,
      user,
      'Only the business owner can manage bookings',
    );
  }

  private async assertStaffActor(
    businessId: number,
    staffId: number,
    user: JwtPayload,
  ) {
    const staff = await this.staffService.getStaffMember(staffId, businessId);
    if (staff.userId !== user.sub) {
      throw new ForbiddenException('Staff can manage only their own bookings');
    }
  }

  private requireBooking(booking: Bookings | undefined): Bookings {
    if (!booking) throw new NotFoundException('Booking not found');
    return booking;
  }
}
