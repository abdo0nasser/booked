import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { type Database } from '../../database/database.js';
import {
  Business,
  businesses,
  NewBusiness,
} from '../../database/schema/businesses.schema.js';
import { staffMembers } from '../../database/schema/staff-members.schema.js';
import { services } from '../../database/schema/services.schema.js';
import { and, eq } from 'drizzle-orm';
import { mapDatabaseError } from '../../common/errors/database.error.js';
import { PaginationDto } from '../../common/pagination.dto.js';

@Injectable()
export class BusinessesRepository {
  constructor(
    @InjectDrizzle()
    private readonly db: Database,
  ) {}

  async createBusiness(business: NewBusiness): Promise<Business> {
    try {
      const [createdBusiness] = await this.db
        .insert(businesses)
        .values(business)
        .returning();
      return createdBusiness;
    } catch (err) {
      throw mapDatabaseError(err);
    }
  }

  async getBusinessById(businessId: number): Promise<Business | undefined> {
    const business = await this.db.query.businesses.findFirst({
      where: { id: businessId },
    });

    return business;
  }

  async getBusinessByHandle(handle: string): Promise<Business | undefined> {
    const business = await this.db.query.businesses.findFirst({
      where: { handle },
    });

    return business;
  }

  async deleteBusinessById(
    businessId: number,
    userId: number,
  ): Promise<boolean> {
    try {
      const deletedBusiness = await this.db
        .delete(businesses)
        .where(
          and(eq(businesses.id, businessId), eq(businesses.ownerId, userId)),
        )
        .returning();

      return deletedBusiness.length > 0;
    } catch (err) {
      throw mapDatabaseError(err);
    }
  }

  async updateBusiness(
    businessId: number,
    userId: number,
    updateData: Partial<NewBusiness>,
  ): Promise<Business> {
    try {
      const [updatedBusiness] = await this.db
        .update(businesses)
        .set(updateData)
        .where(
          and(eq(businesses.id, businessId), eq(businesses.ownerId, userId)),
        )
        .returning();
      return updatedBusiness;
    } catch (err) {
      throw mapDatabaseError(err);
    }
  }

  async deactivateBusiness(
    businessId: number,
    userId: number,
  ): Promise<Business | undefined> {
    try {
      return await this.db.transaction(async (tx) => {
        // Every operation that can change staff availability locks the business
        // row first, so concurrent business/staff status changes serialize.
        const [business] = await tx
          .select()
          .from(businesses)
          .where(
            and(eq(businesses.id, businessId), eq(businesses.ownerId, userId)),
          )
          .for('update');

        if (!business) return undefined;

        const [deactivatedBusiness] = await tx
          .update(businesses)
          .set({ isActive: false })
          .where(eq(businesses.id, businessId))
          .returning();

        await tx
          .update(staffMembers)
          .set({ isActive: false })
          .where(eq(staffMembers.businessId, businessId));

        await tx
          .update(services)
          .set({ isActive: false })
          .where(eq(services.businessId, businessId));

        return deactivatedBusiness;
      });
    } catch (err) {
      throw mapDatabaseError(err);
    }
  }

  async activateBusiness(
    businessId: number,
    userId: number,
  ): Promise<Business | undefined> {
    try {
      return await this.db.transaction(async (tx) => {
        const [business] = await tx
          .select()
          .from(businesses)
          .where(
            and(eq(businesses.id, businessId), eq(businesses.ownerId, userId)),
          )
          .for('update');

        if (!business) return undefined;

        const [activatedBusiness] = await tx
          .update(businesses)
          .set({ isActive: true })
          .where(eq(businesses.id, businessId))
          .returning();

        return activatedBusiness;
      });
    } catch (err) {
      throw mapDatabaseError(err);
    }
  }

  async listBusinesses(
    pagination: PaginationDto,
  ): Promise<Business[] | undefined> {
    const businesses = await this.db.query.businesses.findMany({
      limit: pagination.limit,
      offset: pagination.offset,
      orderBy: { id: 'asc' },
    });
    return businesses;
  }
}
