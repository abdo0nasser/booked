import { Module } from '@nestjs/common';
import { AppController } from './app.controller.js';
import { DrizzleModule } from '@nestjs/drizzle';
import { drizzle } from 'drizzle-orm/node-postgres';
import { relations } from './database/schema/relations.js';
import { UsersModule } from './modules/users/user.module.js';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { AuthModule } from './modules/auth/auth.module.js';
import config from './config/config.js';
import configValidation from './config/config.validation.js';
import { APP_FILTER, APP_GUARD, APP_PIPE } from '@nestjs/core';
import { ZodValidationPipe } from 'nestjs-zod';
import { ThrottlerGuard, ThrottlerModule, minutes } from '@nestjs/throttler';
import GlobalExceptionFilter from './common/filters/global-exception.filter.js';
import { JwtAuthGuard } from './modules/auth/guards/jwt.guard.js';
import { BusinessesModule } from './modules/businesses/businesses.module.js';
import { AppLoggerModule } from './modules/app-logger/app-logger.module.js';
import { CachingModule } from './modules/cache/cache.module.js';
import { StaffModule } from './modules/staff/staff.module.js';
import { ServicesModule } from './modules/services/services.module.js';
import { StaffAvailabilityModule } from './modules/staff-availability/staff-availability.module.js';
import { StorageModule } from './modules/storage/storage.module.js';
import { BookingsModule } from './modules/bookings/bookings.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      load: [config],
      validationSchema: configValidation,
    }),
    DrizzleModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        drizzle,
        connection: configService.getOrThrow<string>('database.url'),
        relations,
      }),
    }),
    AppLoggerModule,
    CachingModule,
    ThrottlerModule.forRoot([{ name: 'default', ttl: minutes(1), limit: 100 }]),
    UsersModule,
    AuthModule,
    BusinessesModule,
    StaffModule,
    ServicesModule,
    StaffAvailabilityModule,
    StorageModule,
    BookingsModule,
  ],
  controllers: [AppController],
  providers: [
    {
      provide: APP_GUARD,
      useClass: JwtAuthGuard,
    },
    {
      provide: APP_PIPE,
      useClass: ZodValidationPipe,
    },
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    {
      provide: APP_FILTER,
      useClass: GlobalExceptionFilter,
    },
  ],
})
export class AppModule {}
