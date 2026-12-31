import {
  afterAll,
  afterEach,
  beforeAll,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import { Pool } from 'pg';
import { and, eq, gte, lt, ne } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import { bookings } from '../../database/schema/bookings.schema.js';
import { businesses } from '../../database/schema/businesses.schema.js';
import { services } from '../../database/schema/services.schema.js';
import { staffMembers } from '../../database/schema/staff-members.schema.js';
import { staffServices } from '../../database/schema/staff-services.schema.js';
import { timeOff } from '../../database/schema/time-off.schema.js';
import { users } from '../../database/schema/users.schema.js';
import { workingHours } from '../../database/schema/working-hours.schema.js';
import { BookingsRepository } from './bookings.repository.js';
import { WorkingHoursRepository } from '../staff-availability/working-hours/working-hours.repository.js';
import { TimeOffRepository } from '../staff-availability/time-off/time-off.repository.js';
import { ServicesRepository } from '../services/services.repository.js';
import { StaffRepository } from '../staff/staff.repository.js';
import { BusinessesRepository } from '../businesses/businesses.repository.js';

const databaseUrl = process.env.BOOKING_TEST_DB_URL;
const suite = databaseUrl ? describe : describe.skip;

suite('BookingsRepository PostgreSQL integration', () => {
  const pool = new Pool({ connectionString: databaseUrl });
  const db = drizzle({ client: pool });
  const repository = new BookingsRepository(db as never);
  const workingHoursRepository = new WorkingHoursRepository(db as never);
  const timeOffRepository = new TimeOffRepository(db as never);
  const servicesRepository = new ServicesRepository(db as never);
  const staffRepository = new StaffRepository(db as never);
  const businessesRepository = new BusinessesRepository(db as never);
  const unique = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
  let customerId: number;
  let ownerId: number;
  let businessId: number;
  let staffId: number;
  let serviceId: number;
  let unassignedServiceId: number;
  let baseWorkingHoursId: number;
  let otherCustomerId: number | undefined;
  let start: Date;

  beforeAll(async () => {
    const [customer] = await db
      .insert(users)
      .values({
        firstName: 'Booking',
        lastName: 'Customer',
        username: `booking-customer-${unique}`,
        email: `booking-customer-${unique}@example.test`,
      })
      .returning();
    customerId = customer.id;

    const [owner] = await db
      .insert(users)
      .values({
        firstName: 'Booking',
        lastName: 'Owner',
        username: `booking-owner-${unique}`,
        email: `booking-owner-${unique}@example.test`,
      })
      .returning();
    ownerId = owner.id;

    const [business] = await db
      .insert(businesses)
      .values({
        name: `Booking Test ${unique}`,
        handle: `booking-test-${unique}`,
        address: 'Test Address',
        cancellationNoticeInMinutes: 60,
        ownerId,
        timezone: 'UTC',
      })
      .returning();
    businessId = business.id;

    const [staffUser] = await db
      .insert(users)
      .values({
        firstName: 'Booking',
        lastName: 'Staff',
        username: `booking-staff-${unique}`,
        email: `booking-staff-${unique}@example.test`,
      })
      .returning();
    const [staff] = await db
      .insert(staffMembers)
      .values({ businessId, userId: staffUser.id, displayName: 'Test Staff' })
      .returning();
    staffId = staff.id;

    const [service] = await db
      .insert(services)
      .values({
        businessId,
        name: `Service ${unique}`,
        description: 'Booking test service',
        durationInMinutes: 60,
        price: 1250,
      })
      .returning();
    serviceId = service.id;
    await db.insert(staffServices).values({ businessId, staffId, serviceId });
    const [unassignedService] = await db
      .insert(services)
      .values({
        businessId,
        name: `Unassigned ${unique}`,
        description: 'Not assigned to test staff',
        durationInMinutes: 30,
        price: 500,
      })
      .returning();
    unassignedServiceId = unassignedService.id;

    // 2031-01-02 is Thursday; a full-day weekly interval keeps the fixture
    // stable independently of the wall clock used by the test runner.
    start = new Date('2031-01-02T09:00:00.000Z');
    const [baseWorkingHours] = await db
      .insert(workingHours)
      .values({
        staffId,
        weekday: start.getUTCDay(),
        startMinute: 0,
        durationMinutes: 1440,
      })
      .returning();
    baseWorkingHoursId = baseWorkingHours.id;
  });

  afterEach(async () => {
    if (businessId) {
      await db.delete(bookings).where(eq(bookings.businessId, businessId));
      await db
        .update(services)
        .set({ isActive: true })
        .where(eq(services.businessId, businessId));
    }
    if (staffId) {
      const [base] = await db
        .select()
        .from(workingHours)
        .where(eq(workingHours.id, baseWorkingHoursId));
      if (base) {
        await db
          .update(workingHours)
          .set({
            weekday: start.getUTCDay(),
            startMinute: 0,
            durationMinutes: 1440,
          })
          .where(eq(workingHours.id, baseWorkingHoursId));
      } else {
        const [restored] = await db
          .insert(workingHours)
          .values({
            staffId,
            weekday: start.getUTCDay(),
            startMinute: 0,
            durationMinutes: 1440,
          })
          .returning();
        baseWorkingHoursId = restored.id;
      }
      await db
        .update(businesses)
        .set({ isActive: true })
        .where(eq(businesses.id, businessId));
      await db
        .update(staffMembers)
        .set({ isActive: true })
        .where(eq(staffMembers.id, staffId));
      await db
        .update(services)
        .set({ isActive: true })
        .where(eq(services.businessId, businessId));
      await db
        .update(services)
        .set({ durationInMinutes: 60 })
        .where(eq(services.id, serviceId));
      const assignments = await db
        .select()
        .from(staffServices)
        .where(
          and(
            eq(staffServices.businessId, businessId),
            eq(staffServices.staffId, staffId),
          ),
        );
      if (
        !assignments.some((assignment) => assignment.serviceId === serviceId)
      ) {
        await db
          .insert(staffServices)
          .values({ businessId, staffId, serviceId });
      }
      await db
        .delete(workingHours)
        .where(
          and(
            eq(workingHours.staffId, staffId),
            ne(workingHours.id, baseWorkingHoursId),
          ),
        );
    }
    if (staffId) {
      await db
        .delete(timeOff)
        .where(
          and(
            eq(timeOff.staffId, staffId),
            gte(timeOff.startsAt, new Date('2031-01-02T00:00:00.000Z')),
            lt(timeOff.startsAt, new Date('2031-01-03T00:00:00.000Z')),
          ),
        );
    }
  });

  afterAll(async () => {
    if (businessId) {
      await businessesRepository
        .activateBusiness(businessId, ownerId)
        .catch(() => undefined);
      await db.delete(bookings).where(eq(bookings.businessId, businessId));
      await db
        .delete(staffServices)
        .where(eq(staffServices.businessId, businessId));
      await db
        .update(businesses)
        .set({ isActive: true })
        .where(eq(businesses.id, businessId));
      await db
        .update(staffMembers)
        .set({ isActive: true })
        .where(eq(staffMembers.businessId, businessId));
      await db
        .update(services)
        .set({ isActive: true })
        .where(eq(services.businessId, businessId));
      await db.delete(timeOff).where(eq(timeOff.staffId, staffId));
      await db.delete(workingHours).where(eq(workingHours.staffId, staffId));
      await db
        .delete(staffServices)
        .where(eq(staffServices.businessId, businessId));
      await db.delete(services).where(eq(services.businessId, businessId));
      await db
        .delete(staffMembers)
        .where(eq(staffMembers.businessId, businessId));
      await db.delete(businesses).where(eq(businesses.id, businessId));
    }
    if (otherCustomerId) {
      await db.delete(users).where(eq(users.id, otherCustomerId));
      otherCustomerId = undefined;
    }
    if (customerId) await db.delete(users).where(eq(users.id, customerId));
    if (ownerId) await db.delete(users).where(eq(users.id, ownerId));
    await pool.end();
  });

  it('creates a booking with end time and price snapshotted from the service', async () => {
    const created = await repository.create({
      customerId,
      businessId,
      staffId,
      serviceId,
      startsAt: start,
    });

    expect(created.startsAt.toISOString()).toBe(start.toISOString());
    expect(created.endsAt.toISOString()).toBe('2031-01-02T10:00:00.000Z');
    expect(created.price).toBe(1250);
    expect(created.status).toBe('confirmed');
  });

  it('cancels an existing booking after its service is deactivated', async () => {
    const created = await repository.create({
      customerId,
      businessId,
      staffId,
      serviceId,
      startsAt: start,
    });
    await servicesRepository.setActive(businessId, serviceId, false);
    await expect(
      repository.setStatus({
        bookingId: created.id,
        status: 'cancelled',
        actorScope: { kind: 'customer', customerId },
      }),
    ).resolves.toMatchObject({ id: created.id, status: 'cancelled' });
  });

  it('rejects an overlapping confirmed booking but allows adjacent times', async () => {
    await repository.create({
      customerId,
      businessId,
      staffId,
      serviceId,
      startsAt: new Date('2031-01-02T09:00:00Z'),
    });
    await expect(
      repository.create({
        customerId,
        businessId,
        staffId,
        serviceId,
        startsAt: new Date('2031-01-02T09:30:00.000Z'),
      }),
    ).rejects.toThrow('This staff member already has a booking at that time');

    const adjacent = await repository.create({
      customerId,
      businessId,
      staffId,
      serviceId,
      startsAt: new Date('2031-01-02T10:00:00.000Z'),
    });
    expect(adjacent.startsAt.toISOString()).toBe('2031-01-02T10:00:00.000Z');
  });

  it('allows only one of two concurrent overlapping booking writes', async () => {
    const outcomes = await Promise.allSettled([
      repository.create({
        customerId,
        businessId,
        staffId,
        serviceId,
        startsAt: start,
      }),
      repository.create({
        customerId,
        businessId,
        staffId,
        serviceId,
        startsAt: start,
      }),
    ]);
    expect(
      outcomes.filter((outcome) => outcome.status === 'fulfilled'),
    ).toHaveLength(1);
    const rejected = outcomes.filter(
      (outcome) => outcome.status === 'rejected',
    );
    expect(rejected).toHaveLength(1);
    expect(rejected[0]).toMatchObject({
      reason: {
        message: 'This staff member already has a booking at that time',
      },
    });
    const [created] = await db
      .select()
      .from(bookings)
      .where(
        and(
          eq(bookings.businessId, businessId),
          eq(bookings.staffId, staffId),
          eq(bookings.status, 'confirmed'),
        ),
      );
    expect(created.endsAt.getTime() - created.startsAt.getTime()).toBe(
      60 * 60_000,
    );
  });

  it('rejects a service that is not assigned to the selected staff member', async () => {
    await expect(
      repository.create({
        customerId,
        businessId,
        staffId,
        serviceId: unassignedServiceId,
        startsAt: start,
      }),
    ).rejects.toThrow('Service not found for staff member');
  });

  it('rejects a booking that does not fit within any working-hours session', async () => {
    await expect(
      repository.create({
        customerId,
        businessId,
        staffId,
        serviceId,
        startsAt: new Date('2031-01-03T00:00:00.000Z'),
      }),
    ).rejects.toThrow('Booking must fit within the staff working hours');
  });

  it('accepts an after-midnight create covered by the prior day overnight session', async () => {
    await db
      .update(workingHours)
      .set({ weekday: 4, startMinute: 23 * 60, durationMinutes: 180 })
      .where(eq(workingHours.id, baseWorkingHoursId));

    const created = await repository.create({
      customerId,
      businessId,
      staffId,
      serviceId,
      startsAt: new Date('2031-01-03T00:00:00.000Z'),
    });

    expect(created.endsAt.toISOString()).toBe('2031-01-03T01:00:00.000Z');
  });

  it('accepts rescheduling to an after-midnight slot covered by the prior day overnight session', async () => {
    const created = await repository.create({
      customerId,
      businessId,
      staffId,
      serviceId,
      startsAt: start,
    });
    await db
      .update(workingHours)
      .set({ weekday: 4, startMinute: 23 * 60, durationMinutes: 180 })
      .where(eq(workingHours.id, baseWorkingHoursId));

    const moved = await repository.reschedule({
      bookingId: created.id,
      startsAt: new Date('2031-01-03T00:00:00.000Z'),
      actorScope: { kind: 'customer', customerId },
    });

    expect(moved.endsAt.toISOString()).toBe('2031-01-03T01:00:00.000Z');
  });

  it('rejects a booking overlapping staff time off', async () => {
    const [session] = await db
      .select()
      .from(workingHours)
      .where(eq(workingHours.staffId, staffId));
    await db.insert(timeOff).values({
      staffId,
      workingHoursId: session.id,
      startsAt: new Date('2031-01-02T09:30:00.000Z'),
      endsAt: new Date('2031-01-02T10:30:00.000Z'),
    });

    await expect(
      repository.create({
        customerId,
        businessId,
        staffId,
        serviceId,
        startsAt: start,
      }),
    ).rejects.toThrow('Booking overlaps staff time off');
  });

  it('reschedules a confirmed booking atomically without changing its service or price', async () => {
    const created = await repository.create({
      customerId,
      businessId,
      staffId,
      serviceId,
      startsAt: start,
    });
    const moved = await repository.reschedule({
      bookingId: created.id,
      startsAt: new Date('2031-01-02T11:00:00.000Z'),
      actorScope: { kind: 'customer', customerId },
    });

    expect(moved.startsAt.toISOString()).toBe('2031-01-02T11:00:00.000Z');
    expect(moved.endsAt.toISOString()).toBe('2031-01-02T12:00:00.000Z');
    expect(moved.serviceId).toBe(serviceId);
    expect(moved.price).toBe(1250);
  });

  it('rejects rescheduling a booking whose staff assignment has been removed', async () => {
    const created = await repository.create({
      customerId,
      businessId,
      staffId,
      serviceId,
      startsAt: start,
    });
    await db
      .delete(staffServices)
      .where(
        and(
          eq(staffServices.businessId, businessId),
          eq(staffServices.staffId, staffId),
          eq(staffServices.serviceId, serviceId),
        ),
      );
    await expect(
      repository.reschedule({
        bookingId: created.id,
        startsAt: new Date('2031-01-02T11:00:00.000Z'),
        actorScope: { kind: 'customer', customerId },
      }),
    ).rejects.toThrow('Booking service is no longer available');
    await db.insert(staffServices).values({ businessId, staffId, serviceId });
    const unchanged = await repository.findCustomerBooking(
      customerId,
      created.id,
    );
    expect(unchanged?.startsAt.toISOString()).toBe(start.toISOString());
  });

  it('rechecks customer cancellation cutoff inside the reschedule transaction', async () => {
    const created = await repository.create({
      customerId,
      businessId,
      staffId,
      serviceId,
      startsAt: start,
    });
    const nearStart = new Date(Date.now() + 30 * 60_000);
    await db
      .update(bookings)
      .set({
        startsAt: nearStart,
        endsAt: new Date(nearStart.getTime() + 60 * 60_000),
      })
      .where(eq(bookings.id, created.id));
    await expect(
      repository.reschedule({
        bookingId: created.id,
        startsAt: new Date('2031-01-02T12:00:00.000Z'),
        actorScope: { kind: 'customer', customerId },
      }),
    ).rejects.toThrow('Booking is inside the cancellation notice period');
    const unchanged = await repository.findCustomerBooking(
      customerId,
      created.id,
    );
    expect(unchanged?.startsAt.toISOString()).toBe(nearStart.toISOString());
  });

  it('rechecks customer cancellation cutoff inside the cancellation transaction', async () => {
    const created = await repository.create({
      customerId,
      businessId,
      staffId,
      serviceId,
      startsAt: start,
    });
    const nearStart = new Date(Date.now() + 30 * 60_000);
    await db
      .update(bookings)
      .set({
        startsAt: nearStart,
        endsAt: new Date(nearStart.getTime() + 60 * 60_000),
      })
      .where(eq(bookings.id, created.id));

    await expect(
      repository.setStatus({
        bookingId: created.id,
        status: 'cancelled',
        actorScope: { kind: 'customer', customerId },
      }),
    ).rejects.toThrow('Booking is inside the cancellation notice period');
    const unchanged = await repository.findCustomerBooking(
      customerId,
      created.id,
    );
    expect(unchanged?.status).toBe('confirmed');
  });

  it('rolls back a reschedule when the new interval overlaps another booking', async () => {
    const first = await repository.create({
      customerId,
      businessId,
      staffId,
      serviceId,
      startsAt: start,
    });
    await repository.create({
      customerId,
      businessId,
      staffId,
      serviceId,
      startsAt: new Date('2031-01-02T11:00:00.000Z'),
    });

    await expect(
      repository.reschedule({
        bookingId: first.id,
        startsAt: new Date('2031-01-02T11:30:00.000Z'),
        actorScope: { kind: 'customer', customerId },
      }),
    ).rejects.toThrow('This staff member already has a booking at that time');
    const unchanged = await repository.findCustomerBooking(
      customerId,
      first.id,
    );
    expect(unchanged?.startsAt.toISOString()).toBe(start.toISOString());
  });

  it('does not reschedule a booking that was cancelled while waiting for its lock', async () => {
    const created = await repository.create({
      customerId,
      businessId,
      staffId,
      serviceId,
      startsAt: start,
    });
    await repository.setStatus({
      bookingId: created.id,
      status: 'cancelled',
      actorScope: { kind: 'customer', customerId },
    });
    await expect(
      repository.reschedule({
        bookingId: created.id,
        startsAt: new Date('2031-01-02T11:00:00Z'),
        actorScope: { kind: 'owner', businessId },
      }),
    ).rejects.toThrow('Only confirmed bookings can be rescheduled');
    await expect(
      repository.findBusinessBooking(businessId, created.id),
    ).resolves.toMatchObject({
      status: 'cancelled',
      startsAt: start,
    });
  });

  it('keeps the final booking state internally valid when reschedule races with cancellation', async () => {
    const created = await repository.create({
      customerId,
      businessId,
      staffId,
      serviceId,
      startsAt: start,
    });
    await Promise.allSettled([
      repository.reschedule({
        bookingId: created.id,
        startsAt: new Date('2031-01-02T11:00:00Z'),
        actorScope: { kind: 'owner', businessId },
      }),
      repository.setStatus({
        bookingId: created.id,
        status: 'cancelled',
        actorScope: { kind: 'customer', customerId },
      }),
    ]);
    const final = await repository.findCustomerBooking(customerId, created.id);
    expect(['confirmed', 'cancelled']).toContain(final?.status);
    expect([start.toISOString(), '2031-01-02T11:00:00.000Z']).toContain(
      final?.startsAt.toISOString(),
    );
  });

  it('cancels a booking with timestamp and reason, then allows its old slot again', async () => {
    const created = await repository.create({
      customerId,
      businessId,
      staffId,
      serviceId,
      startsAt: start,
    });
    const cancelled = await repository.setStatus({
      bookingId: created.id,
      status: 'cancelled',
      actorScope: { kind: 'customer', customerId },
      cancellationReason: 'Plans changed',
    });
    expect(cancelled.status).toBe('cancelled');
    expect(cancelled.cancelledAt).toBeInstanceOf(Date);
    expect(cancelled.cancellationReason).toBe('Plans changed');

    await expect(
      repository.create({
        customerId,
        businessId,
        staffId,
        serviceId,
        startsAt: start,
      }),
    ).resolves.toMatchObject({ status: 'confirmed' });
  });

  it('keeps a cancelled appointment when the service is later deactivated', async () => {
    const created = await repository.create({
      customerId,
      businessId,
      staffId,
      serviceId,
      startsAt: start,
    });
    await repository.setStatus({
      bookingId: created.id,
      status: 'cancelled',
      actorScope: { kind: 'customer', customerId },
    });
    await db
      .update(services)
      .set({ isActive: false })
      .where(eq(services.id, serviceId));

    const preserved = await repository.findCustomerBooking(
      customerId,
      created.id,
    );
    expect(preserved?.status).toBe('cancelled');
    expect(preserved?.startsAt.toISOString()).toBe(start.toISOString());
    await db
      .update(services)
      .set({ isActive: true })
      .where(eq(services.id, serviceId));
  });

  it('does not reveal or update another customer booking through a scoped action', async () => {
    const created = await repository.create({
      customerId,
      businessId,
      staffId,
      serviceId,
      startsAt: start,
    });
    await expect(
      repository.setStatus({
        bookingId: created.id,
        status: 'cancelled',
        actorScope: { kind: 'customer', customerId: ownerId },
      }),
    ).rejects.toThrow('Booking not found');
  });

  it('rejects a requested booking outside a staff-scoped status update', async () => {
    const created = await repository.create({
      customerId,
      businessId,
      staffId,
      serviceId,
      startsAt: start,
    });
    await expect(
      repository.setStatus({
        bookingId: created.id,
        status: 'cancelled',
        actorScope: { kind: 'staff', businessId, staffId: staffId + 1000 },
      }),
    ).rejects.toThrow('Booking not found');
    const unchanged = await repository.findCustomerBooking(
      customerId,
      created.id,
    );
    expect(unchanged?.status).toBe('confirmed');
  });

  it('rejects completion or no-show while the booking is still in the future', async () => {
    const created = await repository.create({
      customerId,
      businessId,
      staffId,
      serviceId,
      startsAt: start,
    });
    await expect(
      repository.setStatus({
        bookingId: created.id,
        status: 'completed',
        actorScope: { kind: 'owner', businessId },
      }),
    ).rejects.toThrow('A future booking cannot be completed or marked no-show');
    await expect(
      repository.findBusinessBooking(businessId, created.id),
    ).resolves.toMatchObject({ status: 'confirmed' });
  });

  it('does not mark a booking complete if a concurrent reschedule made it future', async () => {
    const created = await repository.create({
      customerId,
      businessId,
      staffId,
      serviceId,
      startsAt: start,
    });
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2031-01-02T09:30:00Z'));
    const originalFind = repository.findBusinessBooking.bind(repository);
    const checked = await originalFind(businessId, created.id);
    expect(checked).toBeDefined();
    await repository.reschedule({
      bookingId: created.id,
      startsAt: new Date('2031-01-02T11:00:00Z'),
      actorScope: { kind: 'owner', businessId },
    });
    await expect(
      repository.setStatus({
        bookingId: created.id,
        status: 'completed',
        actorScope: { kind: 'owner', businessId },
      }),
    ).rejects.toThrow('A future booking cannot be completed or marked no-show');
    vi.useRealTimers();
  });

  it('lists bookings scoped to customer, business, or assigned staff at query time', async () => {
    const own = await repository.create({
      customerId,
      businessId,
      staffId,
      serviceId,
      startsAt: start,
    });
    const otherCustomer = await db
      .insert(users)
      .values({
        firstName: 'Other',
        lastName: 'Customer',
        username: `other-customer-${unique}`,
        email: `other-customer-${unique}@example.test`,
      })
      .returning();
    otherCustomerId = otherCustomer[0].id;
    const other = await repository.create({
      customerId: otherCustomer[0].id,
      businessId,
      staffId,
      serviceId,
      startsAt: new Date('2031-01-02T11:00:00.000Z'),
    });

    await expect(repository.findCustomerBookings(customerId)).resolves.toEqual([
      own,
    ]);
    await expect(repository.findBusinessBookings(businessId)).resolves.toEqual([
      own,
      other,
    ]);
    await expect(
      repository.findStaffBookings(businessId, staffId),
    ).resolves.toEqual([own, other]);
  });

  it.each([
    ['business', 'Business not found'],
    ['staff', 'Staff member not found'],
    ['service', 'Service not found for staff member'],
  ] as const)(
    'rejects new bookings for an inactive %s',
    async (entity, message) => {
      if (entity === 'business') {
        await db
          .update(businesses)
          .set({ isActive: false })
          .where(eq(businesses.id, businessId));
      } else if (entity === 'staff') {
        await db
          .update(staffMembers)
          .set({ isActive: false })
          .where(eq(staffMembers.id, staffId));
      } else {
        await db
          .update(services)
          .set({ isActive: false })
          .where(eq(services.id, serviceId));
      }

      try {
        await expect(
          repository.create({
            customerId,
            businessId,
            staffId,
            serviceId,
            startsAt: start,
          }),
        ).rejects.toThrow(message);
      } finally {
        if (entity === 'business') {
          await db
            .update(businesses)
            .set({ isActive: true })
            .where(eq(businesses.id, businessId));
        } else if (entity === 'staff') {
          await db
            .update(staffMembers)
            .set({ isActive: true })
            .where(eq(staffMembers.id, staffId));
        } else {
          await db
            .update(services)
            .set({ isActive: true })
            .where(eq(services.id, serviceId));
        }
      }
    },
  );

  it('preserves existing bookings when staff are deactivated and rejects new bookings', async () => {
    const created = await repository.create({
      customerId,
      businessId,
      staffId,
      serviceId,
      startsAt: start,
    });
    await staffRepository.deactivateStaffMember(staffId, businessId);
    await expect(
      repository.findCustomerBooking(customerId, created.id),
    ).resolves.toMatchObject({
      status: 'confirmed',
      id: created.id,
    });
    await expect(
      repository.create({
        customerId,
        businessId,
        staffId,
        serviceId,
        startsAt: new Date('2031-01-02T11:00:00Z'),
      }),
    ).rejects.toThrow('Staff member not found');
    await staffRepository.activateStaffMember(staffId, businessId);
  });

  it('preserves existing bookings when services are deactivated and rejects new bookings', async () => {
    const created = await repository.create({
      customerId,
      businessId,
      staffId,
      serviceId,
      startsAt: start,
    });
    await servicesRepository.setActive(businessId, serviceId, false);
    await expect(
      repository.findCustomerBooking(customerId, created.id),
    ).resolves.toMatchObject({
      status: 'confirmed',
      id: created.id,
    });
    await expect(
      repository.create({
        customerId,
        businessId,
        staffId,
        serviceId,
        startsAt: new Date('2031-01-02T11:00:00Z'),
      }),
    ).rejects.toThrow('Service not found for staff member');
    await servicesRepository.setActive(businessId, serviceId, true);
  });

  it('allows deactivating and changing service duration while preserving bookings', async () => {
    const created = await repository.create({
      customerId,
      businessId,
      staffId,
      serviceId,
      startsAt: start,
    });
    await expect(
      servicesRepository.setActive(businessId, serviceId, false),
    ).resolves.toMatchObject({ isActive: false });
    await servicesRepository.setActive(businessId, serviceId, true);
    await servicesRepository.update(businessId, serviceId, {
      durationInMinutes: 30,
    });
    const [service] = await db
      .select()
      .from(services)
      .where(eq(services.id, serviceId));
    expect(service.durationInMinutes).toBe(30);
    const preserved = await repository.findCustomerBooking(
      customerId,
      created.id,
    );
    expect(preserved?.endsAt.toISOString()).toBe('2031-01-02T10:00:00.000Z');
  });

  it('serializes booking creation against service activation-state mutation', async () => {
    const outcomes = await Promise.allSettled([
      repository.create({
        customerId,
        businessId,
        staffId,
        serviceId,
        startsAt: start,
      }),
      servicesRepository
        .setActive(businessId, serviceId, false)
        .then(async (result) => {
          if (result)
            await servicesRepository.setActive(businessId, serviceId, true);
          return result;
        }),
    ]);
    const creation = outcomes[0];
    const [confirmed] = await db
      .select({
        id: bookings.id,
        startsAt: bookings.startsAt,
        endsAt: bookings.endsAt,
      })
      .from(bookings)
      .where(
        and(
          eq(bookings.businessId, businessId),
          eq(bookings.staffId, staffId),
          eq(bookings.status, 'confirmed'),
        ),
      );
    if (creation?.status === 'fulfilled') {
      expect(confirmed).toBeDefined();
      const [currentService] = await db
        .select()
        .from(services)
        .where(eq(services.id, serviceId));
      expect(confirmed!.endsAt.getTime() - confirmed!.startsAt.getTime()).toBe(
        currentService.durationInMinutes * 60_000,
      );
    }
  });

  it('preserves confirmed bookings on business deactivation and blocks new bookings', async () => {
    const created = await repository.create({
      customerId,
      businessId,
      staffId,
      serviceId,
      startsAt: start,
    });
    await businessesRepository.deactivateBusiness(businessId, ownerId);
    await expect(
      repository.findCustomerBooking(customerId, created.id),
    ).resolves.toMatchObject({
      id: created.id,
      status: 'confirmed',
    });
    await expect(
      repository.create({
        customerId,
        businessId,
        staffId,
        serviceId,
        startsAt: new Date('2031-01-02T11:00:00Z'),
      }),
    ).rejects.toThrow('Business not found');
    await businessesRepository.activateBusiness(businessId, ownerId);
    await db
      .update(staffMembers)
      .set({ isActive: true })
      .where(eq(staffMembers.id, staffId));
    await db
      .update(services)
      .set({ isActive: true })
      .where(eq(services.id, serviceId));
  });

  it('rejects service unassignment while a future booking is confirmed', async () => {
    const created = await repository.create({
      customerId,
      businessId,
      staffId,
      serviceId,
      startsAt: start,
    });
    const futureStart = new Date(Date.now() + 4 * 60 * 60_000);
    await db
      .update(bookings)
      .set({
        startsAt: futureStart,
        endsAt: new Date(futureStart.getTime() + 60 * 60_000),
      })
      .where(eq(bookings.id, created.id));
    await expect(
      servicesRepository.unassignFromStaff(businessId, staffId, serviceId),
    ).rejects.toThrow(
      'Cannot unassign a service with confirmed future bookings',
    );
  });

  it('keeps the original end time when the service catalog duration changes', async () => {
    const bookingStart = new Date('2031-01-02T09:00:00Z');
    const created = await repository.create({
      customerId,
      businessId,
      staffId,
      serviceId,
      startsAt: bookingStart,
    });
    await servicesRepository.update(businessId, serviceId, {
      durationInMinutes: 30,
    });
    const preserved = await repository.findCustomerBooking(
      customerId,
      created.id,
    );
    expect(preserved?.endsAt.toISOString()).toBe('2031-01-02T10:00:00.000Z');
    const moved = await repository.reschedule({
      bookingId: created.id,
      startsAt: new Date('2031-01-02T11:00:00Z'),
      actorScope: { kind: 'customer', customerId },
    });
    expect(moved.endsAt.toISOString()).toBe('2031-01-02T11:30:00.000Z');
  });

  it('stores the booked interval independently of future service duration changes', async () => {
    const bookingStart = new Date('2031-01-02T09:00:00Z');
    const service = await servicesRepository.create(businessId, {
      name: `Duration change ${unique}`,
      description: 'Duration update fixture',
      durationInMinutes: 30,
      price: 500,
      isActive: true,
    });
    await servicesRepository.assignToStaff(businessId, staffId, service.id);
    const created = await repository.create({
      customerId,
      businessId,
      staffId,
      serviceId: service.id,
      startsAt: bookingStart,
    });
    await servicesRepository.update(businessId, service.id, {
      durationInMinutes: 60,
    });
    const preserved = await repository.findCustomerBooking(
      customerId,
      created.id,
    );
    expect(preserved?.endsAt.toISOString()).toBe('2031-01-02T09:30:00.000Z');
    const moved = await repository.reschedule({
      bookingId: created.id,
      startsAt: new Date('2031-01-02T11:00:00Z'),
      actorScope: { kind: 'customer', customerId },
    });
    expect(moved.endsAt.toISOString()).toBe('2031-01-02T12:00:00.000Z');
  });

  it('preserves confirmed bookings when service is deactivated', async () => {
    const bookingStart = new Date('2031-01-02T09:00:00Z');
    const created = await repository.create({
      customerId,
      businessId,
      staffId,
      serviceId,
      startsAt: bookingStart,
    });
    await servicesRepository.setActive(businessId, serviceId, false);
    await expect(
      repository.findCustomerBooking(customerId, created.id),
    ).resolves.toMatchObject({ status: 'confirmed' });
  });

  it('rejects unassigning a service while confirmed bookings remain in the future', async () => {
    const created = await repository.create({
      customerId,
      businessId,
      staffId,
      serviceId,
      startsAt: new Date('2031-01-02T09:00:00Z'),
    });
    await db
      .update(bookings)
      .set({
        startsAt: new Date(Date.now() + 4 * 60 * 60_000),
        endsAt: new Date(Date.now() + 5 * 60 * 60_000),
      })
      .where(eq(bookings.id, created.id));
    await expect(
      servicesRepository.unassignFromStaff(businessId, staffId, serviceId),
    ).rejects.toThrow(
      'Cannot unassign a service with confirmed future bookings',
    );
  });

  it('serializes booking creation against business deactivation', async () => {
    const outcomes = await Promise.allSettled([
      repository.create({
        customerId,
        businessId,
        staffId,
        serviceId,
        startsAt: start,
      }),
      businessesRepository.deactivateBusiness(businessId, ownerId),
    ]);
    expect(outcomes[1]?.status).toBe('fulfilled');
    if (outcomes[0]?.status === 'fulfilled') {
      expect(outcomes[0].value.status).toBe('confirmed');
    } else {
      expect(outcomes[0]?.reason).toMatchObject({
        message: 'Business not found',
      });
    }
  });

  it('serializes booking creation against staff deactivation', async () => {
    const outcomes = await Promise.allSettled([
      repository.create({
        customerId,
        businessId,
        staffId,
        serviceId,
        startsAt: start,
      }),
      staffRepository.deactivateStaffMember(staffId, businessId),
    ]);
    expect(outcomes[1]?.status).toBe('fulfilled');
    if (outcomes[0]?.status === 'fulfilled') {
      expect(outcomes[0].value.status).toBe('confirmed');
    } else {
      expect(outcomes[0]?.reason).toMatchObject({
        message: 'Staff member not found',
      });
    }
  });

  it('serializes booking creation against service deactivation', async () => {
    const outcomes = await Promise.allSettled([
      repository.create({
        customerId,
        businessId,
        staffId,
        serviceId,
        startsAt: start,
      }),
      servicesRepository.setActive(businessId, serviceId, false),
    ]);
    expect(outcomes[1]?.status).toBe('fulfilled');
    if (outcomes[0]?.status === 'fulfilled') {
      expect(outcomes[0].value.status).toBe('confirmed');
    } else {
      expect(outcomes[0]?.reason).toMatchObject({
        message: 'Service not found for staff member',
      });
    }
  });

  it('preserves a past booking after its service is unassigned', async () => {
    const created = await repository.create({
      customerId,
      businessId,
      staffId,
      serviceId,
      startsAt: start,
    });
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2031-01-02T10:00:00Z'));
    await servicesRepository.unassignFromStaff(businessId, staffId, serviceId);
    await expect(
      repository.findCustomerBooking(customerId, created.id),
    ).resolves.toMatchObject({
      status: 'confirmed',
    });
    await expect(
      repository.create({
        customerId,
        businessId,
        staffId,
        serviceId,
        startsAt: new Date('2031-01-02T11:00:00Z'),
      }),
    ).rejects.toThrow('Service not found for staff member');
    vi.useRealTimers();
  });

  it('rejects a working-hours update that would invalidate a confirmed booking', async () => {
    const bookingStart = new Date('2031-01-02T09:00:00Z');
    const created = await repository.create({
      customerId,
      businessId,
      staffId,
      serviceId,
      startsAt: bookingStart,
    });
    const [session] = await db
      .select()
      .from(workingHours)
      .where(eq(workingHours.id, baseWorkingHoursId));
    await expect(
      workingHoursRepository.updateWorkingHours(
        businessId,
        staffId,
        session.id,
        {
          weekday: bookingStart.getUTCDay(),
          startMinute: 600,
          durationMinutes: 600,
        },
      ),
    ).rejects.toThrow(
      'Working-hours change conflicts with a confirmed booking',
    );
    const persisted = await db
      .select()
      .from(workingHours)
      .where(eq(workingHours.id, session.id));
    expect(persisted[0].durationMinutes).toBe(1440);
    expect(
      (await repository.findCustomerBooking(customerId, created.id))?.status,
    ).toBe('confirmed');
  });

  it('rejects deleting a working-hours session that provides confirmed booking cover', async () => {
    const bookingStart = new Date('2031-01-02T09:00:00Z');
    const [session] = await db
      .select()
      .from(workingHours)
      .where(eq(workingHours.id, baseWorkingHoursId));
    const created = await repository.create({
      customerId,
      businessId,
      staffId,
      serviceId,
      startsAt: bookingStart,
    });
    await expect(
      workingHoursRepository.deleteWorkingHours(
        businessId,
        staffId,
        session.id,
      ),
    ).rejects.toThrow(
      'Working-hours change conflicts with a confirmed booking',
    );
    expect(
      await db
        .select()
        .from(workingHours)
        .where(eq(workingHours.id, session.id)),
    ).toHaveLength(1);
    await expect(
      repository.findCustomerBooking(customerId, created.id),
    ).resolves.toMatchObject({ status: 'confirmed' });
  });

  it('rejects time off overlapping a confirmed booking', async () => {
    const bookingStart = new Date('2031-01-02T09:00:00Z');
    const [session] = await db
      .select()
      .from(workingHours)
      .where(eq(workingHours.id, baseWorkingHoursId));
    await workingHoursRepository.updateWorkingHours(
      businessId,
      staffId,
      session.id,
      {
        weekday: bookingStart.getUTCDay(),
        startMinute: 480,
        durationMinutes: 600,
      },
    );
    await repository.create({
      customerId,
      businessId,
      staffId,
      serviceId,
      startsAt: bookingStart,
    });
    await expect(
      timeOffRepository.createTimeOff(businessId, staffId, {
        workingHoursId: session.id,
        date: '2031-01-02',
        reason: 'personal',
      }),
    ).rejects.toThrow('Time off conflicts with a confirmed booking');
    await expect(
      db.select().from(timeOff).where(eq(timeOff.staffId, staffId)),
    ).resolves.toHaveLength(0);
  });

  it('serializes booking creation against time-off creation', async () => {
    const [session] = await db
      .select()
      .from(workingHours)
      .where(eq(workingHours.id, baseWorkingHoursId));
    const outcomes = await Promise.allSettled([
      repository.create({
        customerId,
        businessId,
        staffId,
        serviceId,
        startsAt: start,
      }),
      timeOffRepository.createTimeOff(businessId, staffId, {
        workingHoursId: session.id,
        date: '2031-01-02',
        reason: 'personal',
      }),
    ]);
    expect(
      outcomes.filter((result) => result.status === 'fulfilled'),
    ).toHaveLength(1);
    expect(
      outcomes.filter((result) => result.status === 'rejected'),
    ).toHaveLength(1);
  });

  it('serializes booking creation against schedule removal', async () => {
    const outcomes = await Promise.allSettled([
      repository.create({
        customerId,
        businessId,
        staffId,
        serviceId,
        startsAt: start,
      }),
      workingHoursRepository.deleteWorkingHours(
        businessId,
        staffId,
        baseWorkingHoursId,
      ),
    ]);
    expect(
      outcomes.filter((result) => result.status === 'fulfilled'),
    ).toHaveLength(1);
    expect(
      outcomes.filter((result) => result.status === 'rejected'),
    ).toHaveLength(1);
  });

  it('rejects updating time off to overlap a confirmed booking', async () => {
    const bookingStart = new Date('2031-01-02T09:00:00Z');
    const [session] = await db
      .select()
      .from(workingHours)
      .where(eq(workingHours.id, baseWorkingHoursId));
    await workingHoursRepository.updateWorkingHours(
      businessId,
      staffId,
      session.id,
      {
        weekday: bookingStart.getUTCDay(),
        startMinute: 480,
        durationMinutes: 600,
      },
    );
    await repository.create({
      customerId,
      businessId,
      staffId,
      serviceId,
      startsAt: bookingStart,
    });
    const [existingTimeOff] = await db
      .insert(timeOff)
      .values({
        staffId,
        workingHoursId: session.id,
        startsAt: new Date('2031-01-02T15:00:00Z'),
        endsAt: new Date('2031-01-02T16:00:00Z'),
      })
      .returning();

    await expect(
      timeOffRepository.updateTimeOff(businessId, staffId, existingTimeOff.id, {
        workingHoursId: session.id,
        date: '2031-01-02',
        reason: 'personal',
      }),
    ).rejects.toThrow('Time off conflicts with a confirmed booking');
    const unchanged = await db
      .select()
      .from(timeOff)
      .where(eq(timeOff.id, existingTimeOff.id));
    expect(unchanged[0].startsAt.toISOString()).toBe(
      '2031-01-02T15:00:00.000Z',
    );
  });
  it('books around a nonexistent DST-gap working-hours session', async () => {
    await db
      .update(businesses)
      .set({ timezone: 'America/New_York' })
      .where(eq(businesses.id, businessId));
    try {
      // 2031-03-09 is the US spring-forward Sunday; 02:30 local does not exist.
      await db.insert(workingHours).values([
        { staffId, weekday: 0, startMinute: 150, durationMinutes: 60 },
        { staffId, weekday: 0, startMinute: 600, durationMinutes: 480 },
        { staffId, weekday: 1, startMinute: 600, durationMinutes: 480 },
      ]);
      await expect(
        repository.create({
          customerId,
          businessId,
          staffId,
          serviceId,
          startsAt: new Date('2031-03-09T15:00:00Z'),
        }),
      ).resolves.toMatchObject({ status: 'confirmed' });
      await expect(
        repository.create({
          customerId,
          businessId,
          staffId,
          serviceId,
          startsAt: new Date('2031-03-10T15:00:00Z'),
        }),
      ).resolves.toMatchObject({ status: 'confirmed' });
    } finally {
      await db
        .update(businesses)
        .set({ timezone: 'UTC' })
        .where(eq(businesses.id, businessId));
    }
  });
});
