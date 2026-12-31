import {
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { BusinessesRepository } from './businesses.repository.js';
import { CreateBusinessDto } from './dto/create-business.dto.js';
import { JwtPayload } from '../../common/interfaces/jwt-payload.js';
import { UpdateBusinessDto } from './dto/update-business.dto.js';
import { PaginationDto } from '../../common/pagination.dto.js';
import { assertBusinessOwner } from '../../common/ownership.js';

@Injectable()
export class BusinessesService {
  private readonly logger = new Logger(BusinessesService.name);

  constructor(private readonly businessesRepository: BusinessesRepository) {}

  async createBusiness(
    createBusinessData: CreateBusinessDto,
    user: JwtPayload,
  ) {
    const businessWithHandle =
      await this.businessesRepository.getBusinessByHandle(
        createBusinessData.handle,
      );

    if (businessWithHandle) {
      throw new ConflictException('A business with this handle already exists');
    }

    const businessData = {
      ...createBusinessData,
      ownerId: user.sub,
    };

    const createdBusiness =
      await this.businessesRepository.createBusiness(businessData);

    this.logger.log(
      { actorId: user.sub, businessId: createdBusiness.id },
      'Business created',
    );

    return createdBusiness;
  }

  async deleteBusiness(id: number, user: JwtPayload) {
    const business = await this.businessesRepository.getBusinessById(id);

    if (!business) throw new NotFoundException('Business not found');

    assertBusinessOwner(
      business,
      user,
      'Only the owner can delete this business',
    );

    await this.businessesRepository.deleteBusinessById(id, user.sub);
    this.logger.log({ actorId: user.sub, businessId: id }, 'Business deleted');
  }

  async updateBusiness(
    id: number,
    user: JwtPayload,
    updateBusinessDto: UpdateBusinessDto,
  ) {
    const business = await this.businessesRepository.getBusinessById(id);

    if (!business) {
      throw new NotFoundException('Business not found');
    }

    assertBusinessOwner(business, user, 'Only the owner can update a business');

    if (Object.entries(updateBusinessDto).length === 0) return business;

    const updatedBusiness = await this.businessesRepository.updateBusiness(
      id,
      user.sub,
      updateBusinessDto,
    );
    this.logger.log(
      {
        actorId: user.sub,
        businessId: id,
        fields: Object.keys(updateBusinessDto),
      },
      'Business updated',
    );

    return updatedBusiness;
  }

  async deactivateBusiness(id: number, user: JwtPayload) {
    const business = await this.assertBusinessOwner(id, user);
    if (!business.isActive) return business;

    const deactivatedBusiness =
      await this.businessesRepository.deactivateBusiness(id, user.sub);
    if (!deactivatedBusiness) throw new NotFoundException('Business not found');

    this.logger.log(
      { actorId: user.sub, businessId: id },
      'Business deactivated',
    );
    return deactivatedBusiness;
  }

  async activateBusiness(id: number, user: JwtPayload) {
    const business = await this.assertBusinessOwner(id, user);
    if (business.isActive) return business;

    const activatedBusiness = await this.businessesRepository.activateBusiness(
      id,
      user.sub,
    );
    if (!activatedBusiness) throw new NotFoundException('Business not found');

    this.logger.log(
      { actorId: user.sub, businessId: id },
      'Business activated',
    );
    return activatedBusiness;
  }

  private async assertBusinessOwner(id: number, user: JwtPayload) {
    const business = await this.businessesRepository.getBusinessById(id);
    if (!business) throw new NotFoundException('Business not found');
    assertBusinessOwner(
      business,
      user,
      'Only the owner can change business status',
    );
    return business;
  }

  async getBusinessById(id: number) {
    const business = await this.businessesRepository.getBusinessById(id);

    if (!business) throw new NotFoundException('No business with this id');

    return business;
  }

  async getBusinessByHandle(handle: string) {
    const business =
      await this.businessesRepository.getBusinessByHandle(handle);

    if (!business) throw new NotFoundException('No business with this handle');

    return business;
  }

  async listBusinesses(pagination: PaginationDto) {
    const business = await this.businessesRepository.listBusinesses(pagination);

    return business;
  }

  /** Like getBusinessById, but inactive businesses are reported as missing. */
  async getActiveBusiness(id: number) {
    const business = await this.getBusinessById(id);
    if (!business.isActive) throw new NotFoundException('Business not found');
    return business;
  }
}
