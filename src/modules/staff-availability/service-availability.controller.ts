import { Controller, Get, Param, ParseIntPipe, Query } from '@nestjs/common';
import { Public } from '../../common/decorators/public.decorator.js';
import { GetAvailabilityDto } from './dto/get-staff-availability.dto.js';
import { StaffAvailabilityService } from './staff-availability.service.js';

@Controller(
  'businesses/:businessId/staff/:staffId/services/:serviceId/availability',
)
export class ServiceAvailabilityController {
  constructor(private readonly availabilityService: StaffAvailabilityService) {}

  @Public()
  @Get()
  getServiceSlots(
    @Param('businessId', ParseIntPipe) businessId: number,
    @Param('staffId', ParseIntPipe) staffId: number,
    @Param('serviceId', ParseIntPipe) serviceId: number,
    @Query() query: GetAvailabilityDto,
  ) {
    return this.availabilityService.getServiceSlots(
      businessId,
      staffId,
      serviceId,
      query.date,
    );
  }
}
