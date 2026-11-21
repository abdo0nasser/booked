import z from 'zod';

export default z.object({
  DB_URL: z.string(),
  PORT: z.coerce.number().int().default(3000),
  ENVIRONMENT: z.string().default('development'),
  APP_URL: z.url(),
  JWT_SECRET: z.string().min(10),
  JWT_EXPIRES_IN: z.string().regex(/^\d+[smhdwMy]?$/),
  REDIS_URL: z.string(),
  LOG_LEVEL: z
    .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'])
    .default('info'),
});
