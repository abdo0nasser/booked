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
  Res,
  UseGuards,
} from '@nestjs/common';
import type { Response } from 'express';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { Public } from '../../common/decorators/public.decorator.js';
import { NonEmptyBodyGuard } from '../../common/guards/non-empty-body.guard.js';
import type { JwtPayload } from '../../common/interfaces/jwt-payload.js';
import { CreateServiceDto } from './dto/create-service.dto.js';
import { UpdateServiceDto } from './dto/update-service.dto.js';
import { ServicesService } from './services.service.js';

@Controller('businesses/:businessId/services')
export class ServicesController {
  constructor(private readonly servicesService: ServicesService) {}

  @Post()
  create(
    @Param('businessId', ParseIntPipe) businessId: number,
    @Body() dto: CreateServiceDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.servicesService.create(businessId, user, dto);
  }

  @Get()
  @Public()
  list(@Param('businessId', ParseIntPipe) businessId: number) {
    return this.servicesService.list(businessId);
  }

  @Get('by-staff/:staffId')
  @Public()
  listForStaff(
    @Param('businessId', ParseIntPipe) businessId: number,
    @Param('staffId', ParseIntPipe) staffId: number,
  ) {
    return this.servicesService.listForStaff(businessId, staffId);
  }

  @Get(':serviceId')
  @Public()
  get(
    @Param('businessId', ParseIntPipe) businessId: number,
    @Param('serviceId', ParseIntPipe) serviceId: number,
  ) {
    return this.servicesService.get(businessId, serviceId);
  }

  @Patch(':serviceId')
  @UseGuards(NonEmptyBodyGuard)
  update(
    @Param('businessId', ParseIntPipe) businessId: number,
    @Param('serviceId', ParseIntPipe) serviceId: number,
    @Body() dto: UpdateServiceDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.servicesService.update(businessId, serviceId, user, dto);
  }

  @Patch(':serviceId/activate')
  activate(
    @Param('businessId', ParseIntPipe) businessId: number,
    @Param('serviceId', ParseIntPipe) serviceId: number,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.servicesService.activate(businessId, serviceId, user);
  }

  @Patch(':serviceId/deactivate')
  deactivate(
    @Param('businessId', ParseIntPipe) businessId: number,
    @Param('serviceId', ParseIntPipe) serviceId: number,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.servicesService.deactivate(businessId, serviceId, user);
  }

  @Delete(':serviceId')
  @HttpCode(HttpStatus.NO_CONTENT)
  delete(
    @Param('businessId', ParseIntPipe) businessId: number,
    @Param('serviceId', ParseIntPipe) serviceId: number,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.servicesService.delete(businessId, serviceId, user);
  }

  @Get(':serviceId/staff')
  @Public()
  listStaff(
    @Param('businessId', ParseIntPipe) businessId: number,
    @Param('serviceId', ParseIntPipe) serviceId: number,
  ) {
    return this.servicesService.listStaffForService(businessId, serviceId);
  }

  @Post(':serviceId/staff/:staffId')
  async assignStaff(
    @Param('businessId', ParseIntPipe) businessId: number,
    @Param('serviceId', ParseIntPipe) serviceId: number,
    @Param('staffId', ParseIntPipe) staffId: number,
    @CurrentUser() user: JwtPayload,
    @Res({ passthrough: true }) response: Response,
  ) {
    const { assignment, created } = await this.servicesService.assignToStaff(
      businessId,
      staffId,
      serviceId,
      user,
    );
    if (!created) {
      response.status(HttpStatus.NO_CONTENT);
      return;
    }

    response.status(HttpStatus.CREATED);
    return assignment;
  }

  @Delete(':serviceId/staff/:staffId')
  @HttpCode(HttpStatus.NO_CONTENT)
  unassignStaff(
    @Param('businessId', ParseIntPipe) businessId: number,
    @Param('serviceId', ParseIntPipe) serviceId: number,
    @Param('staffId', ParseIntPipe) staffId: number,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.servicesService.unassignFromStaff(
      businessId,
      staffId,
      serviceId,
      user,
    );
  }
}
