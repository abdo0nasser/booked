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
import { TimeOffService } from './time-off.service.js';
import { CreateOrUpdateTimeOffDto } from './dto/create-time-off.dto.js';

@Controller('businesses/:businessId/staff/:staffId/time-off')
export class TimeOffController {
  constructor(private readonly timeOffService: TimeOffService) {}

  @Post()
  create(
    @Param('businessId', ParseIntPipe) businessId: number,
    @Param('staffId', ParseIntPipe) staffId: number,
    @Body() createTimeOffDto: CreateOrUpdateTimeOffDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.timeOffService.create(
      businessId,
      staffId,
      user,
      createTimeOffDto,
    );
  }

  @Public()
  @Get()
  getByStaffId(
    @Param('businessId', ParseIntPipe) businessId: number,
    @Param('staffId', ParseIntPipe) staffId: number,
  ) {
    return this.timeOffService.getByStaffId(businessId, staffId);
  }

  @Put(':id')
  update(
    @Param('businessId', ParseIntPipe) businessId: number,
    @Param('staffId', ParseIntPipe) staffId: number,
    @Body() updateTimeOffDto: CreateOrUpdateTimeOffDto,
    @Param('id', ParseIntPipe) timeOffId: number,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.timeOffService.update(
      businessId,
      staffId,
      user,
      timeOffId,
      updateTimeOffDto,
    );
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  delete(
    @Param('businessId', ParseIntPipe) businessId: number,
    @Param('staffId', ParseIntPipe) staffId: number,
    @Param('id', ParseIntPipe) timeOffId: number,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.timeOffService.deleteTimeOff(
      businessId,
      staffId,
      user,
      timeOffId,
    );
  }
}
