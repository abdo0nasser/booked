import { ConflictException, Injectable } from '@nestjs/common';
import { UsersService } from '../users/user.service.js';
import { User } from '../../database/schema/users.schema.js';
import { SignupDto } from './dto/signup.dto.js';
import { hashPassword, verifyPassword } from '../../utils/hashing.js';

@Injectable()
export class AuthService {
  constructor(private readonly userService: UsersService) {}

  async createUser(user: SignupDto) {
    if (await this.userService.findUserByEmail(user.email)) {
      throw new ConflictException('User already exists');
    }
    const { password, ...userData } = user;
    const hashedPassword = await hashPassword(password);
    await this.userService.createUser(userData, hashedPassword);
    return { message: 'User registered successfully' };
  }
}
