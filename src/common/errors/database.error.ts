import {
  EXCLUSION_CONSTRAINT_MESSAGES,
  CHECK_CONSTRAINT_MESSAGES,
  FOREIGN_KEY_CONSTRAINT_MESSAGES,
  UNIQUE_CONSTRAINT_MESSAGES,
} from './constraint-messages.js';

export abstract class DomainError extends Error {
  abstract readonly code: string;
  constructor(
    message: string,
    public readonly details?: unknown,
  ) {
    super(message);
    this.name = this.constructor.name;
  }
}
export class DatabaseError extends DomainError {
  readonly code = 'DATABASE_ERROR';
  public original?: any;
  constructor(message = 'Database error', original?: any) {
    super(message);
    this.name = 'DatabaseError';
    this.original = original;
  }
}

export class UniqueConstraintError extends DomainError {
  readonly code = 'RESOURCE_CONFLICT';
  constructor(message = 'Unique constraint violation', original?: any) {
    super(message, original);
    this.name = 'UniqueConstraintError';
  }
}

export class ConflictError extends DomainError {
  readonly code = 'RESOURCE_CONFLICT';
  constructor(message = 'Resource conflict', original?: any) {
    super(message, original);
    this.name = 'ConflictError';
  }
}

export class NotFoundError extends DomainError {
  readonly code = 'RESOURCE_NOT_FOUND';
  constructor(message = 'Entity not found', original?: any) {
    super(message, original);
    this.name = 'NotFoundError';
  }
}

export class ValidationError extends DomainError {
  readonly code = 'VALIDATION_ERROR';
  constructor(message = 'Invalid value', original?: any) {
    super(message, original);
    this.name = 'ValidationError';
  }
}

export class ForeignKeyViolationError extends DomainError {
  readonly code = 'FOREIGN_KEY_VIOLATION';
  constructor(message = 'Foreign key violation', original?: any) {
    super(message, original);
    this.name = 'ForeignKeyViolationError';
  }
}

export class CheckConstraintError extends DomainError {
  readonly code = 'VALIDATION_ERROR';
  constructor(
    message = 'Value violates a database constraint',
    original?: any,
  ) {
    super(message, original);
    this.name = 'CheckConstraintError';
  }
}

export class NotNullViolationError extends DomainError {
  readonly code = 'VALIDATION_ERROR';
  constructor(message = 'Required field is missing', original?: any) {
    super(message, original);
    this.name = 'NotNullViolationError';
  }
}

export function mapDatabaseError(err: any): DomainError {
  if (!err) return new DatabaseError('Unknown database error');
  if (err instanceof DomainError) return err;
  const pgError = err.cause ?? err; // unwrap DrizzleQueryError to get the real Postgres error
  const code = String(pgError.code ?? '').trim();
  if (code === '23505') {
    const constraint = String(
      pgError.constraint ?? pgError.constraint_name ?? '',
    ).trim();
    const message =
      UNIQUE_CONSTRAINT_MESSAGES[constraint] ?? 'Unique constraint violation';
    return new UniqueConstraintError(message, err);
  } else if (code === '23503') {
    const constraint = String(
      pgError.constraint ?? pgError.constraint_name ?? '',
    ).trim();
    const message =
      FOREIGN_KEY_CONSTRAINT_MESSAGES[constraint] ??
      'Cannot delete this resource because it is still referenced';
    return new ForeignKeyViolationError(message, err);
  } else if (code === '23514') {
    const constraint = String(
      pgError.constraint ?? pgError.constraint_name ?? '',
    ).trim();
    const message =
      CHECK_CONSTRAINT_MESSAGES[constraint] ??
      'Value violates a database constraint';
    return new CheckConstraintError(message, err);
  } else if (code === '23502') {
    const column = String(pgError.column ?? '').trim();
    const message = column
      ? `Required field "${column}" is missing`
      : 'Required field is missing';
    return new NotNullViolationError(message, err);
  } else if (code === '23P01') {
    const constraint = String(
      pgError.constraint ?? pgError.constraint_name ?? '',
    ).trim();
    const message =
      EXCLUSION_CONSTRAINT_MESSAGES[constraint] ??
      'The requested time conflicts with an existing reservation';
    return new ConflictError(message, err);
  }

  return new DatabaseError('Database error', err);
}

export default {
  DatabaseError,
  UniqueConstraintError,
  ConflictError,
  NotFoundError,
  ValidationError,
  ForeignKeyViolationError,
  CheckConstraintError,
  NotNullViolationError,
  mapDatabaseError,
};
