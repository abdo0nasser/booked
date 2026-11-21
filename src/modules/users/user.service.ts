import { Injectable } from '@nestjs/common';
import { AuthIdentity, NewUser, User } from '../../database/schema/index.js';
import { UsersRepository } from './user.repository.js';

@Injectable()
export class UsersService {
  constructor(private readonly userRepository: UsersRepository) {}

  async createUser(user: NewUser, passwordHash: string) {
    return await this.userRepository.createUser(user, passwordHash);
  }

  async findUserById(id: number): Promise<User | undefined> {
    return await this.userRepository.findUserById(id);
  }

  async findUserByEmail(email: string): Promise<User | undefined> {
    return await this.userRepository.findUserByEmail(email);
  }

  async updateLoginStatus(id: number, provider: 'password' | 'google') {
    const updateLastLogin = await this.userRepository.updateLoginStatus(
      id,
      provider,
    );

    return updateLastLogin;
  }

  async findIdentityByEmail(
    email: string,
  ): Promise<(User & { authIdentities: AuthIdentity[] }) | undefined> {
    const userIdentity = await this.userRepository.findIdentityByEmail(email);

    return userIdentity;
  }
}
