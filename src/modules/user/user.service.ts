import { Injectable } from '@nestjs/common';
import { NewUser, User } from '../../database/schema/index.js';
import { UserRepository } from './user.repository.js';

@Injectable()
export class UserService {
  constructor(private readonly userRepository: UserRepository) {}

  async createUser(user: NewUser) {
    return await this.userRepository.createUser(user);
  }

  async findById(id: number): Promise<User | undefined> {
    return await this.userRepository.findById(id);
  }

  async findByEmail(email: string): Promise<User | undefined> {
    return await this.userRepository.findByEmail(email);
  }
}
