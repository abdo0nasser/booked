export default () => ({
  app: {
    url: process.env.APP_URL,
    port: process.env.PORT,
    env: process.env.ENVIRONMENT,
  },
  database: {
    url: process.env.DB_URL,
  },
  jwt: {
    secret: process.env.JWT_SECRET,
    expiresIn: process.env.JWT_EXPIRES_IN,
  },
  log: {
    level: process.env.LOG_LEVEL,
  },
  redis: {
    url: process.env.REDIS_URL,
  },
});
