import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { BusinessesRepository } from './businesses.repository.js';
import { CreateBusinessDto } from './dto/create-business.dto.js';
import { JwtPayload } from '../../common/interfaces/jwt-payload.js';
import { UpdateBusinessDto } from './dto/update-business.dto.js';
import { PaginationDto } from '../../common/pagination.dto.js';

@Injectable()
export class BusinessesService {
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
      throw new ConflictException('Business exist with this handle');
    }

    const businessData = {
      ...createBusinessData,
      ownerId: user.sub,
    };

    const createdBusiness =
      await this.businessesRepository.createBusiness(businessData);

    return createdBusiness;
  }

  async deleteBusiness(id: number, user: JwtPayload) {
    const business = await this.businessesRepository.getBusinessById(id);

    if (!business) throw new NotFoundException('Business not found');

    if (business.ownerId !== user.sub)
      throw new ForbiddenException('Only the owner can delete his business');

    await this.businessesRepository.deleteBusinessById(id, user.sub);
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

    if (business.ownerId !== user.sub) {
      throw new ForbiddenException('Only the owner can update a business');
    }

    if (Object.entries(updateBusinessDto).length === 0) return business;

    const updatedBusiness = await this.businessesRepository.updateBusiness(
      id,
      user.sub,
      updateBusinessDto,
    );

    return updatedBusiness;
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
}
