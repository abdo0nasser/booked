import { Module } from '@nestjs/common';
import { TimeOffController } from './time-off.controller.js';
import { TimeOffService } from './time-off.service.js';
import { TimeOffRepository } from './time-off.repository.js';
import { StaffModule } from '../../staff/staff.module.js';
import { BusinessesModule } from '../../businesses/businesses.module.js';

@Module({
  imports: [BusinessesModule, StaffModule],
  providers: [TimeOffService, TimeOffRepository],
  controllers: [TimeOffController],
  exports: [TimeOffService],
})
export class TimeOffModule {}
