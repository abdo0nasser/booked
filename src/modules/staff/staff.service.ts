import {
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { StaffRepository } from './staff.repository.js';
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
    await this.assertOwner(businessId, user);

    const addedStaffMember = await this.staffRepository.addStaffMember({
      ...data,
      businessId,
    });

    this.logger.log(
      {
        actorId: user.sub,
        businessId,
        staffMemberId: addedStaffMember.id,
      },
      'Staff member added',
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
        actorId: user.sub,
        businessId,
        staffMemberId: updatedStaffMember.id,
        fields: Object.keys(updateStaffMemberDto),
      },
      'Staff member updated',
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
    if (!deactivatedStaffMember)
      throw new NotFoundException('Staff member not found');

    this.logger.log(
      {
        actorId: user.sub,
        businessId,
        staffMemberId: deactivatedStaffMember.id,
      },
      'Staff member deactivated',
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
    await this.assertOwner(businessId, user);

    if (member.isActive === true) return member;

    const activatedStaffMember = await this.staffRepository.activateStaffMember(
      staffId,
      businessId,
    );

    this.logger.log(
      {
        actorId: user.sub,
        businessId,
        staffMemberId: activatedStaffMember.id,
      },
      'Staff member activated',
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

    const deleted = await this.staffRepository.deleteStaffMember(
      staffId,
      businessId,
    );
    if (deleted) {
      this.logger.log(
        { actorId: user.sub, businessId, staffMemberId: staffId },
        'Staff member deleted',
      );
    }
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

    if (!staff) {
      throw new NotFoundException('Staff member not found');
    }

    return staff;
  }
}
