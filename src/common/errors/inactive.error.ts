import { DomainError } from './database.error.js';

export class InactiveBusinessError extends DomainError {
  readonly code = 'INACTIVE_BUSINESS';

  constructor(message: string) {
    super(message);
  }
}

export class InactiveStaffError extends DomainError {
  readonly code = 'INACTIVE_STAFF';

  constructor(message: string) {
    super(message);
  }
}
