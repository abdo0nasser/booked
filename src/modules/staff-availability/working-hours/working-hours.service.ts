import {
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { WorkingHoursRepository } from './working-hours.repository.js';
import { CreateOrUpdateWorkingHoursDto } from './dto/create-working-hours.dto.js';
import { BusinessesService } from '../../businesses/businesses.service.js';
import { StaffService } from '../../staff/staff.service.js';
import { StaffMember } from '../../../database/schema/staff-members.schema.js';
import { Business } from '../../../database/schema/businesses.schema.js';
import { JwtPayload } from '../../../common/interfaces/jwt-payload.js';
import {
  InactiveBusinessError,
  InactiveStaffError,
} from '../../../common/errors/inactive.error.js';

@Injectable()
export class WorkingHoursService {
  private readonly logger = new Logger(WorkingHoursService.name);

  constructor(
    private readonly workingHoursRepository: WorkingHoursRepository,
    private readonly businessService: BusinessesService,
    private readonly staffService: StaffService,
  ) {}

  async create(
    businessId: number,
    staffId: number,
    user: JwtPayload,
    createWorkingHoursDto: CreateOrUpdateWorkingHoursDto,
  ) {
    const business = await this.assertBusinessActive(businessId);
    const staff = await this.staffService.getStaffMember(staffId, businessId);

    this.assertCanManage(business, user);
    this.assertStaffActive(staff);

    const createData = {
      staffId,
      weekday: createWorkingHoursDto.weekday,
      startMinute: createWorkingHoursDto.startMinute,
      durationMinutes: createWorkingHoursDto.durationMinutes,
    };

    const created = await this.workingHoursRepository.createWorkingHours(
      businessId,
      createData,
    );

    this.logger.log(
      { actorId: user.sub, businessId, staffId, workingHoursId: created.id },
      'Working hours created',
    );

    return created;
  }

  async getByStaffId(businessId: number, staffId: number) {
    const business = await this.businessService.getBusinessById(businessId);
    if (!business.isActive) throw new NotFoundException('Business not found');

    const staff = await this.staffService.getStaffMember(staffId, businessId);
    if (!staff.isActive) throw new NotFoundException('Staff member not found');

    return this.workingHoursRepository.getStaffWorkingHours(staffId);
  }

  async update(
    businessId: number,
    staffId: number,
    user: JwtPayload,
    workingHoursId: number,
    updateWorkingHoursDto: CreateOrUpdateWorkingHoursDto,
  ) {
    const business = await this.assertBusinessActive(businessId);
    const staff = await this.staffService.getStaffMember(staffId, businessId);

    this.assertCanManage(business, user);
    this.assertStaffActive(staff);

    const updateData = {
      weekday: updateWorkingHoursDto.weekday,
      startMinute: updateWorkingHoursDto.startMinute,
      durationMinutes: updateWorkingHoursDto.durationMinutes,
    };

    const updated = await this.workingHoursRepository.updateWorkingHours(
      businessId,
      staffId,
      workingHoursId,
      updateData,
    );

    this.logger.log(
      {
        actorId: user.sub,
        businessId,
        staffId,
        workingHoursId,
        fields: Object.keys(updateWorkingHoursDto),
      },
      'Working hours updated',
    );

    return updated;
  }

  async deleteWorkingHours(
    businessId: number,
    staffId: number,
    user: JwtPayload,
    workingHoursId: number,
  ) {
    const business = await this.businessService.getBusinessById(businessId);
    await this.staffService.getStaffMember(staffId, businessId);

    this.assertCanManage(business, user);

    const deleted = await this.workingHoursRepository.deleteWorkingHours(
      businessId,
      staffId,
      workingHoursId,
    );

    this.logger.log(
      { actorId: user.sub, businessId, staffId, workingHoursId },
      'Working hours deleted',
    );

    return deleted;
  }

  private assertStaffActive(staff: StaffMember): void {
    if (!staff.isActive) {
      throw new InactiveStaffError('Inactive staff member');
    }
  }

  private assertCanManage(business: Business, user: JwtPayload): void {
    if (business.ownerId !== user.sub) {
      throw new ForbiddenException(
        'Only the business owner can manage working hours',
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
