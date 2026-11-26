const User = require('../models/user.model');
const AppError = require('../utils/appError');
const catchAsync = require('../utils/catchAsync');
const { verifyAccess, isBlacklisted } = require('../utils/token');

/** Expects header:  Authorization: Bearer <accessToken> */
exports.authenticate = catchAsync(async (req, res, next) => {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');
  if (scheme !== 'Bearer' || !token) throw new AppError('Missing Bearer token', 401);

  const decoded = verifyAccess(token);
  if (await isBlacklisted(decoded.jti)) throw new AppError('Token revoked, please login again', 401);

  const user = await User.findById(decoded.sub);
  if (!user) throw new AppError('User no longer exists', 401);
  if (!user.isConfirmed) throw new AppError('Email not confirmed', 403);
  if (user.changedCredentialsAt && decoded.iat * 1000 < user.changedCredentialsAt.getTime()) {
    throw new AppError('Credentials changed, please login again', 401);
  }

  req.user = user;
  req.token = decoded;
  next();
});

exports.authorize = (...roles) => (req, res, next) =>
  roles.includes(req.user.role) ? next() : next(new AppError('Forbidden', 403));
