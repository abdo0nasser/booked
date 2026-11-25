import { Module } from '@nestjs/common';
import { ServicesController } from './services.controller.js';
import { ServicesService } from './services.service.js';
import { ServicesRepository } from './services.repository.js';
import { BusinessesModule } from '../businesses/businesses.module.js';
import { StaffModule } from '../staff/staff.module.js';

@Module({
  imports: [BusinessesModule, StaffModule],
  controllers: [ServicesController],
  providers: [ServicesService, ServicesRepository],
  exports: [ServicesService],
})
export class ServicesModule {}
