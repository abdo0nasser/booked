import { Inject, Injectable, Logger } from '@nestjs/common';
import { CACHE_MANAGER, Cache } from '@nestjs/cache-manager';

@Injectable()
export class CacheService {
  private readonly logger = new Logger(CacheService.name);

  constructor(@Inject(CACHE_MANAGER) private readonly cache: Cache) {}

  async get<T>(key: string): Promise<T | undefined> {
    try {
      return await this.cache.get<T>(key);
    } catch (err) {
      this.logger.warn({ err, key }, 'Cache read failed');
      return undefined;
    }
  }

  async set<T>(key: string, value: T, ttlSeconds: number): Promise<void> {
    try {
      await this.cache.set(key, value, ttlSeconds * 1000);
    } catch (err) {
      this.logger.warn({ err, key }, 'Cache write failed');
    }
  }

  async del(...keys: string[]): Promise<void> {
    try {
      await this.cache.mdel(keys);
    } catch (err) {
      this.logger.warn({ err, keys }, 'Cache delete failed');
    }
  }
}
