import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import type { Database } from '../../database/database.js';
import { NewUser, users } from '../../database/schema/users.schema.js';
import { eq } from 'drizzle-orm';

@Injectable()
export class UserRepository {
  constructor(
    @InjectDrizzle()
    private readonly db: Database,
  ) {}
  async createUser(user: NewUser) {
    return await this.db.insert(users).values(user);
  }

  async findById(id: number) {
    return await this.db.query.users.findFirst({
      where: { id },
    });
  }

  async findByEmail(email: string) {
    return await this.db.query.users.findFirst({
      where: { email },
    });
  }
}
