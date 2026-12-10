import { Controller, Get, Param, ParseIntPipe, Query } from '@nestjs/common';
import { Public } from '../../common/decorators/public.decorator.js';
import { GetAvailabilityDto } from './dto/get-staff-availability.dto.js';
import { StaffAvailabilityService } from './staff-availability.service.js';

@Controller('businesses/:businessId/staff/:staffId/availability')
export class StaffAvailabilityController {
  constructor(private readonly availabilityService: StaffAvailabilityService) {}

  @Public()
  @Get()
  getStaffAvailability(
    @Param('businessId', ParseIntPipe) businessId: number,
    @Param('staffId', ParseIntPipe) staffId: number,
    @Query() query: GetAvailabilityDto,
  ) {
    return this.availabilityService.getStaffAvailability(
      businessId,
      staffId,
      query.date,
    );
  }
}
