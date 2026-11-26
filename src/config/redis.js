const { createClient } = require('redis');

const redis = createClient({ url: process.env.REDIS_URL });
redis.on('error', (err) => console.error('Redis error:', err.message));

const connectRedis = async () => {
  await redis.connect();
  console.log('Redis connected');
};

module.exports = { redis, connectRedis };
