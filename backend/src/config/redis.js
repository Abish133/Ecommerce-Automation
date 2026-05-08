const Redis = require('ioredis');
const logger = require('./logger');

let redis = null;

function getRedis() {
  if (!redis) {
    try {
      redis = new Redis(process.env.REDIS_URL || 'redis://localhost:6379', {
        maxRetriesPerRequest: 3,
        lazyConnect: true,
      });
      redis.on('connect', () => logger.info('Redis connected'));
      redis.on('error', (err) => logger.warn('Redis error (non-fatal):', err.message));
    } catch (e) {
      logger.warn('Redis not available, running without cache');
    }
  }
  return redis;
}

module.exports = { getRedis };
