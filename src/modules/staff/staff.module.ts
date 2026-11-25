import { Module } from '@nestjs/common';
import { StaffController } from './staff.controller.js';
import { StaffService } from './staff.service.js';
import { StaffRepository } from './staff.repository.js';
import { BusinessesModule } from '../businesses/businesses.module.js';

@Module({
  imports: [BusinessesModule],
  controllers: [StaffController],
  providers: [StaffService, StaffRepository],
  exports: [StaffService],
})
export class StaffModule {}
