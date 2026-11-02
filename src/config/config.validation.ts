import z from 'zod';

export default z.object({
  DB_URL: z.string(),
  PORT: z.coerce.number().default(3000),
  APP_URL: z.url(),
  JWT_SECRET: z.string().min(10),
  JWT_EXPIRES_IN: z.string().regex(/^\d+[smhdwMy]?$/),
});
