import { defineRelations } from 'drizzle-orm';
import * as schema from './index.js';

export const relations = defineRelations(schema, (r) => ({
  users: {
    ownedBusinesses: r.many.businesses({
      from: r.users.id,
      to: r.businesses.ownerId,
    }),
    staffMemberships: r.many.staff({
      from: r.users.id,
      to: r.staff.userId,
    }),
    bookings: r.many.bookings({
      from: r.users.id,
      to: r.bookings.customerId,
    }),
    authIdentities: r.many.authIdentities({
      from: r.users.id,
      to: r.authIdentities.userId,
    }),
  },
  authIdentities: {
    user: r.one.users({
      from: r.authIdentities.userId,
      to: r.users.id,
      optional: false, // an identity always has a user (FK is NOT NULL)
    }),
  },
  businesses: {
    owner: r.one.users({
      from: r.businesses.ownerId,
      to: r.users.id,
      optional: false,
    }),
    staff: r.many.staff({
      from: r.businesses.id,
      to: r.staff.businessId,
    }),
    services: r.many.services({
      from: r.businesses.id,
      to: r.services.businessId,
    }),
    staffServices: r.many.staffServices({
      from: r.businesses.id,
      to: r.staffServices.businessId,
    }),
    bookings: r.many.bookings({
      from: r.businesses.id,
      to: r.bookings.businessId,
    }),
  },
  staff: {
    business: r.one.businesses({
      from: r.staff.businessId,
      to: r.businesses.id,
      optional: false,
    }),
    user: r.one.users({
      from: r.staff.userId,
      to: r.users.id,
      optional: false,
    }),
    staffServices: r.many.staffServices({
      from: [r.staff.businessId, r.staff.id],
      to: [r.staffServices.businessId, r.staffServices.staffId],
    }),
    workingHours: r.many.workingHours({
      from: r.staff.id,
      to: r.workingHours.staffId,
    }),
    timeOff: r.many.timeOff({
      from: r.staff.id,
      to: r.timeOff.staffId,
    }),
    bookings: r.many.bookings({
      from: [r.staff.businessId, r.staff.id],
      to: [r.bookings.businessId, r.bookings.staffId],
    }),
  },
  services: {
    business: r.one.businesses({
      from: r.services.businessId,
      to: r.businesses.id,
      optional: false,
    }),
    staffServices: r.many.staffServices({
      from: [r.services.businessId, r.services.id],
      to: [r.staffServices.businessId, r.staffServices.serviceId],
    }),
    bookings: r.many.bookings({
      from: [r.services.businessId, r.services.id],
      to: [r.bookings.businessId, r.bookings.serviceId],
    }),
  },
  staffServices: {
    business: r.one.businesses({
      from: r.staffServices.businessId,
      to: r.businesses.id,
      optional: false,
    }),
    staff: r.one.staff({
      from: [r.staffServices.businessId, r.staffServices.staffId],
      to: [r.staff.businessId, r.staff.id],
      optional: false,
    }),
    service: r.one.services({
      from: [r.staffServices.businessId, r.staffServices.serviceId],
      to: [r.services.businessId, r.services.id],
      optional: false,
    }),
  },
  workingHours: {
    staff: r.one.staff({
      from: r.workingHours.staffId,
      to: r.staff.id,
      optional: false,
    }),
  },
  timeOff: {
    staff: r.one.staff({
      from: r.timeOff.staffId,
      to: r.staff.id,
      optional: false,
    }),
  },
  bookings: {
    customer: r.one.users({
      from: r.bookings.customerId,
      to: r.users.id,
      optional: false,
    }),
    business: r.one.businesses({
      from: r.bookings.businessId,
      to: r.businesses.id,
      optional: false,
    }),
    staff: r.one.staff({
      from: [r.bookings.businessId, r.bookings.staffId],
      to: [r.staff.businessId, r.staff.id],
      optional: false,
    }),
    service: r.one.services({
      from: [r.bookings.businessId, r.bookings.serviceId],
      to: [r.services.businessId, r.services.id],
      optional: false,
    }),
  },
}));
