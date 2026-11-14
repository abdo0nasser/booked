import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { type Database } from '../../database/database.js';
import {
  businesses,
  NewBusiness,
} from '../../database/schema/businesses.schema.js';
import { and, eq } from 'drizzle-orm';
import { mapDatabaseError } from '../../common/errors/database.error.js';
import { PaginationDto } from '../../common/pagination.dto.js';

@Injectable()
export class BusinessesRepository {
  constructor(
    @InjectDrizzle()
    private readonly db: Database,
  ) {}

  async createBusiness(business: NewBusiness) {
    try {
      const createdBusiness = (
        await this.db.insert(businesses).values(business).returning()
      )[0];
      return createdBusiness;
    } catch (err) {
      throw mapDatabaseError(err);
    }
  }

  async getBusinessById(businessId: number) {
    return await this.db.query.businesses.findFirst({
      where: { id: businessId },
    });
  }

  async getBusinessByHandle(handle: string) {
    return await this.db.query.businesses.findFirst({
      where: { handle },
    });
  }

  async deleteBusinessById(
    businessId: number,
    userId: number,
  ): Promise<boolean> {
    try {
      const deletedBusiness = (
        await this.db
          .delete(businesses)
          .where(
            and(eq(businesses.id, businessId), eq(businesses.ownerId, userId)),
          )
          .returning()
      )[0];

      if (!deletedBusiness) return false;
      return true;
    } catch (err) {
      throw mapDatabaseError(err);
    }
  }

  async updateBusiness(
    businessId: number,
    userId: number,
    updateData: Partial<NewBusiness>,
  ) {
    try {
      const updatedBusiness = (
        await this.db
          .update(businesses)
          .set(updateData)
          .where(
            and(eq(businesses.id, businessId), eq(businesses.ownerId, userId)),
          )
          .returning()
      )[0];
      return updatedBusiness;
    } catch (err) {
      throw mapDatabaseError(err);
    }
  }

  async listBusinesses(pagination: PaginationDto) {
    const businesses = await this.db.query.businesses.findMany({
      limit: pagination.limit,
      offset: pagination.offset,
      orderBy: { id: 'asc' },
    });
    return businesses;
  }
}
