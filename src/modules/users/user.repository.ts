import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import type { Database } from '../../database/database.js';
import {
  NewUser,
  users,
  authIdentities,
  User,
} from '../../database/schema/users.schema.js';
import { mapDatabaseError } from '../../common/errors/database.error.js';

@Injectable()
export class UsersRepository {
  constructor(
    @InjectDrizzle()
    private readonly db: Database,
  ) {}

  async createUser(user: NewUser, passwordHash: string): Promise<User> {
    try {
      return await this.db.transaction(async (tx) => {
        const [createdUser] = await tx.insert(users).values(user).returning();

        await tx.insert(authIdentities).values({
          userId: createdUser.id,
          provider: 'password',
          providerUserId: String(createdUser.id),
          passwordHash,
        });
        return createdUser;
      });
    } catch (err) {
      throw mapDatabaseError(err);
    }
  }

  async findUserById(id: number) {
    return await this.db.query.users.findFirst({
      where: { id },
    });
  }

  async findUserByEmail(email: string) {
    return await this.db.query.users.findFirst({
      where: { email },
    });
  }

  async findIdentityByEmail(email: string) {
    return await this.db.query.users.findFirst({
      where: { email },
      with: {
        authIdentities: {
          where: { provider: 'password' },
        },
      },
    });
  }
}
