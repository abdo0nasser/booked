import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { ZodValidationPipe } from 'nestjs-zod';
import { BookingsController } from './bookings.controller.js';
import { BookingsService } from './bookings.service.js';
import { JwtAuthGuard } from '../auth/guards/jwt.guard.js';
import {
  BusinessBookingsController,
  StaffBookingsController,
} from './bookings.controller.js';

describe('BookingsController HTTP boundary', () => {
  it('does not accept customerId in customer booking requests', async () => {
    const service = {
      createCustomerBooking: vi.fn(),
    };
    const module = await Test.createTestingModule({
      controllers: [BookingsController],
      providers: [{ provide: BookingsService, useValue: service }],
    }).compile();
    const app: INestApplication = module.createNestApplication();
    app.useGlobalPipes(new ZodValidationPipe());
    app.useGlobalGuards({
      canActivate(context) {
        const request = context.switchToHttp().getRequest();
        request.user = {
          sub: 42,
          email: 'customer@example.test',
          username: 'customer',
        };
        return true;
      },
    } as JwtAuthGuard);
    await app.init();

    const response = await request(app.getHttpServer()).post('/bookings').send({
      businessId: 1,
      serviceId: 2,
      staffId: 3,
      startsAt: '2031-01-02T09:00:00.000Z',
      customerId: 999,
    });
    expect(response.status).toBe(400);
    expect(service.createCustomerBooking).not.toHaveBeenCalled();
    await app.close();
  });

  it('validates customer booking payload and passes only allowed fields to the service', async () => {
    const service = {
      createCustomerBooking: vi
        .fn()
        .mockResolvedValue({ id: 10, customerId: 42 }),
    };
    const module = await Test.createTestingModule({
      controllers: [BookingsController],
      providers: [{ provide: BookingsService, useValue: service }],
    }).compile();
    const app: INestApplication = module.createNestApplication();
    app.useGlobalPipes(new ZodValidationPipe());
    app.useGlobalGuards({
      canActivate(context) {
        const request = context.switchToHttp().getRequest();
        request.user = {
          sub: 42,
          email: 'customer@example.test',
          username: 'customer',
        };
        return true;
      },
    } as JwtAuthGuard);
    await app.init();
    const response = await request(app.getHttpServer()).post('/bookings').send({
      businessId: 1,
      serviceId: 2,
      staffId: 3,
      startsAt: '2031-01-02T09:00:00.000Z',
    });
    expect(response.status).toBe(201);
    expect(service.createCustomerBooking).toHaveBeenCalledWith(
      { sub: 42, email: 'customer@example.test', username: 'customer' },
      expect.objectContaining({ businessId: 1, serviceId: 2, staffId: 3 }),
    );
    await app.close();
  });

  it('scopes manager routes to the business path and forwards owner identity', async () => {
    const service = {
      listBusinessBookings: vi.fn().mockResolvedValue([]),
    };
    const module = await Test.createTestingModule({
      controllers: [BusinessBookingsController],
      providers: [{ provide: BookingsService, useValue: service }],
    }).compile();
    const app: INestApplication = module.createNestApplication();
    app.useGlobalPipes(new ZodValidationPipe());
    app.useGlobalGuards({
      canActivate(context) {
        context.switchToHttp().getRequest().user = {
          sub: 42,
          email: 'owner@example.test',
          username: 'owner',
        };
        return true;
      },
    } as JwtAuthGuard);
    await app.init();
    const response = await request(app.getHttpServer()).get(
      '/businesses/8/bookings?page=1&limit=10',
    );
    expect(response.status).toBe(200);
    expect(service.listBusinessBookings).toHaveBeenCalledWith(
      8,
      { sub: 42, email: 'owner@example.test', username: 'owner' },
      expect.objectContaining({ page: 1, limit: 10 }),
    );
    await app.close();
  });

  it('routes staff booking lists through the requested staff membership identity', async () => {
    const service = {
      listStaffBookings: vi.fn().mockResolvedValue([]),
    };
    const module = await Test.createTestingModule({
      controllers: [StaffBookingsController],
      providers: [{ provide: BookingsService, useValue: service }],
    }).compile();
    const app: INestApplication = module.createNestApplication();
    app.useGlobalPipes(new ZodValidationPipe());
    app.useGlobalGuards({
      canActivate(context) {
        context.switchToHttp().getRequest().user = {
          sub: 42,
          email: 'staff@example.test',
          username: 'staff',
        };
        return true;
      },
    } as JwtAuthGuard);
    await app.init();
    const response = await request(app.getHttpServer()).get(
      '/businesses/8/staff/9/bookings?status=confirmed',
    );
    expect(response.status).toBe(200);
    expect(service.listStaffBookings).toHaveBeenCalledWith(
      8,
      9,
      { sub: 42, email: 'staff@example.test', username: 'staff' },
      expect.objectContaining({ status: 'confirmed' }),
    );
    await app.close();
  });

  it('returns not found when a customer requests a booking outside their account', async () => {
    const service = {
      getCustomerBooking: vi
        .fn()
        .mockRejectedValue(new Error('Booking not found')),
    };
    const module = await Test.createTestingModule({
      controllers: [BookingsController],
      providers: [{ provide: BookingsService, useValue: service }],
    }).compile();
    const app: INestApplication = module.createNestApplication();
    app.useGlobalPipes(new ZodValidationPipe());
    app.useGlobalFilters({
      catch(error: Error, host: any) {
        host
          .switchToHttp()
          .getResponse()
          .status(404)
          .json({ message: error.message });
      },
    } as never);
    app.useGlobalGuards({
      canActivate(context) {
        context.switchToHttp().getRequest().user = {
          sub: 42,
          email: 'customer@example.test',
          username: 'customer',
        };
        return true;
      },
    } as JwtAuthGuard);
    await app.init();
    const response = await request(app.getHttpServer()).get('/bookings/1000');
    expect(response.status).toBe(404);
    expect(service.getCustomerBooking).toHaveBeenCalledWith(
      { sub: 42, email: 'customer@example.test', username: 'customer' },
      1000,
    );
    await app.close();
  });

  it('validates pagination and date ranges on customer lists', async () => {
    const service = { listCustomerBookings: vi.fn().mockResolvedValue([]) };
    const module = await Test.createTestingModule({
      controllers: [BookingsController],
      providers: [{ provide: BookingsService, useValue: service }],
    }).compile();
    const app: INestApplication = module.createNestApplication();
    app.useGlobalPipes(new ZodValidationPipe());
    app.useGlobalGuards({
      canActivate(context) {
        context.switchToHttp().getRequest().user = {
          sub: 42,
          email: 'customer@example.test',
          username: 'customer',
        };
        return true;
      },
    } as JwtAuthGuard);
    await app.init();
    const invalid = await request(app.getHttpServer()).get('/bookings?page=0');
    expect(invalid.status).toBe(400);
    expect(service.listCustomerBookings).not.toHaveBeenCalled();
    const valid = await request(app.getHttpServer()).get(
      '/bookings?page=2&limit=5',
    );
    expect(valid.status).toBe(200);
    expect(service.listCustomerBookings).toHaveBeenCalledWith(
      expect.objectContaining({ sub: 42 }),
      expect.objectContaining({ page: 2, limit: 5 }),
    );
    await app.close();
  });
});
