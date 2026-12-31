import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { BusinessesService } from '../businesses/businesses.service.js';
import { StaffService } from '../staff/staff.service.js';
import { ServicesRepository } from './services.repository.js';
import type { JwtPayload } from '../../common/interfaces/jwt-payload.js';
import { assertBusinessOwner } from '../../common/ownership.js';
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

  activate(businessId: number, serviceId: number, user: JwtPayload) {
    return this.setActive(businessId, serviceId, user, true);
  }

  deactivate(businessId: number, serviceId: number, user: JwtPayload) {
    return this.setActive(businessId, serviceId, user, false);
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
    await this.businessesService.getActiveBusiness(businessId);
    const service = await this.servicesRepository.findById(
      businessId,
      serviceId,
    );
    if (!service || !service.isActive)
      throw new NotFoundException('Service not found');
    return service;
  }

  async list(businessId: number) {
    await this.businessesService.getActiveBusiness(businessId);
    return this.servicesRepository.listForBusiness(businessId);
  }

  async listForStaff(businessId: number, staffId: number) {
    await this.businessesService.getActiveBusiness(businessId);
    await this.staffService.getActiveStaffMember(staffId, businessId);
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
    assertBusinessOwner(
      business,
      user,
      'Only the business owner can manage services',
    );
  }

  private async setActive(
    businessId: number,
    serviceId: number,
    user: JwtPayload,
    isActive: boolean,
  ) {
    await this.assertOwner(businessId, user);
    const current = await this.requireService(businessId, serviceId);
    if (current.isActive === isActive) return current;

    const service = await this.servicesRepository.setActive(
      businessId,
      serviceId,
      isActive,
    );
    if (!service) throw new NotFoundException('Service not found');

    this.logger.log(
      { actorId: user.sub, businessId, serviceId },
      isActive ? 'Service activated' : 'Service deactivated',
    );

    return service;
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
