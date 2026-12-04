import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { TimeOffRepository } from './time-off.repository.js';
import { CreateOrUpdateTimeOffDto } from './dto/create-time-off.dto.js';
import { buildWholeSessionInterval } from './time-off-interval.js';
import { BusinessesService } from '../../businesses/businesses.service.js';
import { StaffService } from '../../staff/staff.service.js';
import { StaffMember } from '../../../database/schema/staff-members.schema.js';
import { Business } from '../../../database/schema/businesses.schema.js';
import { TimeOff } from '../../../database/schema/time-off.schema.js';
import { JwtPayload } from '../../../common/interfaces/jwt-payload.js';
import {
  InactiveBusinessError,
  InactiveStaffError,
} from '../../../common/errors/inactive.error.js';

interface ResolvedTimeOff {
  workingHoursId: number | null;
  reason: TimeOff['reason'];
  startsAt: Date;
  endsAt: Date;
}

@Injectable()
export class TimeOffService {
  constructor(
    private readonly timeOffRepository: TimeOffRepository,
    private readonly businessService: BusinessesService,
    private readonly staffService: StaffService,
  ) {}

  async create(
    businessId: number,
    staffId: number,
    user: JwtPayload,
    createTimeOffDto: CreateOrUpdateTimeOffDto,
  ) {
    const business = await this.assertBusinessActive(businessId);
    const staff = await this.staffService.getStaffMember(staffId, businessId);

    this.assertCanManage(business, user);
    this.assertStaffActive(staff);

    const data = await this.resolveTimeOff(staffId, createTimeOffDto);

    return this.timeOffRepository.createTimeOff(businessId, staffId, data);
  }

  async getByStaffId(businessId: number, staffId: number) {
    const business = await this.businessService.getBusinessById(businessId);
    if (!business.isActive) throw new NotFoundException('Business not found');

    const staff = await this.staffService.getStaffMember(staffId, businessId);
    if (!staff.isActive) throw new NotFoundException('Staff member not found');

    return this.timeOffRepository.getStaffTimeOff(staffId);
  }

  async update(
    businessId: number,
    staffId: number,
    user: JwtPayload,
    timeOffId: number,
    updateTimeOffDto: CreateOrUpdateTimeOffDto,
  ) {
    const business = await this.assertBusinessActive(businessId);
    const staff = await this.staffService.getStaffMember(staffId, businessId);

    this.assertCanManage(business, user);
    this.assertStaffActive(staff);

    const data = await this.resolveTimeOff(staffId, updateTimeOffDto);

    return this.timeOffRepository.updateTimeOff(
      businessId,
      staffId,
      timeOffId,
      data,
    );
  }

  async deleteTimeOff(
    businessId: number,
    staffId: number,
    user: JwtPayload,
    timeOffId: number,
  ) {
    const business = await this.businessService.getBusinessById(businessId);
    await this.staffService.getStaffMember(staffId, businessId);

    this.assertCanManage(business, user);

    return this.timeOffRepository.deleteTimeOff(staffId, timeOffId);
  }

  private async resolveTimeOff(
    staffId: number,
    dto: CreateOrUpdateTimeOffDto,
  ): Promise<ResolvedTimeOff> {
    if (dto.workingHoursId !== undefined) {
      const workingHours = await this.timeOffRepository.getWorkingHours(
        staffId,
        dto.workingHoursId,
      );
      if (!workingHours) throw new NotFoundException('Working hours not found');
      if (!dto.date) {
        throw new BadRequestException(
          'date is required for whole-session time off',
        );
      }

      const { startsAt, endsAt } = buildWholeSessionInterval(
        dto.date,
        workingHours,
      );

      return {
        workingHoursId: workingHours.id,
        reason: dto.reason,
        startsAt,
        endsAt,
      };
    }

    if (!dto.startsAt || !dto.endsAt) {
      throw new BadRequestException(
        'startsAt and endsAt are required for custom time off',
      );
    }
    if (dto.endsAt.getTime() <= dto.startsAt.getTime()) {
      throw new BadRequestException('endsAt must be after startsAt');
    }

    return {
      workingHoursId: null,
      reason: dto.reason,
      startsAt: dto.startsAt,
      endsAt: dto.endsAt,
    };
  }

  private assertStaffActive(staff: StaffMember): void {
    if (!staff.isActive) {
      throw new InactiveStaffError('Inactive staff member');
    }
  }

  private assertCanManage(business: Business, user: JwtPayload): void {
    if (business.ownerId !== user.sub) {
      throw new ForbiddenException(
        'Only the business owner can manage time off',
      );
    }
  }

  private async assertBusinessActive(businessId: number): Promise<Business> {
    const business = await this.businessService.getBusinessById(businessId);
    if (!business.isActive) {
      throw new InactiveBusinessError('Inactive business');
    }
    return business;
  }
}
