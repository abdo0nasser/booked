import { ForbiddenException, Injectable, Logger } from '@nestjs/common';
import { TimeOffRepository } from './time-off.repository.js';
import { CreateOrUpdateTimeOffDto } from './dto/create-time-off.dto.js';
import { BusinessesService } from '../../businesses/businesses.service.js';
import { StaffService } from '../../staff/staff.service.js';
import { StaffMember } from '../../../database/schema/staff-members.schema.js';
import { Business } from '../../../database/schema/businesses.schema.js';
import { JwtPayload } from '../../../common/interfaces/jwt-payload.js';

@Injectable()
export class TimeOffService {
  private readonly logger = new Logger(TimeOffService.name);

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
    const business = await this.businessService.getBusinessById(businessId);
    const staff = await this.staffService.getStaffMember(staffId, businessId);

    this.assertCanManage(business, staff, user);

    const created = await this.timeOffRepository.createTimeOff(
      businessId,
      staffId,
      {
        workingHoursId: createTimeOffDto.workingHoursId,
        date: createTimeOffDto.date,
        reason: createTimeOffDto.reason,
      },
    );

    this.logger.log(
      {
        actorId: user.sub,
        businessId,
        staffId,
        timeOffId: created.id,
      },
      'Time off created',
    );

    return created;
  }

  async getByStaffId(
    businessId: number,
    staffId: number,
    user: JwtPayload,
  ) {
    const business = await this.businessService.getBusinessById(businessId);
    const staff = await this.staffService.getStaffMember(staffId, businessId);

    this.assertCanManage(business, staff, user);

    return this.timeOffRepository.getStaffTimeOff(staffId);
  }

  async update(
    businessId: number,
    staffId: number,
    user: JwtPayload,
    timeOffId: number,
    updateTimeOffDto: CreateOrUpdateTimeOffDto,
  ) {
    const business = await this.businessService.getBusinessById(businessId);
    const staff = await this.staffService.getStaffMember(staffId, businessId);

    this.assertCanManage(business, staff, user);

    const updated = await this.timeOffRepository.updateTimeOff(
      businessId,
      staffId,
      timeOffId,
      {
        workingHoursId: updateTimeOffDto.workingHoursId,
        date: updateTimeOffDto.date,
        reason: updateTimeOffDto.reason,
      },
    );

    this.logger.log(
      {
        actorId: user.sub,
        businessId,
        staffId,
        timeOffId,
        fields: Object.keys(updateTimeOffDto),
      },
      'Time off updated',
    );

    return updated;
  }

  async delete(
    businessId: number,
    staffId: number,
    user: JwtPayload,
    timeOffId: number,
  ) {
    const business = await this.businessService.getBusinessById(businessId);
    const staff = await this.staffService.getStaffMember(staffId, businessId);

    this.assertCanManage(business, staff, user);

    const deleted = await this.timeOffRepository.deleteTimeOff(
      staffId,
      timeOffId,
    );

    this.logger.log(
      { actorId: user.sub, businessId, staffId, timeOffId },
      'Time off deleted',
    );

    return deleted;
  }

  private assertCanManage(
    business: Business,
    staff: StaffMember,
    user: JwtPayload,
  ): void {
    const isOwner = business.ownerId === user.sub;
    const isSelf = staff.userId === user.sub;

    if (!isOwner && !isSelf) {
      throw new ForbiddenException(
        'Not allowed to manage time off for this staff member',
      );
    }
  }
}
