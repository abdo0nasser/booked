import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NotFoundException } from '@nestjs/common';
import { StaffAvailabilityService } from './staff-availability.service.js';
import { StaffAvailabilityRepository } from './staff-availability.repository.js';

const start = new Date('2026-01-01T09:00:00.000Z');

describe('StaffAvailabilityService.getServiceSlots', () => {
  let repository: StaffAvailabilityRepository;
  let service: StaffAvailabilityService;

  beforeEach(() => {
    repository = {
      getServiceDayData: vi.fn().mockResolvedValue({
        durationInMinutes: 30,
        sessions: [
          {
            id: 1,
            staffId: 2,
            weekday: 4,
            startMinute: 540,
            durationMinutes: 120,
          },
        ],
        timezone: 'UTC',
        timeOff: [],
        bookings: [],
      }),
    } as unknown as StaffAvailabilityRepository;
    service = new StaffAvailabilityService(repository);
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-01-01T08:00:00.000Z'));
  });

  it('creates complete service-duration slots from assigned active service work time', async () => {
    await expect(
      service.getServiceSlots(1, 2, 3, '2026-01-01'),
    ).resolves.toEqual([
      { startsAt: start, endsAt: new Date('2026-01-01T09:30:00.000Z') },
      {
        startsAt: new Date('2026-01-01T09:30:00.000Z'),
        endsAt: new Date('2026-01-01T10:00:00.000Z'),
      },
      {
        startsAt: new Date('2026-01-01T10:00:00.000Z'),
        endsAt: new Date('2026-01-01T10:30:00.000Z'),
      },
      {
        startsAt: new Date('2026-01-01T10:30:00.000Z'),
        endsAt: new Date('2026-01-01T11:00:00.000Z'),
      },
    ]);
    expect(repository.getServiceDayData).toHaveBeenCalledWith(
      1,
      2,
      3,
      '2026-01-01',
    );
  });

  it('excludes slots overlapping time off and confirmed bookings', async () => {
    vi.mocked(repository.getServiceDayData).mockResolvedValueOnce({
      durationInMinutes: 30,
      sessions: [
        {
          id: 1,
          staffId: 2,
          weekday: 4,
          sessionDate: '2026-01-01',
          startMinute: 540,
          durationMinutes: 120,
        },
      ],
      timezone: 'UTC',
      timeOff: [
        {
          startsAt: new Date('2026-01-01T09:30:00Z'),
          endsAt: new Date('2026-01-01T10:00:00Z'),
        },
      ],
      bookings: [
        {
          startsAt: new Date('2026-01-01T10:30:00Z'),
          endsAt: new Date('2026-01-01T11:00:00Z'),
        },
      ],
    });

    const slots = await service.getServiceSlots(1, 2, 3, '2026-01-01');
    expect(slots).toEqual([
      { startsAt: start, endsAt: new Date('2026-01-01T09:30:00.000Z') },
      {
        startsAt: new Date('2026-01-01T10:00:00.000Z'),
        endsAt: new Date('2026-01-01T10:30:00.000Z'),
      },
    ]);
  });

  it('rejects a staff member without an active assigned service', async () => {
    vi.mocked(repository.getServiceDayData).mockRejectedValueOnce(
      new NotFoundException('Service not found for staff member'),
    );
    await expect(
      service.getServiceSlots(1, 2, 3, '2026-01-01'),
    ).rejects.toThrow('Service not found for staff member');
  });

  it('rejects invalid calendar dates before querying the repository', async () => {
    await expect(
      service.getServiceSlots(1, 2, 3, '2026-02-30'),
    ).rejects.toThrow('Date must be a real calendar date in YYYY-MM-DD format');
    expect(repository.getServiceDayData).not.toHaveBeenCalled();
  });

  it('includes slots from an overnight working session that began the previous day', async () => {
    vi.mocked(repository.getServiceDayData).mockResolvedValueOnce({
      durationInMinutes: 90,
      sessions: [
        {
          id: 1,
          staffId: 2,
          weekday: 3,
          sessionDate: '2025-12-31',
          startMinute: 1380,
          durationMinutes: 200,
        },
      ],
      timezone: 'UTC',
      timeOff: [],
      bookings: [],
    });
    vi.setSystemTime(new Date('2025-12-31T22:00:00Z'));

    await expect(
      service.getServiceSlots(1, 2, 3, '2026-01-01'),
    ).resolves.toEqual([
      {
        startsAt: new Date('2026-01-01T00:30:00.000Z'),
        endsAt: new Date('2026-01-01T02:00:00.000Z'),
      },
    ]);
  });
});
