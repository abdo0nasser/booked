import { Module } from '@nestjs/common';
import { StaffAvailabilityService } from './staff-availability.service.js';
import { TimeOffModule } from './time-off/time-off.module.js';
import { WorkingHoursModule } from './working-hours/working-hours.module.js';

@Module({
  imports: [TimeOffModule, WorkingHoursModule],
  providers: [StaffAvailabilityService],
})
export class StaffAvailabilityModule {}
