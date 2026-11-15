import {
  Global,
  Inject,
  Logger,
  Module,
  OnModuleDestroy,
} from '@nestjs/common';
import { CACHE_MANAGER, Cache, CacheModule } from '@nestjs/cache-manager';
import { ConfigModule, ConfigService } from '@nestjs/config';
import KeyvRedis from '@keyv/redis';
import { CacheService } from './cache.service.js';

const DEFAULT_TTL_MS = 5 * 60 * 1000;

@Global()
@Module({
  imports: [
    CacheModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        stores: [
          new KeyvRedis(
            {
              url: config.getOrThrow<string>('redis.url'),
              disableOfflineQueue: true,
            },
            { connectionTimeout: 1000 },
          ),
        ],
        ttl: DEFAULT_TTL_MS,
      }),
    }),
  ],
  providers: [CacheService],
  exports: [CacheService],
})
export class CachingModule implements OnModuleDestroy {
  private readonly logger = new Logger('Cache');

  constructor(@Inject(CACHE_MANAGER) private readonly cache: Cache) {
    // cache-manager swallows store errors and reports them here
    this.cache.on('get', ({ key, error }) => {
      if (error) this.logger.warn({ err: error, key }, 'Cache read failed');
    });

    this.cache.on('set', ({ key, error }) => {
      if (error) this.logger.warn({ err: error, key }, 'Cache write failed');
    });

    this.cache.on('del', ({ key, error }) => {
      if (error) this.logger.warn({ err: error, key }, 'Cache delete failed');
    });
  }

  async onModuleDestroy(): Promise<void> {
    await this.cache.disconnect();
  }
}
