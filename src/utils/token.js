const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const { redis } = require('../config/redis');
const AppError = require('./appError');

const ttlSeconds = (str) => {
  const m = /^(\d+)([smhd])$/.exec(str);
  const mult = { s: 1, m: 60, h: 3600, d: 86400 };
  return m ? Number(m[1]) * mult[m[2]] : 900;
};

const REFRESH_EXPIRES = () => process.env.REFRESH_TOKEN_EXPIRES_IN || '7d';
const ACCESS_EXPIRES = () => process.env.ACCESS_TOKEN_EXPIRES_IN || '15m';

async function issueTokens(user) {
  const payload = { sub: user._id.toString(), role: user.role };
  const accessJti = crypto.randomUUID();
  const refreshJti = crypto.randomUUID();

  const accessToken = jwt.sign(payload, process.env.JWT_ACCESS_SECRET, {
    expiresIn: ACCESS_EXPIRES(),
    jwtid: accessJti,
  });
  const refreshToken = jwt.sign(payload, process.env.JWT_REFRESH_SECRET, {
    expiresIn: REFRESH_EXPIRES(),
    jwtid: refreshJti,
  });

  // whitelist the refresh token so it can be revoked / rotated
  await redis.set(`refresh:${user._id}:${refreshJti}`, '1', { EX: ttlSeconds(REFRESH_EXPIRES()) });

  return { accessToken, refreshToken };
}

const verifyAccess = (token) => {
  try {
    return jwt.verify(token, process.env.JWT_ACCESS_SECRET);
  } catch {
    throw new AppError('Invalid or expired access token', 401);
  }
};

const verifyRefresh = (token) => {
  try {
    return jwt.verify(token, process.env.JWT_REFRESH_SECRET);
  } catch {
    throw new AppError('Invalid or expired refresh token', 401);
  }
};

/** Blacklist an access token until it would have expired anyway. */
async function blacklistAccess(decoded) {
  const remaining = decoded.exp - Math.floor(Date.now() / 1000);
  if (remaining > 0) await redis.set(`bl:${decoded.jti}`, '1', { EX: remaining });
}

const revokeRefresh = (userId, jti) => redis.del(`refresh:${userId}:${jti}`);
const isRefreshActive = async (userId, jti) => (await redis.exists(`refresh:${userId}:${jti}`)) === 1;
const isBlacklisted = async (jti) => (await redis.exists(`bl:${jti}`)) === 1;

async function revokeAllRefresh(userId) {
  const keys = [];
  for await (const key of redis.scanIterator({ MATCH: `refresh:${userId}:*`, COUNT: 100 })) {
    keys.push(...(Array.isArray(key) ? key : [key]));
  }
  if (keys.length) await redis.del(keys);
}

module.exports = {
  issueTokens, verifyAccess, verifyRefresh,
  blacklistAccess, revokeRefresh, isRefreshActive, isBlacklisted, revokeAllRefresh,
};
