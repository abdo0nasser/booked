import { describe, expect, it } from 'vitest';
import { isWithinWorkingHours } from './booking-working-hours.js';

const NY = 'America/New_York';

describe('isWithinWorkingHours', () => {
  it('skips a session whose start does not exist on the DST gap day', () => {
    // 2031-03-09 (Sunday) spring-forward: 02:30 local does not exist.
    const sessions = [
      { weekday: 0, startMinute: 150, durationMinutes: 60 },
      { weekday: 0, startMinute: 600, durationMinutes: 480 },
    ];
    expect(
      isWithinWorkingHours(
        sessions,
        NY,
        new Date('2031-03-09T15:00:00Z'),
        new Date('2031-03-09T16:00:00Z'),
      ),
    ).toBe(true);
  });

  it('does not let the previous day DST gap block the next day', () => {
    const sessions = [
      { weekday: 0, startMinute: 150, durationMinutes: 60 },
      { weekday: 1, startMinute: 600, durationMinutes: 480 },
    ];
    expect(
      isWithinWorkingHours(
        sessions,
        NY,
        new Date('2031-03-10T15:00:00Z'),
        new Date('2031-03-10T16:00:00Z'),
      ),
    ).toBe(true);
  });

  it('returns false when no session contains the interval', () => {
    const sessions = [{ weekday: 1, startMinute: 600, durationMinutes: 60 }];
    expect(
      isWithinWorkingHours(
        sessions,
        'UTC',
        new Date('2031-03-10T10:30:00Z'),
        new Date('2031-03-10T11:30:00Z'),
      ),
    ).toBe(false);
  });

  it('supports overnight sessions that began the previous day', () => {
    const sessions = [{ weekday: 1, startMinute: 1380, durationMinutes: 240 }];
    expect(
      isWithinWorkingHours(
        sessions,
        'UTC',
        new Date('2031-03-11T00:00:00Z'),
        new Date('2031-03-11T01:00:00Z'),
      ),
    ).toBe(true);
  });
});
