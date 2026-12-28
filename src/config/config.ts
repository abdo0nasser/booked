export default () => ({
  app: {
    url: process.env.APP_URL,
    port: process.env.PORT,
    env: process.env.NODE_ENV,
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
  storage: {
    s3: {
      endpoint: process.env.AWS_ENDPOINT_URL,
      region: process.env.AWS_DEFAULT_REGION,
      photosBucket: process.env.AWS_ENDPOINT_PHOTOS_BUCKET,
      privateBucket: process.env.AWS_ENDPOINT_PRIVATE_BUCKET,
      photosUrl: process.env.PHOTOS_CDN_URL,
    },
  },
});
