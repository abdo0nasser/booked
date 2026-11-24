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
const UNIQUE_CONSTRAINT_MESSAGES: Record<string, string> = {
  // IDX_USER_EMAIL_UNIQUE: 'Email already in use',
  users_email_key: 'Email already in use',
  users_username_key: 'Username already in use',
  businesses_handle_key: 'Business with this handle already exists',
};

const FOREIGN_KEY_CONSTRAINT_MESSAGES: Record<string, string> = {
  bookings_business_service_fk:
    'Cannot delete a service with bookings; deactivate it instead',
  bookings_service_id_services_id_fk:
    'Cannot delete a service with bookings; deactivate it instead',
};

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

export class NotFoundError extends DomainError {
  readonly code = 'RESOURCE_NOT_FOUND';
  constructor(message = 'Entity not found', original?: any) {
    super(message, original);
    this.name = 'NotFoundError';
  }
}

export class ForeignKeyViolationError extends DomainError {
  readonly code = 'FOREIGN_KEY_VIOLATION';
  constructor(message = 'Foreign key violation', original?: any) {
    super(message, original);
    this.name = 'ForeignKeyViolation';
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
  }

  return new DatabaseError('Database error', err);
}

export default {
  DatabaseError,
  UniqueConstraintError,
  NotFoundError,
  mapDatabaseError,
};
