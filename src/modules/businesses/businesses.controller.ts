import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { CreateBusinessDto } from './dto/create-business.dto.js';
import { UpdateBusinessDto } from './dto/update-business.dto.js';
import { PaginationDto } from '../../common/pagination.dto.js';
import { BusinessesService } from './businesses.service.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { type JwtPayload } from '../../common/interfaces/jwt-payload.js';
import { Public } from '../../common/decorators/public.decorator.js';
import { NonEmptyBodyGuard } from '../../common/guards/non-empty-body.guard.js';

@Controller('businesses')
export class BusinessesController {
  constructor(private readonly businessService: BusinessesService) {}

  @Post()
  async createBusiness(
    @Body() createBusinessDto: CreateBusinessDto,
    @CurrentUser() user: JwtPayload,
  ) {
    const createdBusiness = await this.businessService.createBusiness(
      createBusinessDto,
      user,
    );
    return createdBusiness;
  }

  @Patch(':id')
  @UseGuards(NonEmptyBodyGuard)
  async updateBusiness(
    @Param('id', ParseIntPipe) id: number,
    @Body() updateBusinessDto: UpdateBusinessDto,
    @CurrentUser() user: JwtPayload,
  ) {
    const updatedBusiness = await this.businessService.updateBusiness(
      id,
      user,
      updateBusinessDto,
    );
    return updatedBusiness;
  }

  @Patch(':id/deactivate')
  async deactivateBusiness(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: JwtPayload,
  ) {
    return await this.businessService.deactivateBusiness(id, user);
  }

  @Patch(':id/activate')
  async activateBusiness(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: JwtPayload,
  ) {
    return await this.businessService.activateBusiness(id, user);
  }

  @Public()
  @Get()
  async listBusinesses(@Query() paginationDto: PaginationDto) {
    const businesses = await this.businessService.listBusinesses(paginationDto);
    return businesses;
  }

  @Public()
  @Get('h/:handle')
  async getBusinessByHandle(@Param('handle') handle: string) {
    const business = await this.businessService.getBusinessByHandle(handle);
    return business;
  }

  @Public()
  @Get('i/:id')
  async getBusinessById(@Param('id', ParseIntPipe) id: number) {
    const business = await this.businessService.getBusinessById(id);
    return business;
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async deleteBusiness(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: JwtPayload,
  ) {
    await this.businessService.deleteBusiness(id, user);
  }
}
