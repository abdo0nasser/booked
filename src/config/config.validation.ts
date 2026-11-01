import z from 'zod';

export default z.object({
  DB_URL: z.string(),
  PORT: z.coerce.number().default(3000),
  APP_URL: z.url(),
});
