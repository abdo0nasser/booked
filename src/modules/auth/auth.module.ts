import { Module } from '@nestjs/common';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { UserModule } from '../user/user.module.js';
import { CredentialsService } from './credentials.service.js';

@Module({
  imports: [UserModule],
  controllers: [AuthController],
  providers: [AuthService, CredentialsService],
})
export class AuthModule {}
