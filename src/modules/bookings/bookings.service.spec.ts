import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { BookingsService } from './bookings.service.js';
import { BookingsRepository } from './bookings.repository.js';
import { BusinessesService } from '../businesses/businesses.service.js';
import { StaffService } from '../staff/staff.service.js';

describe('BookingsService authorization and lifecycle', () => {
  let repository: BookingsRepository;
  let businesses: BusinessesService;
  let staff: StaffService;
  let service: BookingsService;
  const user = {
    sub: 41,
    email: 'customer@example.test',
    username: 'customer',
  };
  const booking = {
    id: 7,
    customerId: user.sub,
    businessId: 8,
    staffId: 9,
    serviceId: 10,
    startsAt: new Date('2031-01-01T12:00:00Z'),
    endsAt: new Date('2031-01-01T13:00:00Z'),
    price: 100,
    status: 'confirmed' as const,
    customer_notes: null,
    cancelledAt: null,
    cancellationReason: null,
    createdAt: new Date('2030-01-01T00:00:00Z'),
    updatedAt: new Date('2030-01-01T00:00:00Z'),
  };

  beforeEach(() => {
    repository = {
      create: vi.fn().mockResolvedValue(booking),
      reschedule: vi.fn().mockResolvedValue(booking),
      setStatus: vi.fn().mockResolvedValue({ ...booking, status: 'cancelled' }),
      findCustomerBookings: vi.fn().mockResolvedValue([booking]),
      findBusinessBookings: vi.fn().mockResolvedValue([booking]),
      findStaffBookings: vi.fn().mockResolvedValue([booking]),
      findCustomerBooking: vi.fn().mockResolvedValue(booking),
      findBusinessBooking: vi.fn().mockResolvedValue(booking),
      findStaffBooking: vi.fn().mockResolvedValue(booking),
      getBookingCancellationContext: vi.fn().mockResolvedValue({
        booking,
        cancellationNoticeInMinutes: 60,
      }),
    } as unknown as BookingsRepository;
    businesses = {
      getBusinessById: vi.fn().mockResolvedValue({ id: 8, ownerId: 41 }),
    } as unknown as BusinessesService;
    staff = {
      getStaffMember: vi
        .fn()
        .mockResolvedValue({ id: 9, businessId: 8, userId: 41 }),
    } as unknown as StaffService;
    service = new BookingsService(repository, businesses, staff);
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2031-01-01T10:00:00Z'));
  });

  it('derives customer identity from the authenticated user when creating', async () => {
    await service.createCustomerBooking(user, {
      businessId: 8,
      serviceId: 10,
      staffId: 9,
      startsAt: new Date('2031-01-01T12:00:00Z'),
    });
    expect(repository.create).toHaveBeenCalledWith({
      customerId: 41,
      businessId: 8,
      serviceId: 10,
      staffId: 9,
      startsAt: new Date('2031-01-01T12:00:00Z'),
      customerNotes: undefined,
    });
  });

  it('returns only the current customer bookings', async () => {
    await service.listCustomerBookings(user, {});
    expect(repository.findCustomerBookings).toHaveBeenCalledWith(41, {});
    expect(repository.findBusinessBookings).not.toHaveBeenCalled();
  });

  it('does not return a booking belonging to another customer', async () => {
    vi.mocked(repository.findCustomerBooking).mockResolvedValueOnce(undefined);
    await expect(service.getCustomerBooking(user, 7)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('does not reveal bookings for a business the owner does not manage', async () => {
    vi.mocked(businesses.getBusinessById).mockResolvedValueOnce({
      id: 8,
      ownerId: 99,
    } as never);
    await expect(service.getBusinessBooking(8, 7, user)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    expect(repository.findBusinessBooking).not.toHaveBeenCalled();
  });

  it('does not reveal bookings for a different staff membership', async () => {
    vi.mocked(staff.getStaffMember).mockResolvedValueOnce({
      id: 9,
      businessId: 8,
      userId: 99,
    } as never);
    await expect(service.getStaffBooking(8, 9, 7, user)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    expect(repository.findStaffBooking).not.toHaveBeenCalled();
  });

  it('requires the caller to own the business for manager booking lists', async () => {
    vi.mocked(businesses.getBusinessById).mockResolvedValueOnce({
      id: 8,
      ownerId: 99,
    } as never);
    await expect(
      service.listBusinessBookings(8, user, {}),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(repository.findBusinessBookings).not.toHaveBeenCalled();
  });

  it('allows a staff user to list only their linked staff membership bookings', async () => {
    await service.listStaffBookings(8, 9, user, {});
    expect(staff.getStaffMember).toHaveBeenCalledWith(9, 8);
    expect(repository.findStaffBookings).toHaveBeenCalledWith(8, 9, {});
  });

  it('rejects staff access if the requested staff membership belongs to another user', async () => {
    vi.mocked(staff.getStaffMember).mockResolvedValueOnce({
      id: 9,
      businessId: 8,
      userId: 99,
    } as never);
    await expect(
      service.listStaffBookings(8, 9, user, {}),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(repository.findStaffBookings).not.toHaveBeenCalled();
  });

  it('enforces the cancellation notice exactly at the cutoff for customers', async () => {
    vi.mocked(repository.getBookingCancellationContext).mockResolvedValueOnce({
      booking: { ...booking, startsAt: new Date('2031-01-01T11:00:00Z') },
      cancellationNoticeInMinutes: 60,
    });
    await expect(service.cancelCustomerBooking(user, 7, {})).rejects.toThrow(
      'Booking is inside the cancellation notice period',
    );
    expect(repository.setStatus).not.toHaveBeenCalled();
  });

  it('lets the owner cancel after the customer cutoff', async () => {
    await service.cancelBusinessBooking(8, 7, user, {});
    expect(repository.setStatus).toHaveBeenCalledWith({
      bookingId: 7,
      status: 'cancelled',
      actorScope: { kind: 'owner', businessId: 8 },
      cancellationReason: undefined,
    });
  });

  it('rejects completion before booking start', async () => {
    await expect(service.completeBusinessBooking(8, 7, user)).rejects.toThrow(
      'A future booking cannot be completed or marked no-show',
    );
    expect(repository.setStatus).not.toHaveBeenCalled();
  });

  it('rejects completion when booking becomes future after authorization lookup', async () => {
    const started = { ...booking, startsAt: new Date('2031-01-01T09:00:00Z') };
    vi.mocked(repository.findBusinessBooking).mockResolvedValueOnce(started);
    vi.mocked(repository.setStatus).mockRejectedValueOnce(
      new Error('A future booking cannot be completed or marked no-show'),
    );
    await expect(service.completeBusinessBooking(8, 7, user)).rejects.toThrow(
      'A future booking cannot be completed or marked no-show',
    );
  });

  it('keeps completion state check in the repository write path', async () => {
    const started = { ...booking, startsAt: new Date('2031-01-01T09:00:00Z') };
    vi.mocked(repository.findBusinessBooking).mockResolvedValueOnce(started);
    await service.completeBusinessBooking(8, 7, user);
    expect(repository.setStatus).toHaveBeenCalledWith({
      bookingId: 7,
      status: 'completed',
      actorScope: { kind: 'owner', businessId: 8 },
    });
  });

  it('allows a confirmed booking to complete after its start time', async () => {
    const started = { ...booking, startsAt: new Date('2031-01-01T09:00:00Z') };
    vi.mocked(repository.findBusinessBooking).mockResolvedValueOnce(started);
    await service.completeBusinessBooking(8, 7, user);
    expect(repository.setStatus).toHaveBeenCalledWith({
      bookingId: 7,
      status: 'completed',
      actorScope: { kind: 'owner', businessId: 8 },
    });
  });

  it('allows a customer to cancel before the notice cutoff', async () => {
    vi.mocked(repository.getBookingCancellationContext).mockResolvedValueOnce({
      booking: { ...booking, startsAt: new Date('2031-01-01T12:00:01Z') },
      cancellationNoticeInMinutes: 60,
    });
    await service.cancelCustomerBooking(user, 7, {
      cancellationReason: 'Changed plans',
    });
    expect(repository.setStatus).toHaveBeenCalledWith({
      bookingId: 7,
      status: 'cancelled',
      actorScope: { kind: 'customer', customerId: user.sub },
      cancellationReason: 'Changed plans',
    });
  });

  it('lets a customer reschedule before cutoff but keeps the existing service selection', async () => {
    await service.rescheduleCustomerBooking(
      user,
      7,
      new Date('2031-01-01T14:00:00Z'),
    );
    expect(repository.reschedule).toHaveBeenCalledWith({
      bookingId: 7,
      startsAt: new Date('2031-01-01T14:00:00Z'),
      actorScope: { kind: 'customer', customerId: user.sub },
    });
  });

  it('rejects customer rescheduling inside the cancellation notice period', async () => {
    vi.mocked(repository.getBookingCancellationContext).mockResolvedValueOnce({
      booking: { ...booking, startsAt: new Date('2031-01-01T11:00:00Z') },
      cancellationNoticeInMinutes: 60,
    });
    await expect(
      service.rescheduleCustomerBooking(
        user,
        7,
        new Date('2031-01-01T14:00:00Z'),
      ),
    ).rejects.toThrow('Booking is inside the cancellation notice period');
    expect(repository.reschedule).not.toHaveBeenCalled();
  });

  it('allows an owner to reschedule after the customer cutoff', async () => {
    vi.mocked(repository.findBusinessBooking).mockResolvedValueOnce({
      ...booking,
      startsAt: new Date('2031-01-01T11:00:00Z'),
    });
    await service.rescheduleBusinessBooking(
      8,
      7,
      user,
      new Date('2031-01-01T14:00:00Z'),
    );
    expect(repository.reschedule).toHaveBeenCalledWith({
      bookingId: 7,
      startsAt: new Date('2031-01-01T14:00:00Z'),
      actorScope: { kind: 'owner', businessId: 8 },
    });
  });

  it('allows an assigned staff member to cancel after the customer cutoff', async () => {
    await service.cancelStaffBooking(8, 9, 7, user, {});
    expect(repository.setStatus).toHaveBeenCalledWith({
      bookingId: 7,
      status: 'cancelled',
      actorScope: { kind: 'staff', businessId: 8, staffId: 9 },
      cancellationReason: undefined,
    });
  });

  it('allows assigned staff to reschedule after the customer cutoff', async () => {
    await service.rescheduleStaffBooking(
      8,
      9,
      7,
      user,
      new Date('2031-01-01T14:00:00Z'),
    );
    expect(repository.reschedule).toHaveBeenCalledWith({
      bookingId: 7,
      startsAt: new Date('2031-01-01T14:00:00Z'),
      actorScope: { kind: 'staff', businessId: 8, staffId: 9 },
    });
  });

  it('denies a manager action when the booking belongs to a different business', async () => {
    vi.mocked(repository.findBusinessBooking).mockResolvedValueOnce(undefined);
    await expect(
      service.cancelBusinessBooking(8, 7, user, {}),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(repository.setStatus).not.toHaveBeenCalled();
  });
});
