import { ConflictException, Injectable } from '@nestjs/common';
import { UserService } from '../user/user.service.js';
import {
  AuthenticationRegistry,
  SessionCookieProvider,
  type SessionRecord,
} from '@nestjs/authentication';
import { User } from '../../database/schema/users.schema.js';
import { CredentialsService } from './credentials.service.js';
import { SignupDto } from './dto/signup.dto.js';

@Injectable()
export class AuthService extends SessionCookieProvider<User> {
  constructor(
    private readonly credentialsService: CredentialsService,
    private readonly userService: UserService,
    registry: AuthenticationRegistry,
  ) {
    super();
    registry.registerProvider(this);
  }

  async validate(session: SessionRecord): Promise<User | undefined> {
    return this.userService.findById(Number(session.userId));
  }

  async createUser(user: SignupDto) {
    if (await this.userService.findByEmail(user.email)) {
      throw new ConflictException('User already exists');
    }
    const hashedPassword = await this.credentialsService.hashPassword(
      user.password,
    );
    await this.userService.createUser({
      ...user,
      passwordHash: hashedPassword,
    });
    return { message: 'User registered successfully' };
  }
}
