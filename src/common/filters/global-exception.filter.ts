import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  HttpStatus,
  Injectable,
  BadRequestException,
  Logger,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { ZodValidationException } from 'nestjs-zod';
import { z } from 'zod';
import { DomainError } from '../errors/database.error.js';
import { ERROR_STATUS_MAP } from '../errors/error-status-map.js';

@Injectable()
@Catch()
export class GlobalExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(GlobalExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();
    const { status, code, message, details, logLevel } =
      this.normalizeException(exception);

    // 4xx are already in the request log; log security denials explicitly
    if (logLevel === 'error') {
      this.logger.error(
        { err: exception, code, status, path: request.url },
        'Request failed',
      );
    } else if (
      status === HttpStatus.FORBIDDEN ||
      status === HttpStatus.TOO_MANY_REQUESTS
    ) {
      this.logger.warn({ code, status, path: request.url }, 'Request denied');
    }

    return response.status(status).json({
      success: false,
      data: null,
      error: { code, message, details },
      timestamp: new Date().toISOString(),
    });
  }

  private normalizeException(exception: unknown): {
    status: number;
    code: string;
    message: string;
    details?: unknown;
    logLevel: 'warn' | 'error';
  } {
    if (exception instanceof DomainError) {
      const status =
        ERROR_STATUS_MAP[exception.code] ?? HttpStatus.INTERNAL_SERVER_ERROR;
      return {
        status: status,
        code: exception.code,
        message: exception.message,
        details: (exception as any).cause,
        logLevel: status.valueOf() >= 500 ? 'error' : 'warn',
      };
    }

    // 2. class-validator's shape (a special case of HttpException)
    if (exception instanceof BadRequestException) {
      const res = exception.getResponse();
      if (
        typeof res === 'object' &&
        res !== null &&
        Array.isArray((res as any).message)
      ) {
        return {
          status: HttpStatus.BAD_REQUEST,
          code: 'VALIDATION_ERROR',
          message: 'Validation failed',
          details: (res as any).message,
          logLevel: 'warn',
        };
      }
    }

    // nestjs-zod throws this for failed request validation
    if (exception instanceof ZodValidationException) {
      const issues = (exception.getZodError() as z.ZodError).issues;
      return {
        status: HttpStatus.BAD_REQUEST,
        code: 'ZODVALIDATION',
        message: 'Validation failed',
        details: issues.map((issue) => ({
          field: issue.path.join('.'),
          message: issue.message,
        })),
        logLevel: 'warn',
      };
    }

    // 3. Any other Nest HttpException (UnauthorizedException, ForbiddenException, etc.)
    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const res = exception.getResponse();
      const message =
        typeof res === 'string'
          ? res
          : ((res as any).message ?? exception.message);
      return {
        status,
        code: exception.constructor.name.replace('Exception', '').toUpperCase(),
        message,
        logLevel: exception.getStatus() >= 500 ? 'error' : 'warn',
      };
    }

    // 4. A genuine JS Error that isn't an HttpException (bug, driver error, etc.)
    if (exception instanceof Error) {
      return {
        status: HttpStatus.INTERNAL_SERVER_ERROR,
        code: 'INTERNAL_SERVER_ERROR',
        message: 'Something went wrong',
        details: undefined,
        logLevel: 'error',
      };
    }

    // 5. Someone threw a non-Error value (string, plain object, undefined...) e.g. `throw 'oops'`
    return {
      status: HttpStatus.INTERNAL_SERVER_ERROR,
      code: 'UNKNOWN_ERROR',
      message: 'Something went wrong',
      logLevel: 'error',
    };
  }
}

export default GlobalExceptionFilter;
