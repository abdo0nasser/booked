import { Module } from '@nestjs/common';
import { TimeOffModule } from './time-off/time-off.module.js';
import { WorkingHoursModule } from './working-hours/working-hours.module.js';
import { StaffAvailabilityController } from './staff-availability.controller.js';
import { ServiceAvailabilityController } from './service-availability.controller.js';
import { StaffAvailabilityService } from './staff-availability.service.js';
import { StaffAvailabilityRepository } from './staff-availability.repository.js';

@Module({
  imports: [TimeOffModule, WorkingHoursModule],
  providers: [StaffAvailabilityService, StaffAvailabilityRepository],
  controllers: [StaffAvailabilityController, ServiceAvailabilityController],
})
export class StaffAvailabilityModule {}
