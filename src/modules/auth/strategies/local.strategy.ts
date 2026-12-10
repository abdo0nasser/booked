import { Strategy } from 'passport-local';
import { PassportStrategy } from '@nestjs/passport';
import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ZodValidationException } from 'nestjs-zod';
import { AuthService } from '../auth.service.js';
import { SigninDto } from '../dto/index.js';
import { User } from '../../../database/schema/users.schema.js';
import type { Request } from 'express';

@Injectable()
export class LocalStrategy extends PassportStrategy(Strategy) {
  constructor(private authService: AuthService) {
    super({ usernameField: 'email', passReqToCallback: true });
  }

  async validate(
    request: Request,
    _email: string,
    _password: string,
  ): Promise<User> {
    const parsed = SigninDto.schema.safeParse(request.body);
    if (!parsed.success) throw new ZodValidationException(parsed.error);

    const user = await this.authService.verifyUser(
      parsed.data.email,
      parsed.data.password,
    );
    if (!user) {
      throw new UnauthorizedException('Invalid credentials');
    }
    return user;
  }
}
