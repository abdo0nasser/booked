import { describe, expect, it } from 'vitest';
import { generateBookingSlots } from './booking-slots.js';

const date = (hour: number, minute = 0) =>
  new Date(Date.UTC(2026, 0, 1, hour, minute));

describe('generateBookingSlots', () => {
  it('returns exact full-duration slots and drops the tail remainder', () => {
    expect(
      generateBookingSlots({
        workingIntervals: [{ startsAt: date(9), endsAt: date(12) }],
        durationInMinutes: 40,
        unavailableIntervals: [],
        now: date(8),
      }),
    ).toEqual([
      { startsAt: date(9), endsAt: date(9, 40) },
      { startsAt: date(9, 40), endsAt: date(10, 20) },
      { startsAt: date(10, 20), endsAt: date(11) },
      { startsAt: date(11), endsAt: date(11, 40) },
    ]);
  });

  it('returns exact-fit slots and slots from each separate working interval', () => {
    expect(
      generateBookingSlots({
        workingIntervals: [
          { startsAt: date(9), endsAt: date(10) },
          { startsAt: date(13), endsAt: date(14, 20) },
        ],
        durationInMinutes: 30,
        unavailableIntervals: [],
        now: date(8),
      }),
    ).toEqual([
      { startsAt: date(9), endsAt: date(9, 30) },
      { startsAt: date(9, 30), endsAt: date(10) },
      { startsAt: date(13), endsAt: date(13, 30) },
      { startsAt: date(13, 30), endsAt: date(14) },
    ]);
  });

  it('omits past candidates and candidates that overlap unavailable intervals', () => {
    expect(
      generateBookingSlots({
        workingIntervals: [{ startsAt: date(9), endsAt: date(12) }],
        durationInMinutes: 60,
        unavailableIntervals: [{ startsAt: date(10, 30), endsAt: date(11) }],
        now: date(9, 30),
      }),
    ).toEqual([{ startsAt: date(11), endsAt: date(12) }]);
  });

  it('allows a slot to touch an unavailable interval at either boundary', () => {
    expect(
      generateBookingSlots({
        workingIntervals: [{ startsAt: date(9), endsAt: date(12) }],
        durationInMinutes: 60,
        unavailableIntervals: [{ startsAt: date(10), endsAt: date(11) }],
        now: date(8),
      }),
    ).toEqual([
      { startsAt: date(9), endsAt: date(10) },
      { startsAt: date(11), endsAt: date(12) },
    ]);
  });

  it('returns no slots for invalid duration or a duration longer than a window', () => {
    const workingIntervals = [{ startsAt: date(9), endsAt: date(9, 30) }];
    expect(
      generateBookingSlots({
        workingIntervals,
        durationInMinutes: 31,
        unavailableIntervals: [],
        now: date(8),
      }),
    ).toEqual([]);
    expect(
      generateBookingSlots({
        workingIntervals,
        durationInMinutes: 0,
        unavailableIntervals: [],
        now: date(8),
      }),
    ).toEqual([]);
  });
});
