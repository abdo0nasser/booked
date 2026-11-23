import {
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { StaffRepository } from './staff.repository.js';
import { InactiveBusinessError } from './staff.repository.js';
import { JwtPayload } from '../../common/interfaces/jwt-payload.js';
import { CreateStaffMemberDto } from './dto/create-staff-member.dto.js';
import { UpdateStaffMemberDto } from './dto/update-staff-member.dto.js';
import { BusinessesService } from '../businesses/businesses.service.js';

@Injectable()
export class StaffService {
  private readonly logger = new Logger(StaffService.name);

  constructor(
    private readonly staffRepository: StaffRepository,
    private readonly businessesService: BusinessesService,
  ) {}

  // Only the business owner can add staff
  async addStaffMember(
    businessId: number,
    user: JwtPayload,
    data: CreateStaffMemberDto,
  ) {
    const business = await this.assertOwner(businessId, user);
    if (!business.isActive) {
      throw new ConflictException('Cannot add staff to an inactive business');
    }

    let addedStaffMember;
    try {
      addedStaffMember = await this.staffRepository.addStaffMember({
        ...data,
        businessId,
      });
    } catch (error) {
      if (error instanceof InactiveBusinessError) {
        throw new ConflictException('Cannot add staff to an inactive business');
      }
      throw error;
    }

    this.logger.log(
      { staffMemberId: addedStaffMember.id, businessId },
      'Staff Member Added',
    );

    return addedStaffMember;
  }

  async updateStaffMember(
    staffId: number,
    businessId: number,
    user: JwtPayload,
    updateStaffMemberDto: UpdateStaffMemberDto,
  ) {
    const member = await this.assertStaffInBusiness(staffId, businessId);
    const isOwner = await this.isOwner(businessId, user);
    if (!isOwner && member.userId !== user.sub) {
      throw new ForbiddenException('Not allowed to edit staff member');
    }

    const updatedStaffMember = await this.staffRepository.updateStaffMember(
      staffId,
      businessId,
      updateStaffMemberDto,
    );

    this.logger.log(
      {
        staffMemberId: updatedStaffMember.id,
        businessId,
        fields: Object.keys(updateStaffMemberDto),
      },
      'Staff Member Data Updated',
    );

    return updatedStaffMember;
  }

  // TODO: it needs to handle upcoming bookings (leave it until we create the bookings module)
  async deactivateStaffMember(
    staffId: number,
    businessId: number,
    user: JwtPayload,
  ) {
    const member = await this.assertStaffInBusiness(staffId, businessId);
    await this.assertOwner(businessId, user);

    // Status changes are owner-managed; staff may only edit their display name.
    if (member.isActive === false) return member;

    const deactivatedStaffMember =
      await this.staffRepository.deactivateStaffMember(staffId, businessId);

    this.logger.log(
      {
        staffMemberId: deactivatedStaffMember.id,
        businessId,
      },
      'Staff Member Deactivated',
    );

    return deactivatedStaffMember;
  }

  // TODO: it needs to handle bookings (leave it until we create the bookings module)
  async activateStaffMember(
    staffId: number,
    businessId: number,
    user: JwtPayload,
  ) {
    const member = await this.assertStaffInBusiness(staffId, businessId);
    const business = await this.assertOwner(businessId, user);

    if (!business.isActive) {
      throw new ConflictException(
        'Cannot activate staff while the business is inactive',
      );
    }

    if (member.isActive === true) return member;

    let activatedStaffMember;
    try {
      activatedStaffMember = await this.staffRepository.activateStaffMember(
        staffId,
        businessId,
      );
    } catch (error) {
      if (error instanceof InactiveBusinessError) {
        throw new ConflictException(
          'Cannot activate staff while the business is inactive',
        );
      }
      throw error;
    }

    this.logger.log(
      {
        staffMemberId: activatedStaffMember.id,
        businessId,
      },
      'Staff Member Activated',
    );

    return activatedStaffMember;
  }

  // TODO: it needs to handle bookings (leave it until we create the bookings module)
  async deleteStaffMember(
    staffId: number,
    businessId: number,
    user: JwtPayload,
  ) {
    const member = await this.assertStaffInBusiness(staffId, businessId);
    const isOwner = await this.isOwner(businessId, user);
    if (!isOwner && member.userId !== user.sub) {
      throw new ForbiddenException('Not allowed to edit staff member');
    }

    await this.staffRepository.deleteStaffMember(staffId, businessId);
  }

  async getStaffMember(staffId: number, businessId: number) {
    const staffMember = await this.staffRepository.getStaffMember(
      staffId,
      businessId,
    );

    if (!staffMember) throw new NotFoundException('No staff member found');
    return staffMember;
  }

  async getBusinessStaff(businessId: number) {
    const businessStaff =
      await this.staffRepository.getBusinessStaff(businessId);

    return businessStaff;
  }

  private async isOwner(businessId: number, user: JwtPayload) {
    const business = await this.businessesService.getBusinessById(businessId);
    if (!business) throw new NotFoundException('Business not found');
    return business.ownerId === user.sub;
  }

  private async assertOwner(businessId: number, user: JwtPayload) {
    const business = await this.businessesService.getBusinessById(businessId);
    if (business.ownerId !== user.sub) {
      throw new ForbiddenException('Only the business owner can do this');
    }
    return business;
  }

  private async assertStaffInBusiness(staffId: number, businessId: number) {
    const staff = await this.staffRepository.getStaffMember(
      staffId,
      businessId,
    );
    if (!staff || staff.businessId !== businessId) {
      throw new NotFoundException('Staff member not found');
    }
    return staff;
  }
}
