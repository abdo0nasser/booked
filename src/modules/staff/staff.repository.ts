import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { type Database } from '../../database/database.js';
import {
  NewStaffMember,
  StaffMember,
  staffMembers,
} from '../../database/schema/staff-members.schema.js';
import { mapDatabaseError } from '../../common/errors/database.error.js';
import { and, eq } from 'drizzle-orm';

@Injectable()
export class StaffRepository {
  constructor(@InjectDrizzle() private readonly db: Database) {}

  async addStaffMember(data: NewStaffMember): Promise<StaffMember> {
    try {
      const [addedStaffMember] = await this.db
        .insert(staffMembers)
        .values(data)
        .returning();

      return addedStaffMember;
    } catch (err) {
      throw mapDatabaseError(err);
    }
  }

  async updateStaffMember(
    id: number,
    businessId: number,
    data: Partial<NewStaffMember>,
  ): Promise<StaffMember> {
    try {
      const [updatedStaffMember] = await this.db
        .update(staffMembers)
        .set(data)
        .where(
          and(eq(staffMembers.id, id), eq(staffMembers.businessId, businessId)),
        )
        .returning();

      return updatedStaffMember;
    } catch (err) {
      throw mapDatabaseError(err);
    }
  }

  async deactivateStaffMember(
    id: number,
    businessId: number,
  ): Promise<StaffMember> {
    try {
      const [deactivatedStaffMember] = await this.db
        .update(staffMembers)
        .set({ isActive: false })
        .where(
          and(eq(staffMembers.id, id), eq(staffMembers.businessId, businessId)),
        )
        .returning();

      return deactivatedStaffMember;
    } catch (err) {
      throw mapDatabaseError(err);
    }
  }

  async activateStaffMember(
    id: number,
    businessId: number,
  ): Promise<StaffMember> {
    try {
      const [activatedStaffMember] = await this.db
        .update(staffMembers)
        .set({ isActive: true })
        .where(
          and(eq(staffMembers.id, id), eq(staffMembers.businessId, businessId)),
        )
        .returning();

      return activatedStaffMember;
    } catch (err) {
      throw mapDatabaseError(err);
    }
  }

  async deleteStaffMember(id: number, businessId: number): Promise<boolean> {
    try {
      const deleted = await this.db
        .delete(staffMembers)
        .where(
          and(eq(staffMembers.id, id), eq(staffMembers.businessId, businessId)),
        )
        .returning();

      return deleted.length > 0;
    } catch (err) {
      throw mapDatabaseError(err);
    }
  }

  async getStaffMember(
    staffId: number,
    businessId: number,
  ): Promise<StaffMember | undefined> {
    const staffMember = await this.db.query.staffMembers.findFirst({
      where: { id: staffId, businessId },
    });

    return staffMember;
  }

  async getBusinessStaff(
    businessId: number,
  ): Promise<StaffMember[] | undefined> {
    const businessStaff = await this.db.query.staffMembers.findMany({
      where: { businessId },
    });

    return businessStaff;
  }
}
