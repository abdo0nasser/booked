import z from 'zod';

export default z.object({
  DB_URL: z.string(),
  PORT: z.coerce.number().int().default(3000),
  NODE_ENV: z.string().default('development'),
  APP_URL: z.url(),
  JWT_SECRET: z.string().min(10),
  JWT_EXPIRES_IN: z.string().regex(/^\d+[smhdwMy]?$/),
  REDIS_URL: z.string(),
  LOG_LEVEL: z
    .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'])
    .optional(),
  AWS_ENDPOINT_PHOTOS_BUCKET: z.string().default('public-photos'),
  AWS_ENDPOINT_PRIVATE_BUCKET: z.string().default('private-photos'),
  AWS_ENDPOINT_URL: z.string().default('http://localhost:4566'),
  AWS_DEFAULT_REGION: z.string().default('auto'),
  AWS_ACCESS_KEY_ID: z.string().default('test'),
  AWS_SECRET_ACCESS_KEY: z.string().default('test'),
  PHOTOS_CDN_URL: z.string().default('http://localhost:4566/public-photos'),
});
