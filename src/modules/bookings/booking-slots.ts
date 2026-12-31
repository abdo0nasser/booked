export interface BookingInterval {
  startsAt: Date;
  endsAt: Date;
}

export interface GenerateBookingSlotsInput {
  workingIntervals: BookingInterval[];
  durationInMinutes: number;
  unavailableIntervals: BookingInterval[];
  now: Date;
}

/**
 * Divides each working interval into consecutive, complete service-duration
 * slots. Intervals use half-open semantics so adjacent appointments do not
 * overlap.
 */
export function generateBookingSlots({
  workingIntervals,
  durationInMinutes,
  unavailableIntervals,
  now,
}: GenerateBookingSlotsInput): BookingInterval[] {
  if (!Number.isInteger(durationInMinutes) || durationInMinutes <= 0) return [];

  const durationMs = durationInMinutes * 60_000;
  const slots: BookingInterval[] = [];

  for (const interval of workingIntervals) {
    const intervalStart = interval.startsAt.getTime();
    const intervalEnd = interval.endsAt.getTime();
    if (!Number.isFinite(intervalStart) || intervalEnd <= intervalStart)
      continue;

    for (
      let startsAtMs = intervalStart;
      startsAtMs + durationMs <= intervalEnd;
      startsAtMs += durationMs
    ) {
      const endsAtMs = startsAtMs + durationMs;
      if (startsAtMs <= now.getTime()) continue;

      const overlapsUnavailable = unavailableIntervals.some(
        (unavailable) =>
          startsAtMs < unavailable.endsAt.getTime() &&
          endsAtMs > unavailable.startsAt.getTime(),
      );
      if (overlapsUnavailable) continue;

      slots.push({
        startsAt: new Date(startsAtMs),
        endsAt: new Date(endsAtMs),
      });
    }
  }

  return slots.sort(
    (left, right) => left.startsAt.getTime() - right.startsAt.getTime(),
  );
}
