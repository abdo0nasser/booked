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
import { assertBusinessOwner } from '../../common/ownership.js';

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
    await this.assertOwnerOrSelf(staffId, businessId, user);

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

  async deleteStaffMember(
    staffId: number,
    businessId: number,
    user: JwtPayload,
  ) {
    await this.assertOwnerOrSelf(staffId, businessId, user);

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

  /** Like getStaffMember, but inactive staff are reported as missing. */
  async getActiveStaffMember(staffId: number, businessId: number) {
    const staff = await this.getStaffMember(staffId, businessId);
    if (!staff.isActive) throw new NotFoundException('Staff member not found');
    return staff;
  }

  async getBusinessStaff(businessId: number) {
    const businessStaff =
      await this.staffRepository.getBusinessStaff(businessId);

    return businessStaff;
  }

  private async assertOwner(businessId: number, user: JwtPayload) {
    const business = await this.businessesService.getBusinessById(businessId);
    assertBusinessOwner(business, user, 'Only the business owner can do this');
  }

  /** Owners can manage any staff member; staff can manage only themselves. */
  private async assertOwnerOrSelf(
    staffId: number,
    businessId: number,
    user: JwtPayload,
  ) {
    const member = await this.assertStaffInBusiness(staffId, businessId);
    const business = await this.businessesService.getBusinessById(businessId);
    if (business.ownerId !== user.sub && member.userId !== user.sub) {
      throw new ForbiddenException('Not allowed to edit staff member');
    }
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
