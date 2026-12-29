export const FOREIGN_KEY_CONSTRAINT_MESSAGES: Record<string, string> = {
  staff_business_id_businesses_id_fkey:
    'Business is referenced by staff memberships',
  staff_user_id_users_id_fkey: 'User is referenced by a staff membership',
  auth_identities_user_id_users_id_fkey:
    'User is referenced by an authentication identity',
  bookings_business_id_businesses_id_fkey: 'Business is referenced by bookings',
  bookings_business_service_fk:
    'Service is referenced by bookings; deactivate it instead',
  bookings_business_staff_fk:
    'Staff member is referenced by bookings; deactivate them instead',
  bookings_customer_id_users_id_fkey:
    'User is referenced by bookings as a customer',
  bookings_service_id_services_id_fkey:
    'Service is referenced by bookings; deactivate it instead',
  bookings_staff_id_staff_id_fkey:
    'Staff member is referenced by bookings; deactivate them instead',
  businesses_owner_id_users_id_fkey: 'User is referenced as a business owner',
  services_business_id_businesses_id_fkey: 'Business is referenced by services',
  staff_services_business_id_businesses_id_fkey:
    'Business is referenced by staff-service assignments',
  staff_services_business_service_fk:
    'Service is referenced by staff-service assignments',
  staff_services_business_staff_fk:
    'Staff member is referenced by staff-service assignments',
  staff_services_service_id_services_id_fkey:
    'Service is referenced by staff-service assignments',
  staff_services_staff_id_staff_id_fkey:
    'Staff member is referenced by staff-service assignments',
  time_off_staff_id_staff_id_fkey:
    'Staff member is referenced by time-off records',
  time_off_staff_working_hours_fk:
    'Working-hours session is referenced by time-off records',
  working_days_staff_id_staff_id_fkey:
    'Staff member is referenced by working-hours records',
};

export const UNIQUE_CONSTRAINT_MESSAGES: Record<string, string> = {
  auth_identities_provider_subject_uq:
    'This authentication provider account is already linked',
  auth_identities_user_provider_uq:
    'This user already has an identity for this authentication provider',
  businesses_handle_key: 'Business with this handle already exists',
  services_business_id_id_unique:
    'A service with this business and ID already exists',
  staff_business_id_id_unique:
    'A staff membership with this business and ID already exists',
  staff_business_id_user_id_idx:
    'This user is already a staff member of this business',
  staff_services_staff_id_service_id_idx:
    'This staff member is already assigned to this service',
  users_email_key: 'Email already in use',
  users_username_key: 'Username already in use',
  services_business_id_name_unique:
    'Service with the same name already in use for this business',
  working_hours_staff_id_id_unique:
    'A working-hours session with this staff and ID already exists',
};

export const EXCLUSION_CONSTRAINT_MESSAGES: Record<string, string> = {
  bookings_no_overlapping_confirmed_staff_time:
    'This staff member already has a booking at that time',
};

export const CHECK_CONSTRAINT_MESSAGES: Record<string, string> = {
  auth_identities_password_hash_chk:
    'Password identities must include a password hash',
  booking_ends_after_starting: 'Booking end must be after its start',
  booking_price_nonnegative: 'Booking price must be zero or greater',
  businesses_cancellation_notice_nonnegative:
    'Cancellation notice must be zero or greater',
  service_duration_in_minutes_nonnegative:
    'Service duration must be zero or greater',
  service_price_nonnegative: 'Service price must be zero or greater',
  time_off_ends_after_starting: 'Time off end must be after its start',
  users_email_lchk: 'Email must be lowercase',
  working_hours_duration_at_most_one_day:
    'Working-hours duration must not exceed 24 hours',
  working_hours_duration_positive:
    'Working-hours duration must be greater than zero',
  working_hours_end_within_next_day:
    'Working-hours session must end within the next day',
  working_hours_start_minute_range:
    'Working-hours start minute must be between 0 and 1439',
  working_hours_weekday_between_0_and_6:
    'Working-hours weekday must be between 0 and 6',
};
