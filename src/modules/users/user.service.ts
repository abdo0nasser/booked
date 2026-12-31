import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { AuthIdentity, NewUser, User } from '../../database/schema/index.js';
import { UsersRepository } from './user.repository.js';
import { StorageService } from '../storage/storage.service.js';
import { DEFAULT_AVATAR_KEY } from '../storage/storage.constants.js';

const AVATAR_PREFIX = 'avatars/';

function resolveAvatarKey(
  value: string | null | undefined,
): string | undefined {
  if (!value) {
    return undefined;
  }
  return value.startsWith(AVATAR_PREFIX) ? value : `${AVATAR_PREFIX}${value}`;
}

@Injectable()
export class UsersService {
  private readonly logger = new Logger(UsersService.name);

  constructor(
    private readonly userRepository: UsersRepository,
    private readonly storage: StorageService,
  ) {}

  async createUser(user: NewUser, passwordHash: string) {
    return await this.userRepository.createUser(user, passwordHash);
  }

  async findUserById(id: number): Promise<User | undefined> {
    const user = await this.userRepository.findUserById(id);

    if (user) {
      const avatarKey = resolveAvatarKey(user.avatarUrl) ?? DEFAULT_AVATAR_KEY;
      user.avatarUrl = this.storage.url(avatarKey);
    }

    return user;
  }

  async uploadAvatar(
    userId: number,
    buffer: Buffer,
    contentType: string,
    extension: string,
  ): Promise<string> {
    const user = await this.userRepository.findUserById(userId);
    if (!user) {
      throw new NotFoundException('User not found');
    }

    const key = `${AVATAR_PREFIX}${crypto.randomUUID()}${extension}`;
    await this.storage.uploadImage(key, buffer, contentType);

    await this.storage.deleteOnFailure(key, async () => {
      const updated = await this.userRepository.updateAvatar(userId, key);
      if (!updated) {
        throw new NotFoundException('User not found');
      }
    });

    const previousKey = resolveAvatarKey(user.avatarUrl);
    if (
      previousKey &&
      previousKey !== key &&
      previousKey !== DEFAULT_AVATAR_KEY
    ) {
      try {
        await this.storage.delete(previousKey);
      } catch (error) {
        this.logger.warn(
          { err: error, key: previousKey },
          'Failed to delete previous avatar',
        );
      }
    }

    return this.storage.url(key);
  }

  async findUserByEmail(email: string): Promise<User | undefined> {
    return await this.userRepository.findUserByEmail(email);
  }

  async updateLoginStatus(id: number, provider: 'password' | 'google') {
    return this.userRepository.updateLoginStatus(id, provider);
  }

  async findIdentityByEmail(
    email: string,
  ): Promise<(User & { authIdentities: AuthIdentity[] }) | undefined> {
    const userIdentity = await this.userRepository.findIdentityByEmail(email);

    return userIdentity;
  }
}
