require('dotenv').config();
const mongoose = require('mongoose');
const app = require('./app');
const connectDB = require('./config/db');
const { redis, connectRedis } = require('./config/redis');

const required = ['MONGO_URI', 'REDIS_URL', 'JWT_ACCESS_SECRET', 'JWT_REFRESH_SECRET', 'SMTP_HOST', 'SMTP_USER', 'SMTP_PASS', 'MAIL_FROM'];
const missing = required.filter((k) => !process.env[k]);
if (missing.length) {
  console.error('Missing env variables:', missing.join(', '));
  process.exit(1);
}

(async () => {
  await connectDB();
  await connectRedis();

  const port = process.env.PORT || 3000;
  const server = app.listen(port, () => console.log(`Saraha API running on port ${port}`));

  const shutdown = async (signal) => {
    console.log(`${signal} received, shutting down...`);
    server.close(async () => {
      await mongoose.disconnect();
      await redis.quit();
      process.exit(0);
    });
  };
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
})().catch((err) => {
  console.error('Startup failed:', err);
  process.exit(1);
});
