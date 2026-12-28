import {
  Injectable,
  Logger,
  type OnApplicationBootstrap,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  DeleteObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { readFile } from 'node:fs/promises';
import {
  DEFAULT_AVATAR_KEY,
  PHOTO_CACHE_CONTROL,
} from './storage.constants.js';

const DEFAULT_AVATAR_ASSET = new URL(
  '../../assets/default-avatar.png',
  import.meta.url,
);

@Injectable()
export class StorageService implements OnApplicationBootstrap {
  private readonly logger = new Logger(StorageService.name);

  constructor(
    private readonly client: S3Client,
    private readonly config: ConfigService,
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    try {
      await this.ensureDefaultAvatar();
    } catch (error) {
      this.logger.error({ err: error }, 'Failed to ensure the default avatar');
    }
  }

  async uploadImage(
    key: string,
    body: Buffer,
    contentType: string,
  ): Promise<void> {
    await this.client.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: key,
        Body: body,
        ContentType: contentType,
        CacheControl: PHOTO_CACHE_CONTROL,
      }),
    );
  }

  async delete(key: string): Promise<void> {
    await this.client.send(
      new DeleteObjectCommand({
        Bucket: this.bucket,
        Key: key,
      }),
    );
  }

  async deleteOnFailure<T>(key: string, action: () => Promise<T>): Promise<T> {
    try {
      return await action();
    } catch (error) {
      try {
        await this.delete(key);
      } catch (deleteError) {
        this.logger.error(
          { err: deleteError, key },
          'Failed to delete upload after failure',
        );
      }
      throw error;
    }
  }

  url(key: string): string {
    const base = this.config
      .getOrThrow<string>('storage.s3.photosUrl')
      .replace(/\/+$/, '');
    const encodedKey = key
      .split('/')
      .map((segment) => encodeURIComponent(segment))
      .join('/');
    return `${base}/${encodedKey}`;
  }

  private get bucket(): string {
    return this.config.getOrThrow<string>('storage.s3.photosBucket');
  }

  private isNotFound(error: unknown): boolean {
    if (!error || typeof error !== 'object') {
      return false;
    }
    const candidate = error as {
      name?: string;
      $metadata?: { httpStatusCode?: number };
    };
    return (
      candidate.name === 'NotFound' ||
      candidate.name === 'NoSuchKey' ||
      candidate.$metadata?.httpStatusCode === 404
    );
  }

  private async ensureDefaultAvatar(): Promise<void> {
    try {
      const stored = await this.client.send(
        new HeadObjectCommand({
          Bucket: this.bucket,
          Key: DEFAULT_AVATAR_KEY,
        }),
      );
      if (stored.ContentType === 'image/png') {
        return;
      }
    } catch (error) {
      if (!this.isNotFound(error)) {
        throw error;
      }
    }

    const body = await readFile(DEFAULT_AVATAR_ASSET);
    await this.client.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: DEFAULT_AVATAR_KEY,
        Body: body,
        ContentType: 'image/png',
        CacheControl: PHOTO_CACHE_CONTROL,
      }),
    );
  }
}
