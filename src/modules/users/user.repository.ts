import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import type { Database } from '../../database/database.js';
import {
  NewUser,
  users,
  authIdentities,
  User,
  AuthIdentity,
} from '../../database/schema/users.schema.js';
import { mapDatabaseError } from '../../common/errors/database.error.js';
import { and, eq } from 'drizzle-orm';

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

  async updateLoginStatus(userId: number, provider: 'password' | 'google') {
    try {
      const updatedStatus = await this.db
        .update(authIdentities)
        .set({ lastLoginAt: new Date() })
        .where(
          and(
            eq(authIdentities.userId, userId),
            eq(authIdentities.provider, provider),
          ),
        );

      return updatedStatus;
    } catch (err) {
      throw mapDatabaseError(err);
    }
  }

  async findUserById(id: number): Promise<User | undefined> {
    const user = await this.db.query.users.findFirst({
      where: { id },
    });

    return user;
  }

  async updateAvatar(
    userId: number,
    avatarKey: string,
  ): Promise<User | undefined> {
    try {
      const [updated] = await this.db
        .update(users)
        .set({ avatarUrl: avatarKey })
        .where(eq(users.id, userId))
        .returning();

      return updated;
    } catch (err) {
      throw mapDatabaseError(err);
    }
  }

  async findUserByEmail(email: string): Promise<User | undefined> {
    const user = await this.db.query.users.findFirst({
      where: { email },
    });

    return user;
  }

  async findIdentityByEmail(
    email: string,
  ): Promise<(User & { authIdentities: AuthIdentity[] }) | undefined> {
    const userIdentity = await this.db.query.users.findFirst({
      where: { email },
      with: {
        authIdentities: {
          where: { provider: 'password' },
        },
      },
    });

    return userIdentity;
  }
}
