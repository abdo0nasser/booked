import {
  BadRequestException,
  ConflictException,
  Injectable,
} from '@nestjs/common';
import { UsersService } from '../users/user.service.js';
import { SignupDto } from './dto/signup.dto.js';
import { hashPassword, verifyPassword } from '../../utils/hashing.js';
import { JwtService } from '@nestjs/jwt';
import { JwtPayload } from '../../common/interfaces/jwt-payload.js';

@Injectable()
export class AuthService {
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
    return { accessToken };
  }

  async verifyUser(email: string, password: string) {
    const user = await this.userService.findIdentityByEmail(email);
    if (!user) {
      return null;
    }
    const identity = user?.authIdentities[0];
    const storedHash = identity?.passwordHash;

    const isValidPassword = await verifyPassword(String(storedHash), password);
    if (!isValidPassword || !user) {
      throw new BadRequestException('invalid credentials');
    }

    return user;
  }

  async login(user: any) {
    const payload = {
      username: user.username,
      sub: user.userId,
      email: user.email,
    };
    return {
      access_token: await this.generateToken(payload),
    };
  }

  private async generateToken(payload: JwtPayload): Promise<string> {
    return await this.jwtService.signAsync(payload);
  }
}
