import { Module } from '@nestjs/common';
import { WorkingHoursService } from './working-hours.service.js';
import { WorkingHoursController } from './working-hours.controller.js';
import { WorkingHoursRepository } from './working-hours.repository.js';
import { BusinessesModule } from '../../businesses/businesses.module.js';
import { StaffModule } from '../../staff/staff.module.js';

@Module({
  imports: [BusinessesModule, StaffModule],
  providers: [WorkingHoursService, WorkingHoursRepository],
  controllers: [WorkingHoursController],
  exports: [WorkingHoursService],
})
export class WorkingHoursModule {}
