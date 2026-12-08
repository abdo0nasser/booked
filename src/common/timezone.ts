import { IANAZone } from 'luxon';

const FIXED_OFFSET = /^[+-]\d{2}(?::?\d{2})?$/;

/**
 * Accepts IANA timezone identifiers such as `Africa/Cairo` and rejects fixed
 * offsets such as `+02:00`. Fixed offsets cannot represent DST rules.
 */
export function isValidIanaZone(value: string): boolean {
  return !FIXED_OFFSET.test(value) && IANAZone.isValidZone(value);
}
