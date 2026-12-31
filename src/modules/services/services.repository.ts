import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, eq } from 'drizzle-orm';
import type { Database } from '../../database/database.js';
import {
  ConflictError,
  mapDatabaseError,
} from '../../common/errors/database.error.js';
import { InactiveBusinessError } from '../../common/errors/inactive.error.js';
import {
  hasConfirmedFutureBooking,
  lockBusiness,
  lockService,
  lockStaffMember,
} from '../../database/transaction.js';
import {
  services,
  type NewService,
  type Service,
} from '../../database/schema/services.schema.js';
import { staffServices } from '../../database/schema/staff-services.schema.js';

@Injectable()
export class ServicesRepository {
  constructor(@InjectDrizzle() private readonly db: Database) {}

  async create(
    businessId: number,
    data: Omit<NewService, 'businessId'>,
  ): Promise<Service> {
    try {
      return await this.db.transaction(async (tx) => {
        const business = await lockBusiness(tx, businessId);
        if (!business?.isActive) {
          throw new InactiveBusinessError(
            'Cannot add services to an inactive business',
          );
        }

        const [created] = await tx
          .insert(services)
          .values({ ...data, businessId })
          .returning();
        return created;
      });
    } catch (error) {
      if (error instanceof InactiveBusinessError) throw error;
      throw mapDatabaseError(error);
    }
  }

  async update(
    businessId: number,
    serviceId: number,
    data: Partial<Omit<NewService, 'businessId'>>,
  ): Promise<Service | undefined> {
    try {
      return await this.db.transaction(async (tx) => {
        if (!(await lockBusiness(tx, businessId))) return undefined;
        if (!(await lockService(tx, businessId, serviceId))) return undefined;
        const [updated] = await tx
          .update(services)
          .set(data)
          .where(
            and(
              eq(services.businessId, businessId),
              eq(services.id, serviceId),
            ),
          )
          .returning();
        return updated;
      });
    } catch (error) {
      throw mapDatabaseError(error);
    }
  }

  async setActive(
    businessId: number,
    serviceId: number,
    isActive: boolean,
  ): Promise<Service | undefined> {
    try {
      return await this.db.transaction(async (tx) => {
        const business = await lockBusiness(tx, businessId);
        if (!business) return undefined;
        if (!(await lockService(tx, businessId, serviceId))) return undefined;
        if (isActive && !business.isActive) {
          throw new InactiveBusinessError(
            'Cannot activate a service while the business is inactive',
          );
        }

        const [updated] = await tx
          .update(services)
          .set({ isActive })
          .where(
            and(
              eq(services.businessId, businessId),
              eq(services.id, serviceId),
            ),
          )
          .returning();
        return updated;
      });
    } catch (error) {
      if (error instanceof InactiveBusinessError) throw error;
      throw mapDatabaseError(error);
    }
  }

  async delete(businessId: number, serviceId: number): Promise<boolean> {
    try {
      return await this.db.transaction(async (tx) => {
        if (!(await lockBusiness(tx, businessId))) return false;
        if (!(await lockService(tx, businessId, serviceId))) return false;
        if (await hasConfirmedFutureBooking(tx, { businessId, serviceId })) {
          throw new ConflictError(
            'Cannot delete a service with confirmed future bookings',
          );
        }

        await tx
          .delete(staffServices)
          .where(
            and(
              eq(staffServices.businessId, businessId),
              eq(staffServices.serviceId, serviceId),
            ),
          );

        const deleted = await tx
          .delete(services)
          .where(
            and(
              eq(services.businessId, businessId),
              eq(services.id, serviceId),
            ),
          )
          .returning();
        return deleted.length > 0;
      });
    } catch (error) {
      throw mapDatabaseError(error);
    }
  }

  async findById(
    businessId: number,
    serviceId: number,
  ): Promise<Service | undefined> {
    return this.db.query.services.findFirst({
      where: { businessId, id: serviceId },
    });
  }

  async listForBusiness(
    businessId: number,
    includeInactive = false,
  ): Promise<Service[]> {
    return this.db.query.services.findMany({
      where: includeInactive ? { businessId } : { businessId, isActive: true },
      orderBy: { id: 'asc' },
    });
  }

  async listForStaff(businessId: number, staffId: number): Promise<Service[]> {
    const assignments = await this.db.query.staffServices.findMany({
      where: { businessId, staffId },
      with: { service: true },
    });
    return assignments
      .map((assignment) => assignment.service)
      .filter((service) => service.isActive);
  }

  async listStaffForService(businessId: number, serviceId: number) {
    const assignments = await this.db.query.staffServices.findMany({
      where: { businessId, serviceId },
      with: { staff: true },
    });
    return assignments
      .map((assignment) => assignment.staff)
      .filter((staff) => staff.isActive);
  }

  async assignToStaff(businessId: number, staffId: number, serviceId: number) {
    try {
      return await this.db.transaction(async (tx) => {
        const business = await lockBusiness(tx, businessId);
        if (!business?.isActive) {
          throw new InactiveBusinessError(
            'Cannot assign services while the business is inactive',
          );
        }

        const service = await lockService(tx, businessId, serviceId);
        const staff = await lockStaffMember(tx, businessId, staffId);
        if (!staff || !service) return undefined;
        if (!service.isActive || !staff.isActive) {
          throw new ConflictError(
            'Cannot assign an inactive service or staff member',
          );
        }

        const [createdAssignment] = await tx
          .insert(staffServices)
          .values({ businessId, staffId, serviceId })
          .onConflictDoNothing()
          .returning();
        if (createdAssignment) {
          return { assignment: createdAssignment, created: true };
        }

        return { created: false };
      });
    } catch (error) {
      if (error instanceof InactiveBusinessError) throw error;
      throw mapDatabaseError(error);
    }
  }

  async unassignFromStaff(
    businessId: number,
    staffId: number,
    serviceId: number,
  ): Promise<boolean> {
    try {
      return await this.db.transaction(async (tx) => {
        if (!(await lockBusiness(tx, businessId))) return false;
        const service = await lockService(tx, businessId, serviceId);
        const staff = await lockStaffMember(tx, businessId, staffId);
        if (!staff || !service) return false;
        if (
          await hasConfirmedFutureBooking(tx, {
            businessId,
            staffId,
            serviceId,
          })
        ) {
          throw new ConflictError(
            'Cannot unassign a service with confirmed future bookings',
          );
        }
        const deleted = await tx
          .delete(staffServices)
          .where(
            and(
              eq(staffServices.businessId, businessId),
              eq(staffServices.staffId, staffId),
              eq(staffServices.serviceId, serviceId),
            ),
          )
          .returning();
        return deleted.length > 0;
      });
    } catch (error) {
      throw mapDatabaseError(error);
    }
  }
}
