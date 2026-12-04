import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Post,
  Put,
} from '@nestjs/common';
import { CurrentUser } from '../../../common/decorators/current-user.decorator.js';
import { Public } from '../../../common/decorators/public.decorator.js';
import type { JwtPayload } from '../../../common/interfaces/jwt-payload.js';
import { WorkingHoursService } from './working-hours.service.js';
import { CreateOrUpdateWorkingHoursDto } from './dto/create-working-hours.dto.js';

@Controller('businesses/:businessId/staff/:staffId/working-hours')
export class WorkingHoursController {
  constructor(private readonly workingHoursService: WorkingHoursService) {}

  @Post()
  create(
    @Param('businessId', ParseIntPipe) businessId: number,
    @Param('staffId', ParseIntPipe) staffId: number,
    @Body() createWorkingHoursDto: CreateOrUpdateWorkingHoursDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.workingHoursService.create(
      businessId,
      staffId,
      user,
      createWorkingHoursDto,
    );
  }

  @Public()
  @Get()
  getByStaffId(
    @Param('businessId', ParseIntPipe) businessId: number,
    @Param('staffId', ParseIntPipe) staffId: number,
  ) {
    return this.workingHoursService.getByStaffId(businessId, staffId);
  }

  @Put(':id')
  update(
    @Param('businessId', ParseIntPipe) businessId: number,
    @Param('staffId', ParseIntPipe) staffId: number,
    @Body() updateWorkingHoursDto: CreateOrUpdateWorkingHoursDto,
    @Param('id', ParseIntPipe) workingHoursId: number,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.workingHoursService.update(
      businessId,
      staffId,
      user,
      workingHoursId,
      updateWorkingHoursDto,
    );
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  delete(
    @Param('businessId', ParseIntPipe) businessId: number,
    @Param('staffId', ParseIntPipe) staffId: number,
    @Param('id', ParseIntPipe) workingHoursId: number,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.workingHoursService.deleteWorkingHours(
      businessId,
      staffId,
      user,
      workingHoursId,
    );
  }
}
