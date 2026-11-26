const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const { redis } = require('../config/redis');
const AppError = require('./appError');

const TTL = () => Number(process.env.OTP_TTL_SECONDS) || 120;
const COOLDOWN = () => Number(process.env.OTP_RESEND_COOLDOWN_SECONDS) || 60;
const MAX_ATTEMPTS = () => Number(process.env.OTP_MAX_ATTEMPTS) || 5;

const otpKey = (purpose, email) => `otp:${purpose}:${email}`;
const attemptsKey = (purpose, email) => `otp:attempts:${purpose}:${email}`;
const cooldownKey = (purpose, email) => `otp:cooldown:${purpose}:${email}`;

/**
 * Generate a 6-digit OTP, store its HASH in Redis with an expiry (EX = seconds),
 * and return the plain OTP so it can be emailed.
 */
async function createOtp(purpose, email) {
  // Resend cooldown: SET NX EX -> only succeeds if the key doesn't exist
  const allowed = await redis.set(cooldownKey(purpose, email), '1', { NX: true, EX: COOLDOWN() });
  if (!allowed) {
    const wait = await redis.ttl(cooldownKey(purpose, email));
    throw new AppError(`Please wait ${wait}s before requesting a new code`, 429);
  }

  const otp = crypto.randomInt(100000, 1000000).toString();
  const hash = await bcrypt.hash(otp, 8);

  await redis.set(otpKey(purpose, email), hash, { EX: TTL() }); // auto-deleted after TTL
  await redis.del(attemptsKey(purpose, email));
  return otp;
}

/** Verify an OTP. Deletes it on success (one-time use). */
async function verifyOtp(purpose, email, otp) {
  const hash = await redis.get(otpKey(purpose, email));
  if (!hash) throw new AppError('Code expired or not requested', 400);

  const attempts = await redis.incr(attemptsKey(purpose, email));
  if (attempts === 1) await redis.expire(attemptsKey(purpose, email), TTL());
  if (attempts > MAX_ATTEMPTS()) {
    await redis.del(otpKey(purpose, email));
    throw new AppError('Too many wrong attempts, request a new code', 429);
  }

  const ok = await bcrypt.compare(String(otp), hash);
  if (!ok) throw new AppError('Invalid code', 400);

  await redis.del([otpKey(purpose, email), attemptsKey(purpose, email)]);
  return true;
}

module.exports = { createOtp, verifyOtp };
