import { Module } from '@nestjs/common';
import { BusinessesService } from './businesses.service.js';
import { BusinessesController } from './businesses.controller.js';
import { UsersModule } from '../users/user.module.js';
import { BusinessesRepository } from './businesses.repository.js';

@Module({
  imports: [UsersModule],
  providers: [BusinessesService, BusinessesRepository],
  controllers: [BusinessesController],
  exports: [BusinessesService],
})
export class BusinessesModule {}
