import {
  ConflictException,
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { UsersService } from '../users/user.service.js';
import { SignupDto } from './dto/signup.dto.js';
import { hashPassword, verifyPassword } from '../../utils/hashing.js';
import { JwtService } from '@nestjs/jwt';
import { JwtPayload } from '../../common/interfaces/jwt-payload.js';
import { User } from '../../database/schema/users.schema.js';

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly userService: UsersService,
    private readonly jwtService: JwtService,
  ) {}

  async createUser(user: SignupDto): Promise<{ accessToken: string }> {
    if (await this.userService.findUserByEmail(user.email)) {
      throw new ConflictException('User already exists');
    }
    const { password, ...userData } = user;
    const hashedPassword = await hashPassword(password);

    const createdUser = await this.userService.createUser(
      userData,
      hashedPassword,
    );

    const payload = {
      sub: createdUser.id,
      email: createdUser.email,
      username: createdUser.username,
    };

    const accessToken = await this.generateToken(payload);
    this.logger.log({ userId: createdUser.id }, 'User registered');
    return { accessToken };
  }

  async verifyUser(email: string, password: string) {
    const user = await this.userService.findIdentityByEmail(email);
    if (!user) {
      this.logger.warn('Sign-in failed: unknown email');
      return null;
    }
    const identity = user?.authIdentities[0];
    const storedHash = identity?.passwordHash;

    const isValidPassword = await verifyPassword(String(storedHash), password);
    if (!isValidPassword || !user) {
      this.logger.warn({ userId: user.id }, 'Sign-in failed: wrong password');
      throw new UnauthorizedException('Invalid credentials');
    }

    return user;
  }

  async login(user: User) {
    const payload = {
      username: user.username,
      sub: user.id,
      email: user.email,
    };

    const accessToken = await this.generateToken(payload);

    try {
      await this.userService.updateLoginStatus(user.id, 'password');
    } catch (error) {
      this.logger.warn(
        { err: error, userId: user.id, provider: 'password' },
        'Could not update last login timestamp',
      );
    }

    this.logger.log({ userId: user.id }, 'User signed in');
    return { access_token: accessToken };
  }

  private async generateToken(payload: JwtPayload): Promise<string> {
    return await this.jwtService.signAsync(payload);
  }
}
