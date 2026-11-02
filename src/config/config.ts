export default () => ({
  app: {
    url: process.env.APP_URL,
    port: process.env.PORT,
  },
  database: {
    url: process.env.DB_URL,
  },
  jwt: {
    secret: process.env.JWT_SECRET,
    expiresIn: process.env.JWT_EXPIRES_IN,
  },
});
