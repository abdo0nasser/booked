import { Injectable } from '@nestjs/common';
import { PasswordHasher } from '@nestjs/authentication';

@Injectable()
export class CredentialsService {
  constructor(private readonly passwordHasher: PasswordHasher) {}

  async hashPassword(password: string) {
    return await this.passwordHasher.hash(password);
  }

  async verifyPassword(password: string, hashedPassword?: string) {
    return await this.passwordHasher.verify(password, hashedPassword);
  }
}
