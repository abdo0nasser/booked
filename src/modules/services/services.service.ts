import {
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { BusinessesService } from '../businesses/businesses.service.js';
import { StaffService } from '../staff/staff.service.js';
import { ServicesRepository } from './services.repository.js';
import type { JwtPayload } from '../../common/interfaces/jwt-payload.js';
import type { CreateServiceDto } from './dto/create-service.dto.js';
import type { UpdateServiceDto } from './dto/update-service.dto.js';

@Injectable()
export class ServicesService {
  private readonly logger = new Logger(ServicesService.name);

  constructor(
    private readonly servicesRepository: ServicesRepository,
    private readonly businessesService: BusinessesService,
    private readonly staffService: StaffService,
  ) {}

  async create(businessId: number, user: JwtPayload, dto: CreateServiceDto) {
    await this.assertOwner(businessId, user);
    const created = await this.servicesRepository.create(businessId, dto);

    this.logger.log(
      { actorId: user.sub, businessId, serviceId: created.id },
      'Service created',
    );

    return created;
  }

  async update(
    businessId: number,
    serviceId: number,
    user: JwtPayload,
    dto: UpdateServiceDto,
  ) {
    await this.assertOwner(businessId, user);
    if (Object.keys(dto).length === 0)
      return this.requireService(businessId, serviceId);
    const updated = await this.servicesRepository.update(
      businessId,
      serviceId,
      dto,
    );
    if (!updated) throw new NotFoundException('Service not found');

    this.logger.log(
      {
        actorId: user.sub,
        businessId,
        serviceId,
        fields: Object.keys(dto),
      },
      'Service updated',
    );

    return updated;
  }

  async activate(businessId: number, serviceId: number, user: JwtPayload) {
    await this.assertOwner(businessId, user);
    const current = await this.requireService(businessId, serviceId);
    if (current.isActive) return current;

    const service = await this.servicesRepository.setActive(
      businessId,
      serviceId,
      true,
    );
    if (!service) throw new NotFoundException('Service not found');

    this.logger.log(
      { actorId: user.sub, businessId, serviceId },
      'Service activated',
    );

    return service;
  }

  async deactivate(businessId: number, serviceId: number, user: JwtPayload) {
    await this.assertOwner(businessId, user);
    const current = await this.requireService(businessId, serviceId);
    if (!current.isActive) return current;

    const service = await this.servicesRepository.setActive(
      businessId,
      serviceId,
      false,
    );
    if (!service) throw new NotFoundException('Service not found');

    this.logger.log(
      { actorId: user.sub, businessId, serviceId },
      'Service deactivated',
    );

    return service;
  }

  async delete(businessId: number, serviceId: number, user: JwtPayload) {
    await this.assertOwner(businessId, user);
    const deleted = await this.servicesRepository.delete(businessId, serviceId);
    if (!deleted) throw new NotFoundException('Service not found');

    this.logger.log(
      { actorId: user.sub, businessId, serviceId },
      'Service deleted',
    );
  }

  async get(businessId: number, serviceId: number) {
    const business = await this.businessesService.getBusinessById(businessId);
    if (!business.isActive) throw new NotFoundException('Business not found');
    const service = await this.servicesRepository.findById(
      businessId,
      serviceId,
    );
    if (!service || !service.isActive)
      throw new NotFoundException('Service not found');
    return service;
  }

  async list(businessId: number) {
    const business = await this.businessesService.getBusinessById(businessId);
    if (!business.isActive) throw new NotFoundException('Business not found');
    return this.servicesRepository.listForBusiness(businessId);
  }

  async listForStaff(businessId: number, staffId: number) {
    const business = await this.businessesService.getBusinessById(businessId);
    if (!business.isActive) throw new NotFoundException('Business not found');
    const staff = await this.staffService.getStaffMember(staffId, businessId);
    if (!staff.isActive) throw new NotFoundException('Staff member not found');
    return this.servicesRepository.listForStaff(businessId, staffId);
  }

  async listStaffForService(businessId: number, serviceId: number) {
    await this.get(businessId, serviceId);
    return this.servicesRepository.listStaffForService(businessId, serviceId);
  }

  async assignToStaff(
    businessId: number,
    staffId: number,
    serviceId: number,
    user: JwtPayload,
  ) {
    await this.assertOwner(businessId, user);
    const result = await this.servicesRepository.assignToStaff(
      businessId,
      staffId,
      serviceId,
    );
    if (!result)
      throw new NotFoundException(
        'Staff member or service not found in this business',
      );

    if (result.created) {
      this.logger.log(
        { actorId: user.sub, businessId, staffId, serviceId },
        'Service assigned to staff',
      );
    }

    return result;
  }

  async unassignFromStaff(
    businessId: number,
    staffId: number,
    serviceId: number,
    user: JwtPayload,
  ) {
    await this.assertOwner(businessId, user);
    const deleted = await this.servicesRepository.unassignFromStaff(
      businessId,
      staffId,
      serviceId,
    );
    if (!deleted) throw new NotFoundException('Service assignment not found');

    this.logger.log(
      { actorId: user.sub, businessId, staffId, serviceId },
      'Service unassigned from staff',
    );
  }

  private async assertOwner(businessId: number, user: JwtPayload) {
    const business = await this.businessesService.getBusinessById(businessId);
    if (business.ownerId !== user.sub) {
      throw new ForbiddenException(
        'Only the business owner can manage services',
      );
    }
    return business;
  }

  private async requireService(businessId: number, serviceId: number) {
    const service = await this.servicesRepository.findById(
      businessId,
      serviceId,
    );
    if (!service) throw new NotFoundException('Service not found');
    return service;
  }
}
