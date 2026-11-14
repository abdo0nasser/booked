import { Strategy } from 'passport-local';
import { PassportStrategy } from '@nestjs/passport';
import {
  BadRequestException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { AuthService } from '../auth.service.js';
import { SigninDto } from '../dto/index.js';
import { User } from '../../../database/schema/users.schema.js';

@Injectable()
export class LocalStrategy extends PassportStrategy(Strategy) {
  constructor(private authService: AuthService) {
    super({ usernameField: 'email' });
  }

  async validate(email: string, password: string): Promise<User> {
    const parsed = SigninDto.schema.safeParse({ email, password });
    if (!parsed.success) throw new BadRequestException(parsed.error.issues);

    const user = await this.authService.verifyUser(
      parsed.data.email,
      parsed.data.password,
    );
    if (!user) {
      throw new UnauthorizedException('Invalid Credentials'); 
    }
    return user;
  }
}
